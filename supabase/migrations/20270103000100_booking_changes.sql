-- Redesign step 3: changing a booking, change requests, spaces out of use, no-shows, booking history, reports.

alter table public.bookings add column no_show_at timestamptz;

-- What staff did with a booking, and their notes. Customers never see this.
create table public.booking_events (
  id bigint generated always as identity primary key,
  booking_id uuid not null references public.bookings (id) on delete cascade,
  actor uuid references public.profiles (id) on delete set null,
  event text not null check (event in ('changed', 'moved', 'note', 'no_show', 'no_show_undone')),
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index booking_events_idx on public.booking_events (booking_id, id);

-- A repair, cleaning or anything else that keeps a room or desk from being booked.
create table public.space_blocks (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.spaces (id) on delete cascade,
  during tstzrange not null check (not isempty(during)),
  reason text not null check (char_length(reason) between 1 and 120),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index space_blocks_idx on public.space_blocks using gist (space_id, during);

-- Customers ask for a new day or time; staff decide, as with cancellations.
create table public.change_requests (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete cascade,
  during tstzrange not null check (not isempty(during)),
  message text check (char_length(message) <= 1000),
  status public.request_status not null default 'pending',
  staff_note text check (char_length(staff_note) <= 1000),
  decided_by uuid references public.profiles (id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index one_pending_change on public.change_requests (booking_id) where status = 'pending';
create index change_requests_booking_idx on public.change_requests (booking_id);

create function private.close_change_requests() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.change_requests set status = 'declined', staff_note = 'The booking was cancelled.', decided_at = now()
  where booking_id = new.id and status = 'pending';
  return null;
end $$;
create trigger bookings_cancelled after update of status on public.bookings
  for each row when (new.status = 'cancelled' and old.status <> 'cancelled') execute function private.close_change_requests();

-- Availability, now also closed for blocked spaces ---------------------------------

-- p_except: a booking that is being changed does not stand in its own way.
create function private.is_free(p_space uuid, p_during tstzrange, p_except uuid default null) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.booking_items i join public.bookings b on b.id = i.booking_id
      where i.space_id = p_space and i.active and i.during && p_during and i.booking_id is distinct from p_except
        and not (b.status = 'held' and b.hold_expires_at <= now()))
    and not exists (select 1 from public.space_blocks k where k.space_id = p_space and k.during && p_during)
$$;

create or replace function public.check_availability(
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
      (case t.unit when 'hour' then lower(r) else upper(r) end) > now() and private.is_free(s.id, r),
      private.with_gst(l, coalesce(s.price_paise, t.price_paise)::bigint * units)
    from public.spaces s
    where s.active and s.location_id = l.id and s.space_type = coalesce(t.pool, t.slug)
    order by length(s.name), s.name;
end $$;

create or replace function public.day_slots(p_space_type text, p_day date)
returns table (space_id uuid, name text, capacity int, price_paise int, taken int[])
language plpgsql stable security definer set search_path = '' as $$
declare t public.space_types; l public.locations;
begin
  select * into t from public.space_types where slug = p_space_type and active and checkout = 'instant' and unit = 'hour';
  if not found then raise exception 'not_bookable'; end if;
  select * into strict l from public.locations where active order by slug limit 1;
  perform private.booking_period(t, l, p_day, null, l.open_time, l.close_time); -- refuses closed days and dates too far ahead
  return query
    select s.id, s.name, s.capacity, coalesce(s.price_paise, t.price_paise),
      coalesce((
        select array_agg(h.n order by h.n)
        from generate_series(extract(hour from l.open_time)::int, extract(hour from l.close_time)::int - 1) h(n),
          lateral (select (p_day + make_interval(hours => h.n)) at time zone l.timezone as at) x
        where x.at <= now() or not private.is_free(s.id, tstzrange(x.at, x.at + interval '1 hour', '[)'))), '{}')
    from public.spaces s
    where s.active and s.location_id = l.id and s.space_type = coalesce(t.pool, t.slug)
    order by length(s.name), s.name;
end $$;

-- Same as before, but it skips blocked spaces, and the front desk can also book the hour that is already running.
create or replace function private.make_booking(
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
  if upper(r) <= now() or (t.unit = 'hour' and lower(r) <= now() - case when p_source = 'front_desk' then interval '1 hour' else interval '0' end)
  then raise exception 'in_the_past'; end if;
  if p_quantity is null or p_quantity < 1 or p_quantity > 50 then raise exception 'quantity_invalid'; end if;
  if t.unit = 'hour' and p_quantity <> 1 then raise exception 'quantity_invalid'; end if;

  -- Requests for the same kind of space take turns, so two people never pick the same free desk.
  perform pg_advisory_xact_lock(hashtextextended('book:' || coalesce(t.pool, t.slug), 0));
  perform private.release_expired_holds();

  select array_agg(id) into picked from (
    select s.id from public.spaces s
    where s.active and s.location_id = l.id and s.space_type = coalesce(t.pool, t.slug)
      and (p_space is null or s.id = p_space) and private.is_free(s.id, r)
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

-- Changing a booking -----------------------------------------------------------------

create function private.net_paid(p_booking uuid) returns int
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(case kind when 'payment' then amount_paise else -amount_paise end), 0)::int from public.payments where booking_id = p_booking
$$;
create function private.place_names(p_spaces uuid[]) returns text
language sql stable security definer set search_path = '' as $$
  select string_agg(name, ', ' order by length(name), name) from public.spaces where id = any (p_spaces)
$$;

create type private.change_plan as (during tstzrange, type text, spaces uuid[], amount int, hours int);

-- Works out a change without saving anything: is it possible, which places, and what does it cost now?
create function private.plan_change(b public.bookings, p_start date, p_end date, p_from time, p_to time, p_space uuid)
returns private.change_plan
language plpgsql stable security definer set search_path = '' as $$
declare
  t public.space_types; was public.space_types; s public.spaces; l public.locations; m public.memberships; r private.change_plan;
  mine uuid[]; units int; old_units int; rate bigint; old_rate bigint; used int; month daterange;
begin
  if b.status <> 'confirmed' or b.no_show_at is not null then raise exception 'change_closed'; end if;
  select * into strict t from public.space_types where slug = b.space_type;
  select * into strict l from public.locations where id = b.location_id;
  was := t;
  select array_agg(space_id) into mine from public.booking_items where booking_id = b.id and active;

  if p_space is not null then
    select * into s from public.spaces where id = p_space and active and location_id = l.id;
    if not found then raise exception 'cannot_move'; end if;
    if t.unit = 'hour' then -- any other room by the hour is fine
      select * into t from public.space_types where slug = s.space_type and unit = 'hour' and checkout = 'instant';
      if not found then raise exception 'cannot_move'; end if;
    elsif s.space_type <> coalesce(t.pool, t.slug) or b.quantity <> 1 then raise exception 'cannot_move';
    end if;
  end if;
  r.type := t.slug;

  r.during := private.booking_period(t, l, p_start, p_end, p_from, p_to);
  if upper(r.during) <= now() then raise exception 'in_the_past'; end if;
  -- For desks only the day counts, because opening hours may have changed since.
  if (case when t.unit = 'hour' then lower(r.during) <> lower(b.during) else p_start <> (lower(b.during) at time zone l.timezone)::date end) then
    if b.checked_in_at is not null then raise exception 'already_here'; end if;
    if (t.unit = 'hour' and lower(r.during) <= now() - interval '1 hour') or p_start < private.today() then raise exception 'in_the_past'; end if;
  end if;

  -- Keeps the same places when they are free.
  select array_agg(id) into r.spaces from (
    select x.id from public.spaces x
    where x.location_id = l.id and x.space_type = coalesce(t.pool, t.slug) and (x.active or x.id = any (mine))
      and (p_space is null or x.id = p_space) and private.is_free(x.id, r.during, b.id)
    order by x.id = any (mine) desc, length(x.name), x.name limit b.quantity
  ) free;
  if coalesce(cardinality(r.spaces), 0) < b.quantity then raise exception 'not_available'; end if;

  if t.unit = 'hour' then
    units := extract(epoch from upper(r.during) - lower(r.during))::int / 3600;
    old_units := extract(epoch from upper(b.during) - lower(b.during))::int / 3600;
  else
    units := private.billable_days(l, p_start, p_end);
    old_units := private.billable_days(l, (lower(b.during) at time zone l.timezone)::date, (upper(b.during) at time zone l.timezone)::date);
  end if;
  r.hours := 0;

  -- Paid with included hours: the hours follow the booking.
  if b.membership_id is not null then
    if not t.included_hours then raise exception 'hours_not_allowed'; end if;
    select * into strict m from public.memberships where id = b.membership_id;
    if m.status <> 'active' or p_start not between m.start_date and m.end_date then raise exception 'no_membership'; end if;
    month := private.billing_month(m, p_start);
    used := private.hours_used(m, month) - case when month @> (lower(b.during) at time zone l.timezone)::date then b.covered_hours else 0 end;
    if used + units > m.room_hours then raise exception 'not_enough_hours'; end if;
    r.hours := units; r.amount := 0;
    return r;
  end if;

  select sum(coalesce(x.price_paise, t.price_paise)) into rate from public.spaces x where x.id = any (r.spaces);
  select sum(coalesce(x.price_paise, was.price_paise)) into old_rate from public.spaces x where x.id = any (mine);
  -- The same length at the same rate keeps the price it was booked at, even if prices have changed since.
  r.amount := case when units = old_units and rate = old_rate then b.amount_paise else private.with_gst(l, rate * units) end;
  return r;
end $$;

-- Staff change the day, time or place. With p_check nothing is saved and the answer says what would happen.
-- A higher price is collected afterwards; a lower one is refunded at once, unless the price is kept.
create function public.change_booking(
  p_booking uuid, p_start date, p_end date default null, p_from time default null, p_to time default null,
  p_space uuid default null, p_keep_price boolean default false, p_check boolean default false
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare b public.bookings; r private.change_plan; mine uuid[]; paid int; price int; back int; how text; answer jsonb;
begin
  perform private.require_staff();
  select * into b from public.bookings where id = p_booking for update;
  if not found then raise exception 'not_found'; end if;
  r := private.plan_change(b, p_start, p_end, p_from, p_to, p_space);
  select array_agg(space_id) into mine from public.booking_items where booking_id = b.id and active;
  if r.during = b.during and r.spaces <@ mine then raise exception 'nothing_changed'; end if;

  paid := private.net_paid(b.id);
  price := case when p_keep_price then b.amount_paise else r.amount end;
  back := greatest(paid - price, 0);
  answer := jsonb_build_object('during', r.during::text, 'places', private.place_names(r.spaces), 'old_price', b.amount_paise,
    'new_price', r.amount, 'paid', paid, 'hours', r.hours);
  if p_check then return answer; end if;

  perform private.release_expired_holds();
  begin
    delete from public.booking_items where booking_id = b.id;
    insert into public.booking_items (booking_id, space_id, during) select b.id, x, r.during from unnest(r.spaces) x;
  exception when exclusion_violation then raise exception 'not_available';
  end;
  update public.bookings set during = r.during, space_type = r.type, amount_paise = price,
    gst_paise = 2 * private.half_gst_inside(price, b.gst_percent), covered_hours = r.hours where id = b.id;
  if back > 0 then
    select method into how from public.payments where booking_id = b.id and kind = 'payment' order by created_at limit 1;
    insert into public.payments (booking_id, kind, method, amount_paise, recorded_by) values (b.id, 'refund', how, back, (select auth.uid()));
  end if;
  insert into public.booking_events (booking_id, actor, event, detail) values (b.id, (select auth.uid()), 'changed', jsonb_build_object(
    'from', b.during::text, 'to', r.during::text, 'places_from', private.place_names(mine), 'places_to', private.place_names(r.spaces),
    'price_from', b.amount_paise, 'price_to', price, 'refund', back));
  return answer;
end $$;

-- Moves one desk of a booking. Kept for bookings of several desks.
create or replace function public.move_booking(p_item uuid, p_space uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare i public.booking_items;
begin
  perform private.require_staff();
  perform private.release_expired_holds();
  select x.* into i from public.booking_items x join public.spaces old on old.id = x.space_id join public.spaces new on new.id = p_space
  where x.id = p_item and x.active and new.active and new.space_type = old.space_type and new.location_id = old.location_id for update of x;
  if not found then raise exception 'cannot_move'; end if;
  if not private.is_free(p_space, i.during) then raise exception 'not_available'; end if;
  update public.booking_items set space_id = p_space where id = i.id;
  insert into public.booking_events (booking_id, actor, event, detail) values (i.booking_id, (select auth.uid()), 'moved',
    jsonb_build_object('places_from', private.place_names(array[i.space_id]), 'places_to', private.place_names(array[p_space])));
exception when exclusion_violation then raise exception 'not_available';
end $$;

create function public.add_booking_note(p_booking uuid, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_staff();
  if private.clean(p_note) is null then raise exception 'reason_required'; end if;
  insert into public.booking_events (booking_id, actor, event, detail) values (p_booking, (select auth.uid()), 'note', jsonb_build_object('text', left(trim(p_note), 1000)));
end $$;

-- Nobody came. The space can be booked again for the rest of the time; the money stays as it is.
create function public.set_no_show(p_booking uuid, p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare b public.bookings; hourly boolean;
begin
  perform private.require_staff();
  select * into b from public.bookings where id = p_booking and status = 'confirmed' and checked_in_at is null for update;
  if not found or (b.no_show_at is not null) = p_on then raise exception 'cannot_no_show'; end if;
  if p_on then
    select unit = 'hour' into hourly from public.space_types where slug = b.space_type;
    -- People with a day pass may come at any time of the day.
    if now() < (case when hourly then lower(b.during) + interval '30 minutes' else upper(b.during) end) then raise exception 'too_early_no_show'; end if;
    update public.bookings set no_show_at = now() where id = b.id;
    if upper(b.during) > now() then update public.booking_items set active = false where booking_id = b.id; end if;
  else
    update public.booking_items set active = true where booking_id = b.id;
    update public.bookings set no_show_at = null where id = b.id;
  end if;
  insert into public.booking_events (booking_id, actor, event) values (b.id, (select auth.uid()), case when p_on then 'no_show' else 'no_show_undone' end);
exception when exclusion_violation then raise exception 'not_available';
end $$;

-- As before, and someone marked as a no-show who comes after all gets the space back if it is still free.
create or replace function public.check_in(p_booking uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_staff();
  update public.bookings set checked_in_at = now(), no_show_at = null
  where id = p_booking and status = 'confirmed' and checked_in_at is null
    and (lower(during) at time zone 'Asia/Kolkata')::date <= (now() at time zone 'Asia/Kolkata')::date
    and upper(during) > now();
  if not found then raise exception 'cannot_check_in'; end if;
  update public.booking_items set active = true where booking_id = p_booking and not active;
exception when exclusion_violation then raise exception 'not_available';
end $$;

-- Change requests --------------------------------------------------------------------

create function public.request_change(p_booking uuid, p_start date, p_end date default null, p_from time default null, p_to time default null, p_message text default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare b public.bookings; r private.change_plan;
begin
  select * into b from public.bookings where id = p_booking and user_id = (select auth.uid()) for update;
  if not found then raise exception 'not_found'; end if;
  if b.checked_in_at is not null or lower(b.during) <= now() then raise exception 'change_closed'; end if;
  if exists (select 1 from public.cancellation_requests where booking_id = b.id and status = 'pending') then raise exception 'already_requested'; end if;
  r := private.plan_change(b, p_start, p_end, p_from, p_to, null);
  if r.during = b.during then raise exception 'nothing_changed'; end if;
  if lower(r.during) <= now() and p_from is not null then raise exception 'in_the_past'; end if;
  insert into public.change_requests (booking_id, during, message) values (b.id, r.during, private.clean(p_message));
exception when unique_violation then raise exception 'change_waiting';
end $$;

create function public.withdraw_change(p_request uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.change_requests q using public.bookings b
  where q.id = p_request and q.status = 'pending' and b.id = q.booking_id and b.user_id = (select auth.uid());
  if not found then raise exception 'not_found'; end if;
end $$;

create function public.decide_change(p_request uuid, p_approve boolean, p_keep_price boolean default false, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare q public.change_requests; hourly boolean; a timestamp; z timestamp;
begin
  perform private.require_staff();
  select * into q from public.change_requests where id = p_request and status = 'pending' for update;
  if not found then raise exception 'not_found'; end if;
  if p_approve then
    select t.unit = 'hour' into hourly from public.bookings b join public.space_types t on t.slug = b.space_type where b.id = q.booking_id;
    a := lower(q.during) at time zone 'Asia/Kolkata'; z := upper(q.during) at time zone 'Asia/Kolkata';
    -- Staff may already have moved it by hand.
    if not exists (select 1 from public.bookings where id = q.booking_id and during = q.during) then perform public.change_booking(q.booking_id, a::date, case when not hourly then z::date end, case when hourly then a::time end, case when hourly then z::time end, null, p_keep_price); end if;
  end if;
  update public.change_requests set status = (case when p_approve then 'approved' else 'declined' end)::public.request_status,
    staff_note = private.clean(p_note), decided_by = (select auth.uid()), decided_at = now() where id = q.id;
end $$;

-- Spaces out of use ------------------------------------------------------------------

-- Existing bookings stay. The answer is how many of them now need another place.
create function public.block_space(p_space uuid, p_from timestamptz, p_to timestamptz, p_reason text) returns int
language plpgsql security definer set search_path = '' as $$
declare s public.spaces; r tstzrange;
begin
  perform private.require_staff();
  if p_from is null or p_to is null or p_to <= greatest(p_from, now()) or p_to > p_from + interval '366 days' then raise exception 'block_invalid'; end if;
  if private.clean(p_reason) is null then raise exception 'reason_required'; end if;
  select * into s from public.spaces where id = p_space;
  if not found then raise exception 'not_found'; end if;
  r := tstzrange(p_from, p_to, '[)');
  perform pg_advisory_xact_lock(hashtextextended('book:' || s.space_type, 0)); -- waits for a booking being made right now
  insert into public.space_blocks (space_id, during, reason, created_by) values (s.id, r, trim(p_reason), (select auth.uid()));
  return (select count(distinct i.booking_id) from public.booking_items i join public.bookings b on b.id = i.booking_id
          where i.space_id = s.id and i.active and i.during && r and upper(i.during) > now() and b.status = 'confirmed');
end $$;

-- Back in use from now on. What already happened stays on record.
create function public.unblock_space(p_block uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_staff();
  delete from public.space_blocks where id = p_block and lower(during) >= now();
  if found then return; end if;
  update public.space_blocks set during = tstzrange(lower(during), now(), '[)') where id = p_block and upper(during) > now();
  if not found then raise exception 'not_found'; end if;
end $$;

-- Invoices follow the booking ----------------------------------------------------------

-- As before for a first payment and for refunds. When a paid booking became more expensive, the extra payment
-- replaces its invoice: a credit note for what is left of the old one, and a new invoice for the full price.
create or replace function private.invoice_booking_payment() returns trigger
language plpgsql security definer set search_path = '' as $$
declare b public.bookings; i public.invoices; o public.invoices; t public.space_types; l public.locations; starts timestamp; ends timestamp; left_paise int;
begin
  if new.booking_id is null or new.invoice_id is not null or new.amount_paise = 0 then return null; end if;
  select * into strict b from public.bookings where id = new.booking_id;
  select * into i from public.invoices where booking_id = b.id and kind = 'invoice' and replaced_by is null;
  if new.kind = 'refund' then
    if i.id is not null then perform private.issue_credit(i, new.amount_paise, 'Refund for booking ' || b.ref); end if;
  else
    if i.id is not null then
      left_paise := i.total_paise - (select coalesce(sum(total_paise), 0) from public.invoices where credits_id = i.id);
      if b.amount_paise > left_paise then
        o := i; i := null; i.id := gen_random_uuid();
        if left_paise > 0 then perform private.issue_credit(o, left_paise, 'Booking ' || b.ref || ' changed, new invoice issued'); end if;
        update public.invoices set replaced_by = i.id where id = o.id;
      end if;
    end if;
    if i.number is null then
      select * into strict t from public.space_types where slug = b.space_type;
      select * into strict l from public.locations where id = b.location_id;
      starts := lower(b.during) at time zone l.timezone; ends := upper(b.during) at time zone l.timezone;
      i.kind := 'invoice'; i.location_id := b.location_id; i.booking_id := b.id; i.user_id := b.user_id;
      if o.id is null then
        i.buyer_name := coalesce(b.billing_name, b.customer_name); i.buyer_gstin := b.billing_gstin; i.buyer_address := b.billing_address;
      else
        i.buyer_name := o.buyer_name; i.buyer_gstin := o.buyer_gstin; i.buyer_address := o.buyer_address; i.reason := 'Replaces ' || o.number;
      end if;
      i.buyer_email := b.customer_email;
      i.gst_percent := b.gst_percent; i.total_paise := b.amount_paise;
      i.cgst_paise := b.gst_paise / 2; i.sgst_paise := i.cgst_paise; i.net_paise := b.amount_paise - 2 * i.cgst_paise;
      i.lines := jsonb_build_array(jsonb_build_object(
        'description', t.name || ', ' || to_char(starts, 'FMDD Mon YYYY')
          || case when t.unit = 'hour' then ', ' || to_char(starts, 'FMHH12:MI am') || ' to ' || to_char(ends, 'FMHH12:MI am')
                  when starts::date <> ends::date then ' to ' || to_char(ends, 'FMDD Mon YYYY') else '' end
          || ' (booking ' || b.ref || ')',
        'sac', l.sac_code, 'quantity', b.quantity, 'net_paise', i.net_paise));
      i := private.issue_invoice(i);
      if o.id is not null then update public.payments set invoice_id = i.id where invoice_id = o.id; end if;
    end if;
  end if;
  if i.id is not null then update public.payments set invoice_id = i.id where id = new.id; end if;
  return null;
end $$;

-- What is due now also counts refunds, for bookings that were made shorter and then longer again.
create or replace function public.record_payment(p_booking uuid, p_method text, p_reference text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare b public.bookings; due int;
begin
  perform private.require_staff();
  if p_method not in ('cash', 'upi', 'card', 'bank_transfer') then raise exception 'method_invalid'; end if;
  select * into b from public.bookings where id = p_booking and status in ('confirmed', 'completed') for update;
  if not found then raise exception 'not_found'; end if;
  due := b.amount_paise - private.net_paid(b.id);
  if due <= 0 then raise exception 'already_paid'; end if;
  insert into public.payments (booking_id, method, amount_paise, reference, recorded_by)
  values (b.id, p_method, due, nullif(trim(p_reference), ''), (select auth.uid()));
end $$;

-- Numbers and reports ------------------------------------------------------------------

create or replace function public.desk_summary() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare today date := private.today();
begin
  perform private.require_staff();
  return jsonb_build_object(
    'visitors_expected', (select count(*) from public.visitors where expected_on = today and arrived_at is null and cancelled_at is null),
    'visitors_inside', (select count(*) from public.visitors where expected_on = today and arrived_at is not null and left_at is null),
    'members_in', (select count(*) from public.check_ins where day = today),
    'open_tickets', (select count(*) from public.tickets where status = 'open'),
    'pending_changes', (select count(*) from public.change_requests where status = 'pending'),
    'desks_free', (select count(*) from public.spaces s where s.active and s.space_type = 'flexible-desks' and private.is_free(s.id, private.day_range(today))));
end $$;

-- One month for Admin: income as invoiced (before GST, less credit notes), how full the spaces were, and leads.
create function public.report(p_month date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  m date := date_trunc('month', p_month)::date; today date := private.today(); l public.locations;
  month_end date; until_day date; prev date; prev_until date;
begin
  perform private.require_admin();
  if p_month is null or m > today then raise exception 'date_invalid'; end if;
  select * into strict l from public.locations where active order by slug limit 1;
  month_end := (m + interval '1 month')::date - 1; until_day := least(today, month_end);
  prev := (m - interval '1 month')::date;
  prev_until := case when until_day = month_end then m - 1 else least(prev + (until_day - m), m - 1) end;
  return jsonb_build_object(
    'from', m, 'to', until_day, 'previous_from', prev, 'previous_to', prev_until,
    'income', (select jsonb_agg(jsonb_build_object('month', g::date, 'net', coalesce(x.net, 0)) order by g)
      from generate_series(m - interval '5 months', m, interval '1 month') g
      left join lateral (select sum(case i.kind when 'invoice' then i.net_paise::bigint else -i.net_paise end) net from public.invoices i
        where i.issued_on >= g::date and i.issued_on < (g + interval '1 month')::date) x on true),
    'previous', (select coalesce(sum(case kind when 'invoice' then net_paise::bigint else -net_paise end), 0) from public.invoices where issued_on between prev and prev_until),
    'sources', (select coalesce(jsonb_agg(jsonb_build_object('name', y.source, 'net', y.net) order by y.net desc), '[]') from (
      select case when i.booking_id is not null then case when t.unit = 'hour' then 'Meeting rooms and studio' else 'Day passes and flexible desks' end
                  when i.membership_id is not null then coalesce((select case s.space_type when 'md-cabins' then 'Private cabins' when 'dedicated-desks' then 'Dedicated desks' end
                    from public.membership_spaces a join public.spaces s on s.id = a.space_id where a.membership_id = i.membership_id order by s.space_type desc limit 1), 'Other memberships')
                  else 'Other invoices' end as source,
             sum(case i.kind when 'invoice' then i.net_paise::bigint else -i.net_paise end) as net
      from public.invoices i left join public.bookings b on b.id = i.booking_id left join public.space_types t on t.slug = b.space_type
      where i.issued_on between m and until_day group by 1) y where y.net <> 0),
    'hours', jsonb_build_array(extract(hour from l.open_time)::int, extract(hour from l.close_time)::int),
    'rooms', (select coalesce(jsonb_agg(jsonb_build_object('day', y.w, 'hour', y.h, 'booked', y.booked, 'of', y.possible)), '[]') from (
      select extract(dow from d)::int w, h, count(*) filter (where exists (select 1 from public.booking_items i join public.bookings b on b.id = i.booking_id
          where i.space_id = s.id and i.active and b.status in ('confirmed', 'completed') and i.during @> ((d::date + make_interval(hours => h)) at time zone l.timezone))) booked, count(*) possible
      from generate_series(m, until_day, interval '1 day') d cross join generate_series(extract(hour from l.open_time)::int, extract(hour from l.close_time)::int - 1) h
        cross join (select x.id from public.spaces x join public.space_types t on t.slug = x.space_type where x.active and x.location_id = l.id and t.unit = 'hour') s
      where private.billable_days(l, d::date, d::date) = 1 group by 1, 2) y),
    'desks', (select coalesce(jsonb_agg(jsonb_build_object('day', y.w, 'booked', y.booked, 'of', y.possible)), '[]') from (
      select extract(dow from d)::int w, count(*) filter (where exists (select 1 from public.booking_items i join public.bookings b on b.id = i.booking_id
          where i.space_id = s.id and i.active and b.status in ('confirmed', 'completed') and i.during && private.day_range(d::date))) booked, count(*) possible
      from generate_series(m, until_day, interval '1 day') d cross join (select id from public.spaces where active and location_id = l.id and space_type = 'flexible-desks') s
      where private.billable_days(l, d::date, d::date) = 1 group by 1) y),
    'leads', (select jsonb_build_object('asked', count(*), 'toured', count(*) filter (where exists (select 1 from public.tours t where t.lead_id = d.id)),
        'quoted', count(*) filter (where exists (select 1 from public.quotes q where q.lead_id = d.id and q.status <> 'draft')), 'won', count(*) filter (where d.status = 'won'))
      from public.leads d where (d.created_at at time zone l.timezone)::date between m and until_day),
    'no_shows', (select count(*) from public.bookings where no_show_at is not null and (lower(during) at time zone l.timezone)::date between m and until_day),
    'cancelled', (select count(*) from public.cancellation_requests where status = 'approved' and (decided_at at time zone l.timezone)::date between m and until_day),
    'unpaid', (select coalesce(sum(balance_paise), 0) from public.invoice_list where state in ('due', 'overdue')),
    'late', (select coalesce(sum(balance_paise), 0) from public.invoice_list where state = 'overdue' and due_on < today - 30),
    'deposits', (select coalesce(sum(deposit_paise::bigint), 0) from public.memberships where status = 'active' and today between start_date and end_date),
    'ending', (select count(*) from public.memberships where status = 'active' and end_date between today and today + 60));
end $$;

-- Permissions --------------------------------------------------------------------------

alter table public.booking_events enable row level security;
alter table public.space_blocks enable row level security;
alter table public.change_requests enable row level security;
revoke all on public.booking_events, public.space_blocks, public.change_requests from public, anon, authenticated, service_role;
grant select on public.booking_events, public.space_blocks, public.change_requests to authenticated, service_role;
create policy "staff booking events" on public.booking_events for select to authenticated using ((select private.is_staff()));
create policy "staff space blocks" on public.space_blocks for select to authenticated using ((select private.is_staff()));
create policy "own or staff change requests" on public.change_requests for select to authenticated
  using ((select private.is_staff()) or exists (select 1 from public.bookings b where b.id = booking_id and b.user_id = (select auth.uid())));

revoke all on function private.close_change_requests(), private.is_free(uuid, tstzrange, uuid), private.net_paid(uuid), private.place_names(uuid[]),
  private.plan_change(public.bookings, date, date, time, time, uuid) from public, anon, authenticated;
revoke all on function
  public.change_booking(uuid, date, date, time, time, uuid, boolean, boolean), public.add_booking_note(uuid, text), public.set_no_show(uuid, boolean),
  public.request_change(uuid, date, date, time, time, text), public.withdraw_change(uuid), public.decide_change(uuid, boolean, boolean, text),
  public.block_space(uuid, timestamptz, timestamptz, text), public.unblock_space(uuid), public.report(date)
from public, anon, authenticated;
grant execute on function
  public.change_booking(uuid, date, date, time, time, uuid, boolean, boolean), public.add_booking_note(uuid, text), public.set_no_show(uuid, boolean),
  public.request_change(uuid, date, date, time, time, text), public.withdraw_change(uuid), public.decide_change(uuid, boolean, boolean, text),
  public.block_space(uuid, timestamptz, timestamptz, text), public.unblock_space(uuid), public.report(date)
to authenticated;
