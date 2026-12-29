-- Phase 5: member check-in, visitors, support tickets, announcements, events.

create type public.audience as enum ('everyone', 'members');
create type public.ticket_status as enum ('open', 'answered', 'resolved');

-- Member check-in ----------------------------------------------------------------

-- One row for each team member and day. Bookings keep their own check-in time.
create table public.check_ins (
  company_id uuid not null references public.companies (id) on delete cascade,
  email text not null,
  day date not null,
  at timestamptz not null default now(),
  recorded_by uuid references public.profiles (id) on delete set null,
  primary key (day, company_id, email)
);

-- Visitors -----------------------------------------------------------------------

create table public.visitors (
  id uuid primary key default gen_random_uuid(),
  host_id uuid references public.profiles (id) on delete set null,
  host_name text not null check (char_length(host_name) between 1 and 200),
  name text not null check (char_length(name) between 1 and 120),
  phone text check (char_length(phone) <= 20),
  purpose text check (char_length(purpose) <= 200),
  expected_on date not null,
  expected_at time,
  arrived_at timestamptz,
  left_at timestamptz,
  cancelled_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check (left_at is null or arrived_at is not null),
  check (cancelled_at is null or arrived_at is null)
);
create index visitors_day_idx on public.visitors (expected_on);
create index visitors_host_idx on public.visitors (host_id, expected_on desc);

-- Support ------------------------------------------------------------------------

create sequence public.ticket_ref_seq start 101;

create table public.tickets (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique default 'T-' || nextval('public.ticket_ref_seq'),
  user_id uuid references public.profiles (id) on delete set null, -- empty for issues staff raise themselves
  category text not null check (category in ('internet', 'cleaning', 'access', 'billing', 'equipment', 'other')),
  subject text not null check (char_length(subject) between 1 and 160),
  -- open: waiting for staff. answered: waiting for the customer.
  status public.ticket_status not null default 'open',
  assigned_to uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index tickets_status_idx on public.tickets (status, updated_at desc);
create index tickets_user_idx on public.tickets (user_id, updated_at desc);

create table public.ticket_messages (
  id bigint generated always as identity primary key,
  ticket_id uuid not null references public.tickets (id) on delete cascade,
  author uuid references public.profiles (id) on delete set null,
  from_staff boolean not null,
  internal boolean not null default false, -- staff notes the customer never sees
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now(),
  check (from_staff or not internal)
);
create index ticket_messages_idx on public.ticket_messages (ticket_id, id);

-- Community ----------------------------------------------------------------------

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 160),
  body text not null check (char_length(body) between 1 and 4000),
  audience public.audience not null default 'everyone',
  show_from date not null default (now() at time zone 'Asia/Kolkata')::date,
  show_until date,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check (show_until is null or show_until >= show_from)
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 160),
  description text not null check (char_length(description) between 1 and 4000),
  place text not null check (char_length(place) between 1 and 160),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  seats int check (seats between 1 and 1000), -- empty means no limit
  audience public.audience not null default 'everyone',
  cancelled_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index events_start_idx on public.events (starts_at);

create table public.event_guests (
  event_id uuid not null references public.events (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  seats int not null check (seats between 1 and 5),
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

-- Helpers ------------------------------------------------------------------------

-- Is the signed-in person on a team with a membership running on that day?
create function private.is_member(p_day date default null) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.company_members t join public.memberships m on m.company_id = t.company_id
    where t.email = private.my_email() and m.status = 'active' and coalesce(p_day, private.today()) between m.start_date and m.end_date)
$$;

create function private.day_range(p_day date) returns tstzrange
language sql stable set search_path = '' as $$
  select tstzrange(p_day::timestamp at time zone 'Asia/Kolkata', (p_day + 1)::timestamp at time zone 'Asia/Kolkata')
$$;

-- Check-in -----------------------------------------------------------------------

-- What reception sees after scanning someone's pass.
create function public.pass_details(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r jsonb;
begin
  perform private.require_staff();
  select jsonb_build_object('id', p.id, 'name', coalesce(p.full_name, t.name), 'email', u.email, 'phone', p.phone,
    'company_id', c.id, 'company', c.name, 'member', m.id is not null, 'membership_id', m.id, 'membership_ref', m.ref, 'ends', m.end_date,
    'checked_in_at', (select k.at from public.check_ins k where k.day = private.today() and k.company_id = c.id and k.email = lower(u.email)))
  into r
  from public.profiles p join auth.users u on u.id = p.id
    left join public.company_members t on t.email = lower(u.email)
    left join public.companies c on c.id = t.company_id
    left join lateral (select x.* from public.memberships x where x.company_id = c.id and x.status = 'active'
      and private.today() between x.start_date and x.end_date order by x.end_date desc limit 1) m on true
  where p.id = p_user and p.role = 'member';
  if r is null then raise exception 'not_found'; end if;
  return r;
end $$;

create function public.member_check_in(p_company uuid, p_email text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_staff();
  if not exists (select 1 from public.company_members t join public.memberships m on m.company_id = t.company_id
      where t.company_id = p_company and t.email = lower(p_email) and m.status = 'active' and private.today() between m.start_date and m.end_date)
  then raise exception 'not_a_member'; end if;
  insert into public.check_ins (company_id, email, day, recorded_by) values (p_company, lower(p_email), private.today(), (select auth.uid()))
  on conflict do nothing;
end $$;

-- Visitors -----------------------------------------------------------------------

-- Members can invite on any day of their membership; other customers for a day they have booked.
create function public.invite_visitor(p_name text, p_phone text, p_day date, p_time time default null, p_purpose text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); v_id uuid; v_host text;
begin
  if me is null then raise exception 'sign_in_required' using errcode = '42501'; end if;
  if p_day is null or p_day < private.today() then raise exception 'date_invalid'; end if;
  if p_day > private.today() + 90 then raise exception 'visit_too_far'; end if;
  if not private.is_member(p_day) and not exists (select 1 from public.bookings
      where user_id = me and status = 'confirmed' and during && private.day_range(p_day))
  then raise exception 'no_visit_reason'; end if;
  perform pg_advisory_xact_lock(hashtextextended('visitors:' || me, 0));
  if (select count(*) from public.visitors where host_id = me and expected_on = p_day and cancelled_at is null) >= 20 then raise exception 'too_many_visitors'; end if;
  select left(coalesce(p.full_name, private.my_email()) || coalesce(', ' || c.name, ''), 200) into v_host
    from public.profiles p left join public.company_members t on t.email = private.my_email() left join public.companies c on c.id = t.company_id where p.id = me;
  insert into public.visitors (host_id, host_name, name, phone, purpose, expected_on, expected_at, created_by)
  values (me, v_host, trim(p_name), private.clean(p_phone), private.clean(p_purpose), p_day, p_time, me) returning id into v_id;
  return v_id;
end $$;

create function public.cancel_visitor(p_visitor uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.visitors set cancelled_at = now()
  where id = p_visitor and arrived_at is null and cancelled_at is null and (host_id = (select auth.uid()) or private.is_staff());
  if not found then raise exception 'cannot_change_visit'; end if;
end $$;

-- Someone who arrives without an invitation.
create function public.log_visitor(p_name text, p_phone text, p_host text, p_purpose text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform private.require_staff();
  insert into public.visitors (host_name, name, phone, purpose, expected_on, arrived_at, created_by)
  values (trim(p_host), trim(p_name), private.clean(p_phone), private.clean(p_purpose), private.today(), now(), (select auth.uid())) returning id into v_id;
  return v_id;
end $$;

create function public.visitor_arrived(p_visitor uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_staff();
  update public.visitors set arrived_at = now()
  where id = p_visitor and expected_on = private.today() and arrived_at is null and cancelled_at is null;
  if not found then raise exception 'cannot_change_visit'; end if;
end $$;

create function public.visitor_left(p_visitor uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_staff();
  update public.visitors set left_at = now() where id = p_visitor and arrived_at is not null and left_at is null;
  if not found then raise exception 'cannot_change_visit'; end if;
end $$;

-- Tickets ------------------------------------------------------------------------

create function public.open_ticket(p_category text, p_subject text, p_body text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); t uuid; staff boolean := private.is_staff();
begin
  if me is null then raise exception 'sign_in_required' using errcode = '42501'; end if;
  if not staff then
    perform pg_advisory_xact_lock(hashtextextended('tickets:' || me, 0));
    if (select count(*) from public.tickets where user_id = me and status <> 'resolved') >= 10 then raise exception 'too_many_tickets'; end if;
  end if;
  insert into public.tickets (user_id, category, subject) values (case when staff then null else me end, p_category, trim(p_subject)) returning id into t;
  insert into public.ticket_messages (ticket_id, author, from_staff, body) values (t, me, staff, trim(p_body));
  return t;
end $$;

-- A reply moves the ticket to the other side: a customer's reply also reopens a resolved ticket.
create function public.reply_ticket(p_ticket uuid, p_body text, p_internal boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.tickets; me uuid := (select auth.uid()); staff boolean := private.is_staff();
begin
  select * into t from public.tickets where id = p_ticket for update;
  if not found or not (staff or (me is not null and t.user_id is not distinct from me)) then raise exception 'not_found'; end if;
  if not staff and (select count(*) from public.ticket_messages where author = me and created_at > now() - interval '1 hour') >= 30 then raise exception 'too_many_requests'; end if;
  insert into public.ticket_messages (ticket_id, author, from_staff, internal, body) values (t.id, me, staff, staff and coalesce(p_internal, false), trim(p_body));
  update public.tickets set updated_at = now(),
    status = case when staff and (coalesce(p_internal, false) or t.user_id is null) then t.status when staff then 'answered' else 'open' end::public.ticket_status
  where id = t.id;
end $$;

create function public.update_ticket(p_ticket uuid, p_status public.ticket_status, p_assigned uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_staff();
  if p_assigned is not null and not exists (select 1 from public.profiles where id = p_assigned and role in ('reception', 'admin')) then raise exception 'not_staff'; end if;
  update public.tickets set status = p_status, assigned_to = p_assigned, updated_at = now() where id = p_ticket;
  if not found then raise exception 'not_found'; end if;
end $$;

-- Customers can close their own ticket when the problem is solved.
create function public.close_ticket(p_ticket uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.tickets set status = 'resolved', updated_at = now() where id = p_ticket and user_id = (select auth.uid()) and status <> 'resolved';
  if not found then raise exception 'not_found'; end if;
end $$;

-- Events -------------------------------------------------------------------------

-- Coming events the signed-in person may join, with seats taken but not who took them.
create function public.coming_events() returns table (id uuid, title text, description text, place text, starts_at timestamptz, ends_at timestamptz,
  seats int, taken int, mine int, audience public.audience, cancelled boolean)
language sql stable security definer set search_path = '' as $$
  select e.id, e.title, e.description, e.place, e.starts_at, e.ends_at, e.seats, coalesce(g.taken, 0)::int, coalesce(g.mine, 0)::int, e.audience, e.cancelled_at is not null
  from public.events e left join lateral (select sum(x.seats) taken, sum(x.seats) filter (where x.user_id = (select auth.uid())) mine from public.event_guests x where x.event_id = e.id) g on true
  where (select auth.uid()) is not null and e.ends_at > now()
    and (e.audience = 'everyone' or (select private.is_member()) or (select private.is_staff()) or g.mine > 0)
    -- A cancelled event stays visible only to the people who were coming.
    and (e.cancelled_at is null or g.mine > 0)
  order by e.starts_at
$$;

create function public.join_event(p_event uuid, p_seats int) returns void
language plpgsql security definer set search_path = '' as $$
declare e public.events; me uuid := (select auth.uid()); taken int;
begin
  if me is null then raise exception 'sign_in_required' using errcode = '42501'; end if;
  if p_seats is null or p_seats not between 1 and 5 then raise exception 'seats_invalid'; end if;
  -- The event row is locked, so two people cannot both take the last seat.
  select * into e from public.events where id = p_event for update;
  if not found or e.cancelled_at is not null or e.starts_at <= now() then raise exception 'event_closed'; end if;
  if e.audience = 'members' and not private.is_member() then raise exception 'members_only'; end if;
  select coalesce(sum(seats), 0) into taken from public.event_guests where event_id = e.id and user_id <> me;
  if e.seats is not null and taken + p_seats > e.seats then raise exception 'event_full'; end if;
  insert into public.event_guests (event_id, user_id, seats) values (e.id, me, p_seats) on conflict (event_id, user_id) do update set seats = excluded.seats;
end $$;

create function public.leave_event(p_event uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.event_guests where event_id = p_event and user_id = (select auth.uid())
$$;

create function public.event_guest_list(p_event uuid) returns table (name text, email text, seats int)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_staff();
  return query select p.full_name, u.email::text, g.seats from public.event_guests g join public.profiles p on p.id = g.user_id join auth.users u on u.id = p.id
    where g.event_id = p_event order by g.created_at;
end $$;

-- Seats can be reduced only down to what is already taken.
create function private.check_event_seats() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.seats < (select coalesce(sum(seats), 0) from public.event_guests where event_id = new.id) then raise exception 'seats_taken'; end if;
  return new;
end $$;
create trigger events_seats before update of seats on public.events for each row execute function private.check_event_seats();

-- Numbers for the front desk.
create function public.desk_summary() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare today date := private.today();
begin
  perform private.require_staff();
  return jsonb_build_object(
    'visitors_expected', (select count(*) from public.visitors where expected_on = today and arrived_at is null and cancelled_at is null),
    'visitors_inside', (select count(*) from public.visitors where expected_on = today and arrived_at is not null and left_at is null),
    'members_in', (select count(*) from public.check_ins where day = today),
    'open_tickets', (select count(*) from public.tickets where status = 'open'));
end $$;

-- Permissions --------------------------------------------------------------------

alter table public.check_ins enable row level security;
alter table public.visitors enable row level security;
alter table public.tickets enable row level security;
alter table public.ticket_messages enable row level security;
alter table public.announcements enable row level security;
alter table public.events enable row level security;
alter table public.event_guests enable row level security;

revoke all on public.check_ins, public.visitors, public.tickets, public.ticket_messages, public.announcements, public.events, public.event_guests
  from public, anon, authenticated, service_role;
revoke all on sequence public.ticket_ref_seq from public, anon, authenticated;
grant select on public.check_ins, public.visitors, public.tickets, public.ticket_messages, public.announcements, public.events, public.event_guests to authenticated, service_role;
-- Row rules below limit these to staff.
grant insert (title, body, audience, show_from, show_until, created_by), update (title, body, audience, show_from, show_until), delete on public.announcements to authenticated;
grant insert (title, description, place, starts_at, ends_at, seats, audience, created_by), update (title, description, place, starts_at, ends_at, seats, audience, cancelled_at) on public.events to authenticated;

create policy "staff check-ins" on public.check_ins for select to authenticated using ((select private.is_staff()));
create policy "host or staff visitors" on public.visitors for select to authenticated using (host_id = (select auth.uid()) or (select private.is_staff()));
create policy "own or staff tickets" on public.tickets for select to authenticated using (user_id = (select auth.uid()) or (select private.is_staff()));
create policy "own or staff messages" on public.ticket_messages for select to authenticated
  using ((select private.is_staff()) or (not internal and exists (select 1 from public.tickets t where t.id = ticket_id and t.user_id = (select auth.uid()))));
create policy "read announcements" on public.announcements for select to authenticated
  using ((select private.is_staff()) or ((select private.today()) between show_from and coalesce(show_until, 'infinity'::date) and (audience = 'everyone' or (select private.is_member()))));
create policy "staff add announcements" on public.announcements for insert to authenticated with check ((select private.is_staff()));
create policy "staff edit announcements" on public.announcements for update to authenticated using ((select private.is_staff())) with check ((select private.is_staff()));
create policy "staff delete announcements" on public.announcements for delete to authenticated using ((select private.is_staff()));
create policy "staff read events" on public.events for select to authenticated using ((select private.is_staff()));
create policy "staff add events" on public.events for insert to authenticated with check ((select private.is_staff()));
create policy "staff edit events" on public.events for update to authenticated using ((select private.is_staff())) with check ((select private.is_staff()));
create policy "own or staff event guests" on public.event_guests for select to authenticated using (user_id = (select auth.uid()) or (select private.is_staff()));

revoke all on function private.is_member(date), private.day_range(date), private.check_event_seats() from public, anon, authenticated;
grant execute on function private.is_member(date), private.today() to authenticated;
revoke all on function
  public.pass_details(uuid), public.member_check_in(uuid, text), public.invite_visitor(text, text, date, time, text), public.cancel_visitor(uuid),
  public.log_visitor(text, text, text, text), public.visitor_arrived(uuid), public.visitor_left(uuid), public.open_ticket(text, text, text),
  public.reply_ticket(uuid, text, boolean), public.update_ticket(uuid, public.ticket_status, uuid), public.close_ticket(uuid), public.coming_events(),
  public.join_event(uuid, int), public.leave_event(uuid), public.event_guest_list(uuid), public.desk_summary()
from public, anon, authenticated;
grant execute on function
  public.pass_details(uuid), public.member_check_in(uuid, text), public.invite_visitor(text, text, date, time, text), public.cancel_visitor(uuid),
  public.log_visitor(text, text, text, text), public.visitor_arrived(uuid), public.visitor_left(uuid), public.open_ticket(text, text, text),
  public.reply_ticket(uuid, text, boolean), public.update_ticket(uuid, public.ticket_status, uuid), public.close_ticket(uuid), public.coming_events(),
  public.join_event(uuid, int), public.leave_event(uuid), public.event_guest_list(uuid), public.desk_summary()
to authenticated;
