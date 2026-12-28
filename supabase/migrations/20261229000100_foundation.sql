-- Phase 1: roles, locations, space types, leads and tours.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

create type public.user_role as enum ('member', 'reception', 'admin');
create type public.lead_kind as enum ('contact', 'quote', 'tour', 'booking');
create type public.lead_status as enum ('new', 'contacted', 'tour_scheduled', 'quote_sent', 'won', 'lost');
create type public.tour_status as enum ('requested', 'confirmed', 'completed', 'no_show', 'cancelled');
create type public.tour_window as enum ('morning', 'afternoon', 'evening');

-- People -------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.user_role not null default 'member',
  full_name text,
  phone text,
  created_at timestamptz not null default now()
);

create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

create function private.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role in ('reception', 'admin')
  )
$$;

create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  )
$$;

-- Places -------------------------------------------------------------------

create table public.locations (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  address text not null,
  timezone text not null default 'Asia/Kolkata',
  active boolean not null default true
);

create table public.space_types (
  slug text primary key,
  name text not null,
  -- instant: paid and confirmed online. quote: handled by staff.
  checkout text not null check (checkout in ('instant', 'quote')),
  sort int not null default 0,
  active boolean not null default true
);

-- Leads --------------------------------------------------------------------

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id),
  kind public.lead_kind not null,
  status public.lead_status not null default 'new',
  name text not null check (char_length(name) between 1 and 120),
  email text not null check (email = lower(email) and char_length(email) <= 254),
  phone text check (char_length(phone) <= 20),
  company text check (char_length(company) <= 160),
  space_type text references public.space_types (slug),
  team_size int check (team_size between 1 and 500),
  start_date date,
  subject text check (char_length(subject) <= 160),
  message text check (char_length(message) <= 4000),
  source_page text check (char_length(source_page) <= 200),
  ip_hash text,
  assigned_to uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index leads_pipeline_idx on public.leads (status, created_at desc);
create index leads_email_idx on public.leads (email, created_at desc);
create index leads_ip_idx on public.leads (ip_hash, created_at desc);

create table public.lead_events (
  id bigint generated always as identity primary key,
  lead_id uuid not null references public.leads (id) on delete cascade,
  actor uuid references public.profiles (id) on delete set null,
  event text not null,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index lead_events_lead_idx on public.lead_events (lead_id, created_at);

create table public.tours (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null unique references public.leads (id) on delete cascade,
  location_id uuid not null references public.locations (id),
  preferred_date date not null,
  preferred_window public.tour_window not null,
  scheduled_at timestamptz,
  status public.tour_status not null default 'requested',
  created_at timestamptz not null default now(),
  check (status <> 'confirmed' or scheduled_at is not null)
);
create index tours_date_idx on public.tours (preferred_date);

create function private.track_lead_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.updated_at := now();
  if new.status is distinct from old.status then
    insert into public.lead_events (lead_id, actor, event, detail)
    values (new.id, (select auth.uid()), 'status_changed',
            jsonb_build_object('from', old.status, 'to', new.status));
  end if;
  return new;
end $$;

create trigger leads_track_change before update on public.leads
  for each row execute function private.track_lead_change();

-- The only way website forms write to the database. The website server calls it
-- with the secret key; browsers cannot.
create function public.submit_lead(p jsonb) returns uuid
language plpgsql set search_path = '' as $$
declare
  v_id uuid;
  v_location uuid;
  v_email text := lower(trim(p ->> 'email'));
  v_kind public.lead_kind := (p ->> 'kind')::public.lead_kind;
begin
  -- One at a time per sender, so parallel posts cannot slip past the limit.
  perform pg_advisory_xact_lock(hashtextextended(v_email, 0));

  if (select count(*) from public.leads
      where email = v_email and created_at > now() - interval '1 hour') >= 5
     or (p ->> 'ip_hash' is not null and
         (select count(*) from public.leads
          where ip_hash = p ->> 'ip_hash' and created_at > now() - interval '1 hour') >= 20)
  then
    raise exception 'too_many_requests' using errcode = 'P0001';
  end if;

  select id into strict v_location from public.locations
  where slug = coalesce(p ->> 'location', 'gachibowli');

  insert into public.leads (location_id, kind, name, email, phone, company, space_type,
                            team_size, start_date, subject, message, source_page, ip_hash)
  values (v_location, v_kind, trim(p ->> 'name'), v_email, p ->> 'phone', p ->> 'company',
          p ->> 'space_type', (p ->> 'team_size')::int, (p ->> 'start_date')::date,
          p ->> 'subject', p ->> 'message', p ->> 'source_page', p ->> 'ip_hash')
  returning id into v_id;

  if v_kind = 'tour' then
    insert into public.tours (lead_id, location_id, preferred_date, preferred_window)
    values (v_id, v_location, (p ->> 'tour_date')::date, (p ->> 'tour_window')::public.tour_window);
  end if;

  insert into public.lead_events (lead_id, event, detail)
  values (v_id, 'created', jsonb_build_object('source_page', p ->> 'source_page'));

  return v_id;
end $$;

-- Permissions --------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.locations enable row level security;
alter table public.space_types enable row level security;
alter table public.leads enable row level security;
alter table public.lead_events enable row level security;
alter table public.tours enable row level security;

revoke all on public.profiles, public.locations, public.space_types,
  public.leads, public.lead_events, public.tours from anon, authenticated;
revoke all on function public.submit_lead(jsonb) from public, anon, authenticated;
revoke all on all functions in schema private from public;
grant execute on function private.is_staff(), private.is_admin() to authenticated;
grant execute on function public.submit_lead(jsonb) to service_role;
grant select, insert, update, delete on public.profiles, public.locations, public.space_types,
  public.leads, public.lead_events, public.tours to service_role;

grant select on public.locations, public.space_types to anon, authenticated;
grant select on public.profiles, public.leads, public.lead_events, public.tours to authenticated;
-- Column grants keep users from changing their own role.
grant update (full_name, phone) on public.profiles to authenticated;
grant update (status, assigned_to, phone, company) on public.leads to authenticated;
grant update (scheduled_at, status) on public.tours to authenticated;

create policy "public reads locations" on public.locations for select to anon, authenticated using (active);
create policy "public reads space types" on public.space_types for select to anon, authenticated using (active);
create policy "read own profile or staff" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.is_staff()));
create policy "update own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "staff read leads" on public.leads for select to authenticated using ((select private.is_staff()));
create policy "staff update leads" on public.leads for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
create policy "staff read lead events" on public.lead_events for select to authenticated using ((select private.is_staff()));
create policy "staff read tours" on public.tours for select to authenticated using ((select private.is_staff()));
create policy "staff update tours" on public.tours for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));

-- Starting data ------------------------------------------------------------

insert into public.locations (slug, name, address) values
  ('gachibowli', 'Worksmith Gachibowli',
   '9th Floor, B & C Block, Meenakshi Tech Park, Phase 2, Gachibowli, Hyderabad – 500032');

insert into public.space_types (slug, name, checkout, sort) values
  ('flexible-desks', 'Flexible Desks', 'instant', 1),
  ('dedicated-desks', 'Dedicated Desks', 'quote', 2),
  ('md-cabins', 'MD Cabins', 'quote', 3),
  ('day-passes', 'Day Passes', 'instant', 4),
  ('virtual-office', 'Virtual Office', 'quote', 5),
  ('podcast-studio', 'Podcast Studio', 'instant', 6),
  ('meeting-rooms', 'Meeting Rooms', 'instant', 7),
  ('conference-rooms', 'Conference Rooms', 'instant', 8),
  ('board-rooms', 'Board Rooms', 'instant', 9);
