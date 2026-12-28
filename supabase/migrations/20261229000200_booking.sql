-- Phases 2 and 3: inventory, prices, bookings, payments, cancellations, quotes.

create extension if not exists btree_gist with schema extensions;

create type public.booking_status as enum ('held', 'confirmed', 'completed', 'cancelled', 'expired');
create type public.request_status as enum ('pending', 'approved', 'declined');
create type public.quote_status as enum ('draft', 'sent', 'accepted', 'declined');

-- Settings and prices --------------------------------------------------------

alter table public.locations
  add column open_time time not null default '09:00',
  add column close_time time not null default '18:00',
  add column open_days int[] not null default '{1,2,3,4,5,6}', -- 0 is Sunday
  add column gst_percent numeric(4, 2) not null default 18 check (gst_percent between 0 and 50),
  add column prices_include_gst boolean not null default true,
  add column hold_minutes int not null default 10 check (hold_minutes between 5 and 60),
  add constraint open_before_close check (open_time < close_time);

create table public.closures (
  location_id uuid not null references public.locations (id) on delete cascade,
  day date not null,
  reason text not null check (char_length(reason) between 1 and 120),
  primary key (location_id, day)
);

alter table public.space_types
  add column unit text not null default 'month' check (unit in ('hour', 'day', 'month')),
  add column price_paise int not null default 0 check (price_paise between 0 and 100000000),
  add column min_units int not null default 1 check (min_units between 1 and 24),
  -- Day passes and flexible desks sell the same physical desks.
  add column pool text references public.space_types (slug);

create table public.spaces (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id),
  space_type text not null references public.space_types (slug),
  name text not null check (char_length(name) between 1 and 80),
  capacity int not null default 1 check (capacity between 1 and 500),
  price_paise int check (price_paise between 0 and 100000000), -- overrides the type's price
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (location_id, name)
);
create index spaces_type_idx on public.spaces (space_type) where active;

-- Bookings -------------------------------------------------------------------

create sequence public.booking_ref_seq start 1001;

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique default 'WS-' || nextval('public.booking_ref_seq'),
  location_id uuid not null references public.locations (id),
  user_id uuid references public.profiles (id) on delete set null,
  customer_name text not null check (char_length(customer_name) between 1 and 120),
  customer_email text check (customer_email = lower(customer_email)),
  customer_phone text check (char_length(customer_phone) <= 20),
  space_type text not null references public.space_types (slug),
  during tstzrange not null check (not isempty(during)),
  quantity int not null check (quantity between 1 and 50),
  amount_paise int not null check (amount_paise >= 0), -- total to pay, GST included
  gst_paise int not null check (gst_paise >= 0),
  status public.booking_status not null default 'held',
  source text not null default 'online' check (source in ('online', 'front_desk')),
  hold_expires_at timestamptz,
  checked_in_at timestamptz,
  notes text check (char_length(notes) <= 1000),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check ((status = 'held') = (hold_expires_at is not null))
);
create index bookings_user_idx on public.bookings (user_id, created_at desc);
create index bookings_during_idx on public.bookings using gist (during);
create index bookings_holds_idx on public.bookings (hold_expires_at) where status = 'held';

create table public.booking_items (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete cascade,
  space_id uuid not null references public.spaces (id),
  during tstzrange not null,
  active boolean not null default true,
  -- The guarantee against double booking: enforced by the database itself.
  constraint no_double_booking exclude using gist (space_id with =, during with &&) where (active)
);
create index booking_items_booking_idx on public.booking_items (booking_id);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete cascade,
  kind text not null default 'payment' check (kind in ('payment', 'refund')),
  method text not null check (method in ('demo', 'razorpay', 'cash', 'upi', 'card', 'bank_transfer')),
  amount_paise int not null check (amount_paise >= 0),
  reference text check (char_length(reference) <= 120),
  recorded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index payments_booking_idx on public.payments (booking_id);
create unique index payments_gateway_ref_idx on public.payments (method, reference) where method = 'razorpay';

create table public.cancellation_requests (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete cascade,
  reason text not null check (char_length(reason) between 1 and 1000),
  status public.request_status not null default 'pending',
  refund_paise int check (refund_paise >= 0),
  staff_note text check (char_length(staff_note) <= 1000),
  decided_by uuid references public.profiles (id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index one_pending_cancellation on public.cancellation_requests (booking_id) where status = 'pending';

-- Quotes ---------------------------------------------------------------------

create sequence public.quote_ref_seq start 101;

create table public.quotes (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique default 'Q-' || nextval('public.quote_ref_seq'),
  lead_id uuid not null references public.leads (id) on delete cascade,
  description text not null check (char_length(description) between 1 and 2000),
  quantity int not null check (quantity between 1 and 1000),
  unit_price_paise int not null check (unit_price_paise between 0 and 100000000),
  period text not null check (period in ('one_time', 'day', 'week', 'month')),
  gst_percent numeric(4, 2) not null check (gst_percent between 0 and 50),
  valid_until date not null,
  status public.quote_status not null default 'draft',
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  responded_at timestamptz
);
create index quotes_lead_idx on public.quotes (lead_id);

-- Plans sold through a quote. Wording lives on the website; the price is editable here.
create table public.plans (
  slug text primary key,
  name text not null,
  price_paise int not null check (price_paise between 0 and 100000000),
  per text not null check (per in ('Week', 'Month'))
);
insert into public.plans values
  ('team-synergy', 'Team Synergy Pack', 1599900, 'Month'), ('creative-collective', 'Creative Collective', 350000, 'Week');
alter table public.plans enable row level security;
revoke all on public.plans from anon, authenticated;
grant select on public.plans to anon, authenticated, service_role;
grant update (price_paise) on public.plans to authenticated;
create policy "public reads plans" on public.plans for select to anon, authenticated using (true);
create policy "admin edits plans" on public.plans for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

alter table public.leads add column staff_notes text check (char_length(staff_notes) <= 4000);

-- Helpers --------------------------------------------------------------------

create function private.my_email() returns text
language sql stable security definer set search_path = '' as $$
  select lower(email) from auth.users where id = (select auth.uid())
$$;

create function private.is_my_lead(p_lead uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.leads where id = p_lead and email = private.my_email())
$$;

create function private.require_staff() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_staff() then raise exception 'not_allowed' using errcode = '42501'; end if;
end $$;

create function private.release_expired_holds() returns void
language plpgsql security definer set search_path = '' as $$
begin
  with gone as (
    update public.bookings set status = 'expired', hold_expires_at = null
    where id in (select id from public.bookings
                 where status = 'held' and hold_expires_at <= now()
                 for update skip locked)
    returning id
  )
  update public.booking_items i set active = false from gone where i.booking_id = gone.id;
end $$;

-- Turns the dates and times a person picks into an exact period, and applies opening rules.
create function private.booking_period(
  p_type public.space_types, p_loc public.locations,
  p_start date, p_end date, p_from time, p_to time
) returns tstzrange
language plpgsql stable set search_path = '' as $$
declare v_from time; v_to time;
begin
  if p_start is null then raise exception 'date_required'; end if;
  if p_type.unit = 'hour' then
    p_end := p_start; v_from := p_from; v_to := p_to;
    if v_from is null or v_to is null or v_to <= v_from then raise exception 'time_invalid'; end if;
    if v_from <> date_trunc('hour', v_from) or v_to <> date_trunc('hour', v_to) then raise exception 'time_invalid'; end if;
    if v_from < p_loc.open_time or v_to > p_loc.close_time then raise exception 'outside_hours'; end if;
    if extract(epoch from v_to - v_from) / 3600 < p_type.min_units then raise exception 'too_short'; end if;
  else
    p_end := coalesce(p_end, p_start); v_from := p_loc.open_time; v_to := p_loc.close_time;
    if p_end < p_start then raise exception 'date_invalid'; end if;
    if p_end - p_start > 30 then raise exception 'too_long'; end if;
  end if;
  if p_start > (now() at time zone p_loc.timezone)::date + 180 then raise exception 'too_far_ahead'; end if;

  if not (extract(dow from p_start)::int = any (p_loc.open_days))
     or not (extract(dow from p_end)::int = any (p_loc.open_days))
     or exists (select 1 from public.closures c where c.location_id = p_loc.id and c.day in (p_start, p_end))
  then raise exception 'closed_that_day'; end if;

  return tstzrange((p_start + v_from) at time zone p_loc.timezone,
                   (p_end + v_to) at time zone p_loc.timezone, '[)');
end $$;

-- Open days in the period; closed days in the middle of a booking are not charged.
create function private.billable_days(p_loc public.locations, p_start date, p_end date) returns int
language sql stable set search_path = '' as $$
  select count(*)::int from generate_series(p_start, coalesce(p_end, p_start), interval '1 day') g
  where extract(dow from g)::int = any (p_loc.open_days)
    and not exists (select 1 from public.closures c where c.location_id = p_loc.id and c.day = g::date)
$$;

-- Availability ---------------------------------------------------------------

-- Free spaces for a period with the price of each. Shows no customer details, so it is public.
create function public.check_availability(
  p_space_type text, p_start date, p_end date default null, p_from time default null, p_to time default null
) returns table (space_id uuid, name text, capacity int, available boolean, total_paise int)
language plpgsql stable security definer set search_path = '' as $$
declare t public.space_types; l public.locations; r tstzrange; units int;
begin
  select * into t from public.space_types where slug = p_space_type and active and checkout = 'instant';
  if not found then raise exception 'not_bookable'; end if;
  select * into strict l from public.locations where active order by slug limit 1;
  r := private.booking_period(t, l, p_start, p_end, p_from, p_to);
  units := case t.unit when 'hour' then extract(epoch from upper(r) - lower(r))::int / 3600
                       else private.billable_days(l, p_start, p_end) end;
  return query
    select s.id, s.name, s.capacity,
      (case t.unit when 'hour' then lower(r) else upper(r) end) > now()
        and not exists (
          select 1 from public.booking_items i join public.bookings b on b.id = i.booking_id
          where i.space_id = s.id and i.active and i.during && r
            and not (b.status = 'held' and b.hold_expires_at <= now())),
      private.with_gst(l, coalesce(s.price_paise, t.price_paise)::bigint * units)
    from public.spaces s
    where s.active and s.location_id = l.id and s.space_type = coalesce(t.pool, t.slug)
    order by length(s.name), s.name;
end $$;

create function private.with_gst(l public.locations, p bigint) returns int
language sql immutable set search_path = '' as $$
  select (case when l.prices_include_gst then p else round(p * (100 + l.gst_percent) / 100) end)::int
$$;

-- Creates a booking. Shared by the website (a timed hold) and the front desk (confirmed at once).
create function private.make_booking(
  p_space_type text, p_start date, p_end date, p_from time, p_to time,
  p_quantity int, p_space uuid, p_user uuid, p_name text, p_email text, p_phone text,
  p_notes text, p_source text, p_status public.booking_status
) returns public.bookings
language plpgsql security definer set search_path = '' as $$
declare
  t public.space_types; l public.locations; r tstzrange; b public.bookings;
  units int; picked uuid[]; total bigint; amount int;
begin
  select * into t from public.space_types where slug = p_space_type and active and checkout = 'instant';
  if not found then raise exception 'not_bookable'; end if;
  select * into strict l from public.locations where active order by slug limit 1;
  r := private.booking_period(t, l, p_start, p_end, p_from, p_to);
  if upper(r) <= now() or (t.unit = 'hour' and lower(r) <= now()) then raise exception 'in_the_past'; end if;
  if p_quantity is null or p_quantity < 1 or p_quantity > 50 then raise exception 'quantity_invalid'; end if;
  if t.unit = 'hour' and p_quantity <> 1 then raise exception 'quantity_invalid'; end if;

  -- Requests for the same kind of space take turns, so two people never pick the same free desk.
  perform pg_advisory_xact_lock(hashtextextended('book:' || coalesce(t.pool, t.slug), 0));
  perform private.release_expired_holds();

  select array_agg(id) into picked from (
    select s.id from public.spaces s
    where s.active and s.location_id = l.id and s.space_type = coalesce(t.pool, t.slug)
      and (p_space is null or s.id = p_space)
      and not exists (select 1 from public.booking_items i
                      where i.space_id = s.id and i.active and i.during && r)
    order by length(s.name), s.name limit p_quantity
  ) free;
  if coalesce(cardinality(picked), 0) < p_quantity then raise exception 'not_available'; end if;

  units := case t.unit when 'hour' then extract(epoch from upper(r) - lower(r))::int / 3600
                       else private.billable_days(l, p_start, p_end) end;
  select sum(coalesce(s.price_paise, t.price_paise)::bigint * units) into total
    from public.spaces s where s.id = any (picked);
  amount := private.with_gst(l, total);

  insert into public.bookings (location_id, user_id, customer_name, customer_email, customer_phone, space_type,
      during, quantity, amount_paise, gst_paise, status, source, hold_expires_at, notes, created_by)
  values (l.id, p_user, trim(p_name), lower(nullif(trim(p_email), '')), nullif(trim(p_phone), ''), t.slug, r, p_quantity,
      amount, amount - round(amount * 100 / (100 + l.gst_percent))::int, p_status, p_source,
      case when p_status = 'held' then now() + make_interval(mins => l.hold_minutes) end,
      nullif(trim(p_notes), ''), (select auth.uid()))
  returning * into b;
  insert into public.booking_items (booking_id, space_id, during) select b.id, x, r from unnest(picked) x;
  return b;
end $$;

-- Customer: hold a space while paying. The email always comes from the verified login.
create function public.hold_booking(
  p_space_type text, p_start date, p_name text, p_phone text,
  p_end date default null, p_from time default null, p_to time default null,
  p_quantity int default 1, p_space uuid default null, p_notes text default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); b public.bookings;
begin
  if me is null then raise exception 'sign_in_required' using errcode = '42501'; end if;
  if (select count(*) from public.bookings where user_id = me and status = 'held' and hold_expires_at > now()) >= 3
  then raise exception 'too_many_holds'; end if;
  update public.profiles set full_name = coalesce(full_name, trim(p_name)), phone = coalesce(phone, trim(p_phone)) where id = me;
  b := private.make_booking(p_space_type, p_start, p_end, p_from, p_to, p_quantity, p_space, me,
                            p_name, private.my_email(), p_phone, p_notes, 'online', 'held');
  return b.id;
end $$;

-- Website server only: record a payment it has checked, and confirm the booking.
-- Safe to call twice for the same payment.
create function public.confirm_payment(p_booking uuid, p_method text, p_reference text, p_amount_paise int)
returns public.booking_status
language plpgsql security definer set search_path = '' as $$
declare b public.bookings;
begin
  if p_method not in ('demo', 'razorpay') then raise exception 'method_invalid'; end if;
  select * into b from public.bookings where id = p_booking for update;
  if not found then raise exception 'not_found'; end if;
  if b.status = 'confirmed' and exists (select 1 from public.payments
      where booking_id = b.id and method = p_method and reference = p_reference) then return b.status; end if;
  if b.status <> 'held' or b.hold_expires_at <= now() then raise exception 'hold_expired'; end if;
  if p_amount_paise <> b.amount_paise then raise exception 'amount_mismatch'; end if;
  insert into public.payments (booking_id, method, reference, amount_paise)
  values (b.id, p_method, p_reference, p_amount_paise);
  update public.bookings set status = 'confirmed', hold_expires_at = null where id = b.id;
  return 'confirmed';
end $$;

create function public.release_hold(p_booking uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.bookings set status = 'cancelled', hold_expires_at = null
  where id = p_booking and user_id = (select auth.uid()) and status = 'held';
  if found then update public.booking_items set active = false where booking_id = p_booking; end if;
end $$;

create function public.request_cancellation(p_booking uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.bookings where id = p_booking and user_id = (select auth.uid())
                 and status = 'confirmed' and checked_in_at is null and lower(during) > now())
  then raise exception 'cannot_cancel'; end if;
  insert into public.cancellation_requests (booking_id, reason) values (p_booking, trim(p_reason));
exception when unique_violation then raise exception 'already_requested';
end $$;

-- Staff ----------------------------------------------------------------------

create function public.staff_book(
  p_space_type text, p_start date, p_name text, p_method text,
  p_email text default null, p_phone text default null,
  p_end date default null, p_from time default null, p_to time default null,
  p_quantity int default 1, p_space uuid default null, p_notes text default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare b public.bookings;
begin
  perform private.require_staff();
  if p_method not in ('cash', 'upi', 'card', 'bank_transfer', 'unpaid') then raise exception 'method_invalid'; end if;
  b := private.make_booking(p_space_type, p_start, p_end, p_from, p_to, p_quantity, p_space, null,
                            p_name, p_email, p_phone, p_notes, 'front_desk', 'confirmed');
  if p_method <> 'unpaid' then
    insert into public.payments (booking_id, method, amount_paise, recorded_by)
    values (b.id, p_method, b.amount_paise, (select auth.uid()));
  end if;
  return b.id;
end $$;

create function public.record_payment(p_booking uuid, p_method text, p_reference text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare b public.bookings; due int;
begin
  perform private.require_staff();
  if p_method not in ('cash', 'upi', 'card', 'bank_transfer') then raise exception 'method_invalid'; end if;
  select * into b from public.bookings where id = p_booking and status in ('confirmed', 'completed') for update;
  if not found then raise exception 'not_found'; end if;
  select b.amount_paise - coalesce(sum(amount_paise) filter (where kind = 'payment'), 0) into due
    from public.payments where booking_id = b.id;
  if due <= 0 then raise exception 'already_paid'; end if;
  insert into public.payments (booking_id, method, amount_paise, reference, recorded_by)
  values (b.id, p_method, due, nullif(trim(p_reference), ''), (select auth.uid()));
end $$;

create function public.check_in(p_booking uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_staff();
  update public.bookings set checked_in_at = now()
  where id = p_booking and status = 'confirmed' and checked_in_at is null
    and (lower(during) at time zone 'Asia/Kolkata')::date <= (now() at time zone 'Asia/Kolkata')::date
    and upper(during) > now();
  if not found then raise exception 'cannot_check_in'; end if;
end $$;

create function public.move_booking(p_item uuid, p_space uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_staff();
  perform private.release_expired_holds();
  update public.booking_items i set space_id = p_space
  from public.spaces old, public.spaces new
  where i.id = p_item and i.active and old.id = i.space_id and new.id = p_space
    and new.active and new.space_type = old.space_type and new.location_id = old.location_id;
  if not found then raise exception 'cannot_move'; end if;
exception when exclusion_violation then raise exception 'not_available';
end $$;

create function public.decide_cancellation(p_request uuid, p_approve boolean, p_refund_paise int default 0, p_note text default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare c public.cancellation_requests; paid int; how text;
begin
  perform private.require_staff();
  select * into c from public.cancellation_requests where id = p_request and status = 'pending' for update;
  if not found then raise exception 'not_found'; end if;
  if p_approve then
    select coalesce(sum(case kind when 'payment' then amount_paise else -amount_paise end), 0),
           (array_agg(method order by created_at) filter (where kind = 'payment'))[1]
      into paid, how from public.payments where booking_id = c.booking_id;
    if coalesce(p_refund_paise, 0) < 0 or coalesce(p_refund_paise, 0) > paid then raise exception 'refund_too_large'; end if;
    update public.bookings set status = 'cancelled' where id = c.booking_id and status = 'confirmed';
    if not found then raise exception 'cannot_cancel'; end if;
    update public.booking_items set active = false where booking_id = c.booking_id;
    if p_refund_paise > 0 then
      insert into public.payments (booking_id, kind, method, amount_paise, recorded_by)
      values (c.booking_id, 'refund', how, p_refund_paise, (select auth.uid()));
    end if;
  end if;
  update public.cancellation_requests set status = (case when p_approve then 'approved' else 'declined' end)::public.request_status,
    refund_paise = case when p_approve then coalesce(p_refund_paise, 0) end,
    staff_note = nullif(trim(p_note), ''), decided_by = (select auth.uid()), decided_at = now()
  where id = c.id;
end $$;

-- Staff cancel on a customer's behalf, for example by phone or for a walk-in.
create function public.staff_cancel(p_booking uuid, p_reason text, p_refund_paise int default 0) returns void
language plpgsql security definer set search_path = '' as $$
declare c uuid;
begin
  perform private.require_staff();
  insert into public.cancellation_requests (booking_id, reason) values (p_booking, trim(p_reason)) returning id into c;
  perform public.decide_cancellation(c, true, p_refund_paise, 'Cancelled by staff');
exception when unique_violation then raise exception 'already_requested';
end $$;

create function public.update_tour(p_tour uuid, p_status public.tour_status, p_at timestamptz default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_lead uuid;
begin
  perform private.require_staff();
  if p_status = 'confirmed' and (p_at is null or p_at <= now()) then raise exception 'date_invalid'; end if;
  update public.tours set status = p_status, scheduled_at = coalesce(p_at, scheduled_at) where id = p_tour returning lead_id into v_lead;
  if v_lead is null then raise exception 'not_found'; end if;
  if p_status = 'confirmed' then
    update public.leads set status = 'tour_scheduled' where id = v_lead and status in ('new', 'contacted');
  end if;
end $$;

-- Numbers for the staff home page. Revenue is included for Admin only.
create function public.staff_summary() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'Asia/Kolkata')::date;
  day tstzrange := tstzrange(today::timestamp at time zone 'Asia/Kolkata', (today + 1)::timestamp at time zone 'Asia/Kolkata');
  month_start timestamptz := date_trunc('month', today::timestamp) at time zone 'Asia/Kolkata';
begin
  perform private.require_staff();
  return jsonb_build_object(
    'bookings_today', (select count(*) from public.bookings where status in ('confirmed', 'completed') and during && day),
    'checked_in', (select count(*) from public.bookings where status in ('confirmed', 'completed') and during && day and checked_in_at is not null),
    'new_leads', (select count(*) from public.leads where status = 'new'),
    'tours_to_confirm', (select count(*) from public.tours where status = 'requested'),
    'pending_cancellations', (select count(*) from public.cancellation_requests where status = 'pending'),
    'occupancy', (select coalesce(jsonb_agg(o order by o.sort), '[]') from (
      select t.name, t.sort, count(s.id) as total, count(s.id) filter (where exists (
          select 1 from public.booking_items i join public.bookings b on b.id = i.booking_id
          where i.space_id = s.id and i.active and i.during && day and b.status in ('confirmed', 'completed'))) as booked
      from public.space_types t join public.spaces s on s.space_type = t.slug and s.active
      where t.checkout = 'instant' group by t.slug) o),
    'month_revenue_paise', case when private.is_admin() then
      (select coalesce(sum(case kind when 'payment' then amount_paise else -amount_paise end), 0) from public.payments where created_at >= month_start) end,
    'leads_by_status', case when private.is_admin() then
      (select coalesce(jsonb_object_agg(status, n), '{}') from (select status, count(*) n from public.leads group by status) x) end
  );
end $$;

create function public.send_quote(
  p_lead uuid, p_description text, p_quantity int, p_unit_price_paise int, p_period text, p_valid_until date
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare q uuid; gst numeric;
begin
  perform private.require_staff();
  if p_valid_until < (now() at time zone 'Asia/Kolkata')::date then raise exception 'date_invalid'; end if;
  select l.gst_percent into strict gst from public.locations l join public.leads d on d.location_id = l.id where d.id = p_lead;
  insert into public.quotes (lead_id, description, quantity, unit_price_paise, period, gst_percent, valid_until, status, created_by)
  values (p_lead, trim(p_description), p_quantity, p_unit_price_paise, p_period, gst, p_valid_until, 'sent', (select auth.uid()))
  returning id into q;
  update public.leads set status = 'quote_sent' where id = p_lead and status not in ('won', 'lost');
  return q;
end $$;

create function public.answer_quote(p_quote uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_lead uuid;
begin
  update public.quotes q set status = (case when p_accept then 'accepted' else 'declined' end)::public.quote_status, responded_at = now()
  from public.leads l
  where q.id = p_quote and l.id = q.lead_id and l.email = private.my_email() and q.status = 'sent'
    and q.valid_until >= (now() at time zone 'Asia/Kolkata')::date
  returning q.lead_id into v_lead;
  if v_lead is null then raise exception 'cannot_answer'; end if;
  if p_accept then update public.leads set status = 'won' where id = v_lead; end if;
end $$;

create function public.set_user_role(p_user uuid, p_role public.user_role) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'not_allowed' using errcode = '42501'; end if;
  if p_user = (select auth.uid()) then raise exception 'cannot_change_own_role'; end if;
  update public.profiles set role = p_role where id = p_user;
  if not found then raise exception 'not_found'; end if;
end $$;

-- Staff list with emails, which live in the auth schema.
create function public.list_people() returns table (id uuid, email text, full_name text, phone text, role public.user_role, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'not_allowed' using errcode = '42501'; end if;
  return query select p.id, u.email::text, p.full_name, p.phone, p.role, p.created_at
    from public.profiles p join auth.users u on u.id = p.id order by p.role desc, p.created_at;
end $$;

-- Permissions ------------------------------------------------------------------

alter table public.closures enable row level security;
alter table public.spaces enable row level security;
alter table public.bookings enable row level security;
alter table public.booking_items enable row level security;
alter table public.payments enable row level security;
alter table public.cancellation_requests enable row level security;
alter table public.quotes enable row level security;

revoke all on public.closures, public.spaces, public.bookings, public.booking_items, public.payments,
  public.cancellation_requests, public.quotes from anon, authenticated;
revoke all on sequence public.booking_ref_seq, public.quote_ref_seq from public, anon, authenticated;
grant select, insert, update, delete on public.closures, public.spaces, public.bookings, public.booking_items,
  public.payments, public.cancellation_requests, public.quotes to service_role;
grant usage on sequence public.booking_ref_seq, public.quote_ref_seq to service_role;

grant select on public.closures, public.spaces to anon, authenticated;
grant select on public.bookings, public.booking_items, public.payments, public.cancellation_requests, public.quotes to authenticated;
-- Row policies below limit these to Admin.
grant insert, delete on public.closures to authenticated;
grant insert (location_id, space_type, name, capacity, price_paise, active),
      update (name, capacity, price_paise, active) on public.spaces to authenticated;
grant update (price_paise, min_units, active) on public.space_types to authenticated;
grant update (open_time, close_time, open_days, gst_percent, prices_include_gst, hold_minutes, address) on public.locations to authenticated;
grant update (staff_notes) on public.leads to authenticated;

create policy "public reads closures" on public.closures for select to anon, authenticated using (true);
create policy "admin adds closures" on public.closures for insert to authenticated with check ((select private.is_admin()));
create policy "admin removes closures" on public.closures for delete to authenticated using ((select private.is_admin()));
create policy "public reads active spaces" on public.spaces for select to anon using (active);
create policy "signed in read spaces" on public.spaces for select to authenticated using (active or (select private.is_staff())
  or exists (select 1 from public.booking_items i join public.bookings b on b.id = i.booking_id where i.space_id = spaces.id and b.user_id = (select auth.uid())));
create policy "admin adds spaces" on public.spaces for insert to authenticated with check ((select private.is_admin()));
create policy "admin edits spaces" on public.spaces for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "staff read all space types" on public.space_types for select to authenticated using ((select private.is_staff()));
create policy "admin edits space types" on public.space_types for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "admin edits locations" on public.locations for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

create policy "own or staff bookings" on public.bookings for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_staff()));
create policy "own or staff items" on public.booking_items for select to authenticated
  using ((select private.is_staff()) or exists (select 1 from public.bookings b where b.id = booking_id and b.user_id = (select auth.uid())));
create policy "own or staff payments" on public.payments for select to authenticated
  using ((select private.is_staff()) or exists (select 1 from public.bookings b where b.id = booking_id and b.user_id = (select auth.uid())));
create policy "own or staff cancellations" on public.cancellation_requests for select to authenticated
  using ((select private.is_staff()) or exists (select 1 from public.bookings b where b.id = booking_id and b.user_id = (select auth.uid())));
create policy "own tours" on public.tours for select to authenticated using (private.is_my_lead(lead_id));
create policy "own or staff quotes" on public.quotes for select to authenticated
  using ((select private.is_staff()) or (status <> 'draft' and private.is_my_lead(lead_id)));

-- Functions are callable by everyone unless said otherwise, so close them all and open what is needed.
revoke all on all functions in schema private from public, anon, authenticated;
revoke all on function
  public.check_availability(text, date, date, time, time),
  public.hold_booking(text, date, text, text, date, time, time, int, uuid, text),
  public.confirm_payment(uuid, text, text, int), public.release_hold(uuid), public.request_cancellation(uuid, text),
  public.staff_book(text, date, text, text, text, text, date, time, time, int, uuid, text),
  public.record_payment(uuid, text, text), public.check_in(uuid), public.move_booking(uuid, uuid),
  public.decide_cancellation(uuid, boolean, int, text), public.staff_cancel(uuid, text, int),
  public.update_tour(uuid, public.tour_status, timestamptz), public.staff_summary(), public.send_quote(uuid, text, int, int, text, date),
  public.answer_quote(uuid, boolean), public.set_user_role(uuid, public.user_role), public.list_people()
from public, anon, authenticated;
grant execute on function private.is_staff(), private.is_admin(), private.is_my_lead(uuid) to authenticated;
grant execute on function public.check_availability(text, date, date, time, time) to anon, authenticated, service_role;
grant execute on function public.confirm_payment(uuid, text, text, int) to service_role;
grant execute on function
  public.hold_booking(text, date, text, text, date, time, time, int, uuid, text),
  public.release_hold(uuid), public.request_cancellation(uuid, text),
  public.staff_book(text, date, text, text, text, text, date, time, time, int, uuid, text),
  public.record_payment(uuid, text, text), public.check_in(uuid), public.move_booking(uuid, uuid),
  public.decide_cancellation(uuid, boolean, int, text), public.staff_cancel(uuid, text, int),
  public.update_tour(uuid, public.tour_status, timestamptz), public.staff_summary(), public.send_quote(uuid, text, int, int, text, date),
  public.answer_quote(uuid, boolean), public.set_user_role(uuid, public.user_role), public.list_people()
to authenticated;

-- Placeholder prices and spaces. Admin can change all of these in the app. -----

update public.space_types set unit = 'day', price_paise = 50000 where slug in ('day-passes', 'flexible-desks');
update public.space_types set pool = 'flexible-desks' where slug = 'day-passes';
update public.space_types set unit = 'hour', price_paise = v.price, min_units = v.min
  from (values ('meeting-rooms', 60000, 1), ('conference-rooms', 100000, 1), ('board-rooms', 180000, 2), ('podcast-studio', 120000, 1)) v(slug, price, min)
  where space_types.slug = v.slug;
update public.space_types set price_paise = v.price
  from (values ('dedicated-desks', 799900), ('md-cabins', 3500000), ('virtual-office', 149900)) v(slug, price)
  where space_types.slug = v.slug;

alter table public.space_types
  add constraint instant_is_hour_or_day check (checkout = 'quote' or unit in ('hour', 'day'));

insert into public.spaces (location_id, space_type, name, capacity)
select l.id, v.type, v.prefix || case when v.n > 1 then ' ' || g else '' end, v.capacity
from public.locations l,
  (values ('flexible-desks', 'Desk F', 40, 1), ('dedicated-desks', 'Desk D', 60, 1), ('md-cabins', 'MD Cabin', 4, 4),
          ('meeting-rooms', 'Meeting Room', 3, 6), ('conference-rooms', 'Conference Room', 2, 10),
          ('board-rooms', 'Board Room', 1, 18), ('podcast-studio', 'Podcast Studio', 1, 4)) v(type, prefix, n, capacity),
  lateral generate_series(1, v.n) g
where l.slug = 'gachibowli';
