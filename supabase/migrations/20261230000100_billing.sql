-- Phase 4: GST invoices, credit notes, company accounts, memberships, included room hours.

create domain public.gstin as text check (value ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$');
create type public.membership_status as enum ('sent', 'active', 'cancelled');

-- Seller details and billing rules. GST details stay empty until Worksmith provides them.
alter table public.locations
  add column legal_name text check (char_length(legal_name) between 1 and 160),
  add column gstin public.gstin,
  add column state_name text not null default 'Telangana' check (char_length(state_name) between 1 and 60),
  add column state_code text not null default '36' check (state_code ~ '^[0-9]{2}$'),
  add column sac_code text not null default '997212' check (sac_code ~ '^[0-9]{4,8}$'),
  -- Invoice numbers may have at most 16 characters: WS/26-27/00001, credit notes WSC/26-27/00001.
  add column invoice_prefix text not null default 'WS' check (invoice_prefix ~ '^[A-Z0-9]{1,3}$'),
  add column due_days int not null default 7 check (due_days between 0 and 90),
  add column contract_terms text not null default
'SAMPLE TERMS. Replace these with your own agreement before using them with real customers.

1. Worksmith gives the customer the right to use the spaces listed above for the term shown. No tenancy or ownership is created.
2. Fees are charged every month in advance. GST is added at the rate in force on the invoice date.
3. The refundable deposit, if any, is returned after the term ends, less unpaid fees and the cost of any damage.
4. Included room hours are for the customer''s team, are counted for each billing month and do not carry over.
5. Either side may end the membership with 30 days'' written notice.
6. The customer follows the house rules and is responsible for its team and guests.'
    check (char_length(contract_terms) between 1 and 20000);

-- Rooms that a membership's included hours can pay for.
alter table public.space_types add column included_hours boolean not null default false;
update public.space_types set included_hours = true where slug in ('meeting-rooms', 'conference-rooms');

-- A customer's own billing details, copied to each new booking.
alter table public.profiles
  add column billing_name text check (char_length(billing_name) <= 160),
  add column gstin public.gstin,
  add column billing_address text check (char_length(billing_address) <= 400);

-- Company accounts --------------------------------------------------------------

create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 160),
  gstin public.gstin,
  address text check (char_length(address) <= 400),
  phone text check (char_length(phone) <= 20),
  created_at timestamptz not null default now()
);

-- People are listed by email, so they belong to the team as soon as they sign in with it.
create table public.company_members (
  email text primary key check (email = lower(email) and char_length(email) <= 254),
  company_id uuid not null references public.companies (id) on delete cascade,
  name text check (char_length(name) <= 120),
  is_owner boolean not null default false,
  created_at timestamptz not null default now()
);
create index company_members_company_idx on public.company_members (company_id);
create unique index one_owner_per_company on public.company_members (company_id) where is_owner;

-- Memberships -------------------------------------------------------------------

create sequence public.membership_ref_seq start 101;

create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique default 'M-' || nextval('public.membership_ref_seq'),
  location_id uuid not null references public.locations (id),
  company_id uuid not null references public.companies (id),
  quote_id uuid references public.quotes (id) on delete set null,
  description text not null check (char_length(description) between 1 and 500),
  quantity int not null check (quantity between 1 and 1000),
  price_paise int not null check (price_paise between 0 and 100000000), -- each, per month, before GST
  -- A renewal can change the price from the first month of the new term.
  new_price_paise int check (new_price_paise between 0 and 100000000),
  new_price_from date,
  start_date date not null,
  months int not null check (months between 1 and 240),
  ended_on date, -- set only when it ends before the agreed term
  end_date date not null generated always as (least(ended_on, (start_date + make_interval(months => months))::date - 1)) stored,
  room_hours int not null default 0 check (room_hours between 0 and 1000), -- included each billing month
  deposit_paise int not null default 0 check (deposit_paise between 0 and 1000000000),
  terms text not null,
  status public.membership_status not null default 'sent',
  accepted_at timestamptz,
  accepted_name text check (char_length(accepted_name) between 1 and 120),
  accepted_by uuid references public.profiles (id) on delete set null,
  follow_up text check (char_length(follow_up) <= 1000),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check (status <> 'active' or accepted_at is not null),
  check ((new_price_paise is null) = (new_price_from is null))
);
create index memberships_company_idx on public.memberships (company_id);
create index memberships_end_idx on public.memberships (end_date) where status = 'active';
create unique index one_membership_per_quote on public.memberships (quote_id) where status <> 'cancelled';

create table public.membership_spaces (
  membership_id uuid not null references public.memberships (id) on delete cascade,
  space_id uuid not null references public.spaces (id),
  during daterange not null check (not isempty(during)),
  active boolean not null default true,
  primary key (membership_id, space_id),
  -- One desk or cabin cannot be promised to two customers for the same days.
  constraint no_double_assignment exclude using gist (space_id with =, during with &&) where (active)
);

create table public.membership_events (
  id bigint generated always as identity primary key,
  membership_id uuid not null references public.memberships (id) on delete cascade,
  actor uuid references public.profiles (id) on delete set null,
  event text not null,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index membership_events_idx on public.membership_events (membership_id, created_at);

-- Invoices ----------------------------------------------------------------------

create table public.invoice_counters (
  location_id uuid not null references public.locations (id),
  series text not null,
  fy text not null,
  last int not null,
  primary key (location_id, series, fy)
);

-- Once issued, an invoice is never edited: nobody has permission to change or delete one.
-- Mistakes are corrected with a credit note.
create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  number text not null unique check (char_length(number) <= 16),
  kind text not null check (kind in ('invoice', 'credit_note')),
  location_id uuid not null references public.locations (id),
  issued_on date not null,
  due_on date not null,
  booking_id uuid references public.bookings (id),
  membership_id uuid references public.memberships (id),
  quote_id uuid references public.quotes (id) on delete set null,
  company_id uuid references public.companies (id),
  user_id uuid references public.profiles (id) on delete set null,
  credits_id uuid references public.invoices (id),
  replaced_by uuid references public.invoices (id) deferrable initially deferred,
  period_start date,
  period_end date,
  seller jsonb not null,
  buyer_name text not null check (char_length(buyer_name) between 1 and 160),
  buyer_gstin public.gstin,
  buyer_address text,
  buyer_email text check (buyer_email = lower(buyer_email)),
  lines jsonb not null check (jsonb_typeof(lines) = 'array' and jsonb_array_length(lines) > 0),
  gst_percent numeric(4, 2) not null,
  net_paise int not null check (net_paise >= 0),
  cgst_paise int not null check (cgst_paise >= 0),
  sgst_paise int not null check (sgst_paise >= 0),
  total_paise int not null check (total_paise > 0),
  reason text check (char_length(reason) <= 500),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check (total_paise = net_paise + cgst_paise + sgst_paise and cgst_paise = sgst_paise),
  check ((kind = 'credit_note') = (credits_id is not null))
);
create index invoices_issued_idx on public.invoices (issued_on desc, number desc);
create index invoices_company_idx on public.invoices (company_id);
create index invoices_user_idx on public.invoices (user_id);
create index invoices_email_idx on public.invoices (buyer_email);
create index invoices_credits_idx on public.invoices (credits_id);
create unique index one_invoice_per_booking on public.invoices (booking_id) where kind = 'invoice' and replaced_by is null;
create unique index one_invoice_per_period on public.invoices (membership_id, period_start) where kind = 'invoice' and replaced_by is null;
create unique index one_invoice_per_quote on public.invoices (quote_id) where kind = 'invoice' and replaced_by is null;

-- A payment belongs to a booking, an invoice, or both.
alter table public.payments
  alter column booking_id drop not null,
  add column invoice_id uuid references public.invoices (id),
  add constraint payment_for_something check (num_nonnulls(booking_id, invoice_id) >= 1),
  drop constraint payments_method_check,
  -- tds: tax the customer deducted and paid to the government on Worksmith's behalf.
  add constraint payments_method_check check (method in ('demo', 'razorpay', 'cash', 'upi', 'card', 'bank_transfer', 'tds'));
create index payments_invoice_idx on public.payments (invoice_id);

alter table public.bookings
  add column gst_percent numeric(4, 2) not null default 18,
  add column billing_name text check (char_length(billing_name) <= 160),
  add column billing_gstin public.gstin,
  add column billing_address text check (char_length(billing_address) <= 400),
  add column membership_id uuid references public.memberships (id),
  add column covered_hours int not null default 0 check (covered_hours >= 0);
create index bookings_membership_idx on public.bookings (membership_id) where membership_id is not null;

-- What is still owed on each invoice. Row rules of the tables below still apply to the reader.
create view public.invoice_list with (security_invoker = true) as
  select i.*, s.credited_paise, s.paid_paise, s.balance_paise,
    case when i.kind = 'credit_note' then 'credit_note'
         when i.replaced_by is not null then 'replaced'
         when s.balance_paise < 0 then 'refund_due'
         when s.balance_paise = 0 and s.credited_paise >= i.total_paise then 'credited'
         when s.balance_paise = 0 then 'paid'
         when i.due_on < (now() at time zone 'Asia/Kolkata')::date then 'overdue'
         else 'due' end as state
  from public.invoices i,
    lateral (select c.credited_paise, p.paid_paise,
               case when i.kind = 'invoice' then i.total_paise - c.credited_paise - p.paid_paise else 0 end as balance_paise
             from (select coalesce(sum(n.total_paise), 0)::int as credited_paise from public.invoices n where n.credits_id = i.id) c,
                  (select coalesce(sum(case y.kind when 'payment' then y.amount_paise else -y.amount_paise end), 0)::int as paid_paise
                     from public.payments y where y.invoice_id = i.id) p) s;

-- Helpers -----------------------------------------------------------------------

create function private.today() returns date
language sql stable set search_path = '' as $$ select (now() at time zone 'Asia/Kolkata')::date $$;

create function private.require_admin() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'not_allowed' using errcode = '42501'; end if;
end $$;

create function private.in_company(p_company uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.company_members where company_id = p_company and email = private.my_email())
$$;
create function private.owns_company(p_company uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.company_members where company_id = p_company and is_owner and email = private.my_email())
$$;

-- CGST and SGST must be equal, so GST is worked out as two equal halves.
create function private.half_gst_inside(p_total bigint, p_percent numeric) returns int
language sql immutable set search_path = '' as $$ select round(p_total * p_percent / (2 * (100 + p_percent)))::int $$;
create function private.half_gst_on(p_net bigint, p_percent numeric) returns int
language sql immutable set search_path = '' as $$ select round(p_net * p_percent / 200)::int $$;

create function private.balance(p_invoice uuid) returns int
language sql stable security definer set search_path = '' as $$
  select balance_paise from public.invoice_list where id = p_invoice
$$;

-- Gives the invoice the next number of its financial year, freezes the seller details and saves it.
-- The counter row stays locked until the transaction ends, so numbers have no gaps or repeats.
create function private.issue_invoice(i public.invoices) returns public.invoices
language plpgsql security definer set search_path = '' as $$
declare l public.locations; v_fy text; v_series text; n int; y int;
begin
  select * into strict l from public.locations where id = i.location_id;
  i.issued_on := private.today();
  y := extract(year from i.issued_on)::int - (extract(month from i.issued_on) < 4)::int;
  v_fy := lpad((y % 100)::text, 2, '0') || '-' || lpad(((y + 1) % 100)::text, 2, '0');
  v_series := l.invoice_prefix || case when i.kind = 'credit_note' then 'C' else '' end;
  insert into public.invoice_counters as c values (l.id, v_series, v_fy, 1)
    on conflict (location_id, series, fy) do update set last = c.last + 1 returning last into n;
  i.id := coalesce(i.id, gen_random_uuid());
  i.number := v_series || '/' || v_fy || '/' || lpad(n::text, greatest(5, length(n::text)), '0');
  i.due_on := coalesce(i.due_on, i.issued_on);
  i.seller := jsonb_build_object('name', coalesce(l.legal_name, l.name), 'brand', l.name, 'gstin', l.gstin, 'address', l.address,
                                 'state', l.state_name, 'state_code', l.state_code);
  i.created_by := (select auth.uid());
  i.created_at := now();
  insert into public.invoices select i.*;
  return i;
end $$;

create function private.issue_credit(o public.invoices, p_total int, p_reason text) returns public.invoices
language plpgsql security definer set search_path = '' as $$
declare c public.invoices := o; half int := private.half_gst_inside(p_total, o.gst_percent);
begin
  if p_total = o.total_paise then half := o.cgst_paise; end if; -- a full credit mirrors the invoice exactly
  c.id := null; c.kind := 'credit_note'; c.credits_id := o.id; c.replaced_by := null; c.due_on := null; c.reason := p_reason;
  c.total_paise := p_total; c.cgst_paise := half; c.sgst_paise := half; c.net_paise := p_total - 2 * half;
  c.lines := jsonb_build_array(jsonb_build_object('description', p_reason, 'sac', o.lines -> 0 ->> 'sac', 'quantity', 1, 'net_paise', c.net_paise));
  return private.issue_invoice(c);
end $$;

-- Bookings ----------------------------------------------------------------------

-- Fills in who the invoice is for, and splits GST into equal halves.
create function private.prepare_booking() returns trigger
language plpgsql security definer set search_path = '' as $$
declare p public.profiles; c public.companies;
begin
  select gst_percent into strict new.gst_percent from public.locations where id = new.location_id;
  new.gst_paise := 2 * private.half_gst_inside(new.amount_paise, new.gst_percent);
  if new.user_id is not null then
    select x.* into c from public.companies x join public.company_members m on m.company_id = x.id and m.is_owner
      join auth.users u on lower(u.email) = m.email where u.id = new.user_id;
    if found then
      new.billing_name := c.name; new.billing_gstin := c.gstin; new.billing_address := c.address;
    else
      select * into p from public.profiles where id = new.user_id;
      new.billing_name := p.billing_name; new.billing_gstin := p.gstin; new.billing_address := p.billing_address;
    end if;
  end if;
  return new;
end $$;
create trigger bookings_prepare before insert on public.bookings
  for each row execute function private.prepare_booking();

-- Paid booking: issue its invoice. Refund: issue a credit note. Runs with the payment, so neither can be missed.
create function private.invoice_booking_payment() returns trigger
language plpgsql security definer set search_path = '' as $$
declare b public.bookings; i public.invoices; t public.space_types; l public.locations; starts timestamp; ends timestamp;
begin
  if new.booking_id is null or new.invoice_id is not null or new.amount_paise = 0 then return null; end if;
  select * into strict b from public.bookings where id = new.booking_id;
  select * into i from public.invoices where booking_id = b.id and kind = 'invoice' and replaced_by is null;
  if new.kind = 'payment' and i.id is null then
    select * into strict t from public.space_types where slug = b.space_type;
    select * into strict l from public.locations where id = b.location_id;
    starts := lower(b.during) at time zone l.timezone; ends := upper(b.during) at time zone l.timezone;
    i.kind := 'invoice'; i.location_id := b.location_id; i.booking_id := b.id; i.user_id := b.user_id;
    i.buyer_name := coalesce(b.billing_name, b.customer_name); i.buyer_gstin := b.billing_gstin;
    i.buyer_address := b.billing_address; i.buyer_email := b.customer_email;
    i.gst_percent := b.gst_percent; i.total_paise := b.amount_paise;
    i.cgst_paise := b.gst_paise / 2; i.sgst_paise := i.cgst_paise; i.net_paise := b.amount_paise - 2 * i.cgst_paise;
    i.lines := jsonb_build_array(jsonb_build_object(
      'description', t.name || ', ' || to_char(starts, 'FMDD Mon YYYY')
        || case when t.unit = 'hour' then ', ' || to_char(starts, 'FMHH12:MI am') || ' to ' || to_char(ends, 'FMHH12:MI am')
                when starts::date <> ends::date then ' to ' || to_char(ends, 'FMDD Mon YYYY') else '' end
        || ' (booking ' || b.ref || ')',
      'sac', l.sac_code, 'quantity', b.quantity, 'net_paise', i.net_paise));
    i := private.issue_invoice(i);
  elsif new.kind = 'refund' and i.id is not null then
    perform private.issue_credit(i, new.amount_paise, 'Refund for booking ' || b.ref);
  end if;
  if i.id is not null then update public.payments set invoice_id = i.id where id = new.id; end if;
  return null;
end $$;
create trigger payments_invoice after insert on public.payments
  for each row execute function private.invoice_booking_payment();

create function private.clean(p text) returns text
language sql immutable set search_path = '' as $$ select nullif(trim(p), '') $$;

-- The customer (while paying) or staff (before payment) sets who the invoice is made out to.
create function public.set_booking_billing(p_booking uuid, p_name text, p_gstin text, p_address text) returns void
language plpgsql security definer set search_path = '' as $$
declare b public.bookings; me uuid := (select auth.uid());
begin
  select * into b from public.bookings where id = p_booking and status in ('held', 'confirmed') for update;
  if not found or not (b.user_id is not distinct from me and b.user_id is not null or private.is_staff()) then raise exception 'not_found'; end if;
  if exists (select 1 from public.invoices where booking_id = b.id) then raise exception 'already_invoiced'; end if;
  update public.bookings set billing_name = private.clean(p_name), billing_gstin = upper(private.clean(p_gstin)), billing_address = private.clean(p_address) where id = b.id;
  -- Remembered for next time, except for company owners, whose details live on the company.
  if b.user_id = me and not exists (select 1 from public.company_members where is_owner and email = private.my_email()) then
    update public.profiles set billing_name = private.clean(p_name), gstin = upper(private.clean(p_gstin)), billing_address = private.clean(p_address) where id = me;
  end if;
end $$;

-- Included room hours -----------------------------------------------------------

-- The billing month of a membership that contains a day.
create function private.billing_month(m public.memberships, p_day date) returns daterange
language sql stable set search_path = '' as $$
  select daterange(max(s) filter (where s <= p_day), min(s) filter (where s > p_day))
  from (select (m.start_date + make_interval(months => g))::date s from generate_series(0, m.months) g) x
$$;

create function private.hours_used(m public.memberships, p_month daterange) returns int
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(covered_hours), 0)::int from public.bookings
  where membership_id = m.id and status in ('confirmed', 'completed')
    and p_month @> (lower(during) at time zone 'Asia/Kolkata')::date
$$;

-- Hours of the caller's team (or of any membership, for staff) in the billing month around a day.
create function public.room_hours(p_on date default null)
returns table (membership_id uuid, company_id uuid, company text, included int, used int, month_start date, month_end date)
language sql stable security definer set search_path = '' as $$
  select m.id, c.id, c.name, m.room_hours, private.hours_used(m, w.r), lower(w.r), least(upper(w.r) - 1, m.end_date)
  from public.memberships m join public.companies c on c.id = m.company_id,
    lateral (select coalesce(p_on, private.today()) d) q, lateral (select private.billing_month(m, q.d) r) w
  where m.status = 'active' and m.room_hours > 0 and q.d between m.start_date and m.end_date
    and (private.in_company(c.id) or private.is_staff())
$$;

-- Pays for a room booking with included hours. All or nothing, to keep it easy to understand.
create function private.cover_booking(p_booking uuid, p_email text) returns void
language plpgsql security definer set search_path = '' as $$
declare b public.bookings; m public.memberships; d date; needed int; any_found boolean := false;
begin
  select * into strict b from public.bookings where id = p_booking for update;
  if not exists (select 1 from public.space_types where slug = b.space_type and unit = 'hour' and included_hours) then raise exception 'hours_not_allowed'; end if;
  needed := extract(epoch from upper(b.during) - lower(b.during))::int / 3600;
  d := (lower(b.during) at time zone 'Asia/Kolkata')::date;
  for m in select x.* from public.memberships x join public.company_members t on t.company_id = x.company_id
           where t.email = lower(trim(p_email)) and x.status = 'active' and x.room_hours > 0 and d between x.start_date and x.end_date
           order by x.end_date, x.ref for update of x
  loop
    any_found := true;
    if m.room_hours - private.hours_used(m, private.billing_month(m, d)) >= needed then
      update public.bookings set status = 'confirmed', hold_expires_at = null, amount_paise = 0, gst_paise = 0,
        membership_id = m.id, covered_hours = needed where id = b.id;
      return;
    end if;
  end loop;
  if any_found then raise exception 'not_enough_hours'; end if;
  raise exception 'no_membership';
end $$;

create function public.use_included_hours(p_booking uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.bookings where id = p_booking and user_id = (select auth.uid()) and status = 'held' and hold_expires_at > now() for update;
  if not found then raise exception 'hold_expired'; end if;
  perform private.cover_booking(p_booking, private.my_email());
end $$;

-- Walk-ins, now with billing details and included hours.
drop function public.staff_book(text, date, text, text, text, text, date, time, time, int, uuid, text);
create function public.staff_book(
  p_space_type text, p_start date, p_name text, p_method text,
  p_email text default null, p_phone text default null,
  p_end date default null, p_from time default null, p_to time default null,
  p_quantity int default 1, p_space uuid default null, p_notes text default null,
  p_billing_name text default null, p_gstin text default null, p_billing_address text default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare b public.bookings;
begin
  perform private.require_staff();
  if p_method not in ('cash', 'upi', 'card', 'bank_transfer', 'unpaid', 'membership') then raise exception 'method_invalid'; end if;
  b := private.make_booking(p_space_type, p_start, p_end, p_from, p_to, p_quantity, p_space, null,
                            p_name, p_email, p_phone, p_notes, 'front_desk', 'confirmed');
  update public.bookings set billing_name = private.clean(p_billing_name), billing_gstin = upper(private.clean(p_gstin)),
    billing_address = private.clean(p_billing_address) where id = b.id;
  if p_method = 'membership' then
    perform private.cover_booking(b.id, p_email);
  elsif p_method <> 'unpaid' then
    insert into public.payments (booking_id, method, amount_paise, recorded_by)
    values (b.id, p_method, b.amount_paise, (select auth.uid()));
  end if;
  return b.id;
end $$;

-- Companies ---------------------------------------------------------------------

create function public.save_company(p_company uuid, p_name text, p_gstin text, p_address text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not (private.owns_company(p_company) or private.is_admin()) then raise exception 'not_allowed' using errcode = '42501'; end if;
  update public.companies set name = trim(p_name), gstin = upper(private.clean(p_gstin)), address = private.clean(p_address) where id = p_company;
end $$;

create function public.add_team_member(p_company uuid, p_email text, p_name text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not (private.owns_company(p_company) or private.is_staff()) then raise exception 'not_allowed' using errcode = '42501'; end if;
  perform 1 from public.companies where id = p_company for update;
  if (select count(*) from public.company_members where company_id = p_company) >= 200 then raise exception 'team_full'; end if;
  insert into public.company_members (email, company_id, name) values (lower(trim(p_email)), p_company, private.clean(p_name));
exception when unique_violation then raise exception 'already_in_team';
end $$;

create function public.remove_team_member(p_company uuid, p_email text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not (private.owns_company(p_company) or private.is_staff()) then raise exception 'not_allowed' using errcode = '42501'; end if;
  delete from public.company_members where company_id = p_company and email = lower(trim(p_email)) and not is_owner;
  if not found then raise exception 'not_found'; end if;
end $$;

-- Membership life cycle ---------------------------------------------------------

create function private.log_membership(p_membership uuid, p_event text, p_detail jsonb default '{}') returns void
language sql security definer set search_path = '' as $$
  insert into public.membership_events (membership_id, actor, event, detail) values (p_membership, (select auth.uid()), p_event, p_detail)
$$;

-- Admin prepares a contract, from an accepted monthly quote or from scratch. The customer then accepts it.
create function public.create_membership(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(trim(p ->> 'email')); v_company uuid; v_owner boolean; l public.locations; m public.memberships;
  v_quote uuid := (p ->> 'quote')::uuid; v_spaces uuid[];
begin
  perform private.require_admin();
  if v_quote is not null and not exists (select 1 from public.quotes where id = v_quote and status = 'accepted' and period = 'month')
  then raise exception 'quote_not_ready'; end if;
  if (p ->> 'start')::date < private.today() - 366 then raise exception 'date_invalid'; end if;
  select * into strict l from public.locations where active order by slug limit 1;

  select company_id, is_owner into v_company, v_owner from public.company_members where email = v_email;
  if v_company is null then
    insert into public.companies (name, gstin, address, phone)
    values (trim(p ->> 'company'), upper(private.clean(p ->> 'gstin')), private.clean(p ->> 'address'), private.clean(p ->> 'phone')) returning id into v_company;
    insert into public.company_members (email, company_id, name, is_owner) values (v_email, v_company, private.clean(p ->> 'contact'), true);
  elsif not v_owner then raise exception 'already_in_team';
  else
    update public.companies set name = trim(p ->> 'company'), gstin = upper(private.clean(p ->> 'gstin')), address = private.clean(p ->> 'address'),
      phone = coalesce(private.clean(p ->> 'phone'), phone) where id = v_company;
  end if;

  begin
    insert into public.memberships (location_id, company_id, quote_id, description, quantity, price_paise, start_date, months, room_hours, deposit_paise, terms, created_by)
    values (l.id, v_company, v_quote, trim(p ->> 'description'), (p ->> 'quantity')::int, (p ->> 'price_paise')::int, (p ->> 'start')::date, (p ->> 'months')::int,
            coalesce((p ->> 'room_hours')::int, 0), coalesce((p ->> 'deposit_paise')::int, 0), l.contract_terms, (select auth.uid()))
    returning * into m;
  exception when unique_violation then raise exception 'quote_used';
  end;

  select array_agg(distinct x::uuid) into v_spaces from jsonb_array_elements_text(coalesce(p -> 'spaces', '[]')) x;
  if v_spaces is not null then
    if (select count(*) from public.spaces s join public.space_types t on t.slug = s.space_type
        where s.id = any (v_spaces) and s.active and s.location_id = l.id and t.checkout = 'quote') <> cardinality(v_spaces)
    then raise exception 'space_invalid'; end if;
    begin
      insert into public.membership_spaces (membership_id, space_id, during) select m.id, x, daterange(m.start_date, m.end_date, '[]') from unnest(v_spaces) x;
    exception when exclusion_violation then raise exception 'space_taken';
    end;
  end if;
  perform private.log_membership(m.id, 'created');
  return m.id;
end $$;

-- Issues every monthly invoice that is due and not issued yet. Safe to run any number of times.
create function private.bill_membership(p_membership uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare m public.memberships; c public.companies; l public.locations; i public.invoices; s date; e date; n int := 0; net bigint; half int;
begin
  select * into m from public.memberships where id = p_membership and status = 'active' for update;
  if not found then return 0; end if;
  select * into strict c from public.companies where id = m.company_id;
  select * into strict l from public.locations where id = m.location_id;
  for g in 0 .. m.months - 1 loop
    s := (m.start_date + make_interval(months => g))::date;
    e := (m.start_date + make_interval(months => g + 1))::date - 1;
    -- The first month is billed as soon as the contract is accepted, the others when they begin.
    exit when s > m.end_date or (g > 0 and s > private.today());
    continue when exists (select 1 from public.invoices where membership_id = m.id and period_start = s and kind = 'invoice');
    net := m.quantity::bigint * case when s >= m.new_price_from then m.new_price_paise else m.price_paise end;
    continue when net = 0;
    half := private.half_gst_on(net, l.gst_percent);
    if net + 2 * half > 2000000000 then raise exception 'amount_too_large'; end if;
    i := null;
    i.kind := 'invoice'; i.location_id := m.location_id; i.membership_id := m.id; i.company_id := c.id; i.period_start := s; i.period_end := e;
    i.due_on := private.today() + l.due_days;
    i.buyer_name := c.name; i.buyer_gstin := c.gstin; i.buyer_address := c.address;
    i.buyer_email := (select email from public.company_members where company_id = c.id and is_owner);
    i.gst_percent := l.gst_percent; i.net_paise := net; i.cgst_paise := half; i.sgst_paise := half; i.total_paise := net + 2 * half;
    i.lines := jsonb_build_array(jsonb_build_object(
      'description', m.description || ', ' || to_char(s, 'FMDD Mon YYYY') || ' to ' || to_char(e, 'FMDD Mon YYYY') || ' (membership ' || m.ref || ')',
      'sac', l.sac_code, 'quantity', m.quantity, 'net_paise', net));
    perform private.issue_invoice(i);
    n := n + 1;
  end loop;
  return n;
end $$;

create function private.run_billing() returns int
language plpgsql security definer set search_path = '' as $$
declare r record; n int := 0;
begin
  for r in select id, ref from public.memberships where status = 'active' order by ref loop
    -- One membership with a problem must not stop everyone else's invoices.
    begin n := n + private.bill_membership(r.id);
    exception when others then raise warning 'Billing % failed: %', r.ref, sqlerrm;
    end;
  end loop;
  return n;
end $$;

create function public.run_billing() returns int
language plpgsql security definer set search_path = '' as $$
begin perform private.require_admin(); return private.run_billing(); end $$;

-- The company owner accepts online, or Admin records a contract signed on paper.
create function public.accept_contract(p_membership uuid, p_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.memberships; owner boolean;
begin
  select * into m from public.memberships where id = p_membership for update;
  owner := found and private.owns_company(m.company_id);
  if not (owner or private.is_admin()) then raise exception 'not_allowed' using errcode = '42501'; end if;
  if m.status is distinct from 'sent' then raise exception 'contract_closed'; end if;
  if m.end_date < private.today() then raise exception 'membership_ended'; end if;
  update public.memberships set status = 'active', accepted_at = now(), accepted_name = trim(p_name), accepted_by = (select auth.uid()) where id = m.id;
  perform private.log_membership(m.id, case when owner then 'accepted' else 'signed_on_paper' end, jsonb_build_object('name', trim(p_name)));
  perform private.bill_membership(m.id);
end $$;

create function public.renew_membership(p_membership uuid, p_months int, p_price_paise int) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.memberships; v_from date;
begin
  perform private.require_admin();
  select * into m from public.memberships where id = p_membership and status = 'active' for update;
  if not found then raise exception 'not_found'; end if;
  if m.ended_on is not null or m.end_date < private.today() - 30 then raise exception 'membership_ended'; end if;
  if m.new_price_from > private.today() then raise exception 'already_renewed'; end if;
  if p_months is null or p_months not between 1 and 60 then raise exception 'date_invalid'; end if;
  v_from := m.end_date + 1;
  begin
    update public.memberships set months = m.months + p_months, price_paise = coalesce(m.new_price_paise, m.price_paise),
      new_price_paise = p_price_paise, new_price_from = v_from, follow_up = null where id = m.id returning * into m;
    update public.membership_spaces set during = daterange(m.start_date, m.end_date, '[]') where membership_id = m.id and active;
  exception when exclusion_violation then raise exception 'space_taken';
  end;
  perform private.log_membership(m.id, 'renewed', jsonb_build_object('months', p_months, 'price_paise', p_price_paise, 'from', v_from, 'to', m.end_date));
  perform private.bill_membership(m.id);
end $$;

-- Ends a running membership on a day, or withdraws a contract nobody accepted yet.
create function public.end_membership(p_membership uuid, p_on date, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.memberships;
begin
  perform private.require_admin();
  select * into m from public.memberships where id = p_membership and status <> 'cancelled' for update;
  if not found then raise exception 'not_found'; end if;
  if m.status = 'sent' then
    update public.memberships set status = 'cancelled' where id = m.id;
    update public.membership_spaces set active = false where membership_id = m.id;
    perform private.log_membership(m.id, 'withdrawn', jsonb_build_object('reason', private.clean(p_reason)));
    return;
  end if;
  if p_on is null or p_on < greatest(private.today(), m.start_date) or p_on > m.end_date then raise exception 'end_date_invalid'; end if;
  update public.memberships set ended_on = p_on where id = m.id;
  update public.membership_spaces set during = daterange(m.start_date, p_on, '[]') where membership_id = m.id and active;
  perform private.log_membership(m.id, 'ended', jsonb_build_object('on', p_on, 'reason', private.clean(p_reason)));
end $$;

create function public.set_follow_up(p_membership uuid, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_staff();
  update public.memberships set follow_up = private.clean(p_note) where id = p_membership;
  if not found then raise exception 'not_found'; end if;
end $$;

-- Invoices by hand, payments and corrections ------------------------------------

-- For anything that is not a booking or a monthly fee, such as a weekly plan or an extra service.
create function public.create_invoice(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare i public.invoices; l public.locations; x jsonb; net numeric := 0; line numeric; half int; v_quote uuid := (p ->> 'quote')::uuid;
begin
  perform private.require_staff();
  if v_quote is not null and not exists (select 1 from public.quotes where id = v_quote and status = 'accepted' and period <> 'month')
  then raise exception 'quote_not_ready'; end if;
  select * into strict l from public.locations where active order by slug limit 1;
  i.lines := '[]';
  for x in select * from jsonb_array_elements(p -> 'lines') loop
    if private.clean(x ->> 'description') is null or (x ->> 'quantity')::int not between 1 and 1000 or (x ->> 'unit_paise')::bigint not between 1 and 1000000000
    then raise exception 'line_invalid'; end if;
    line := (x ->> 'quantity')::numeric * (x ->> 'unit_paise')::numeric; net := net + line;
    i.lines := i.lines || jsonb_build_object('description', left(trim(x ->> 'description'), 500), 'sac', l.sac_code, 'quantity', (x ->> 'quantity')::int, 'net_paise', line);
  end loop;
  if net = 0 then raise exception 'line_invalid'; end if;
  if net > 1500000000 then raise exception 'amount_too_large'; end if;
  half := private.half_gst_on(net::bigint, l.gst_percent);
  i.kind := 'invoice'; i.location_id := l.id; i.quote_id := v_quote;
  i.due_on := coalesce((p ->> 'due')::date, private.today() + l.due_days);
  if i.due_on < private.today() then raise exception 'date_invalid'; end if;
  i.buyer_name := trim(p ->> 'name'); i.buyer_gstin := upper(private.clean(p ->> 'gstin')); i.buyer_address := private.clean(p ->> 'address');
  i.buyer_email := lower(private.clean(p ->> 'email'));
  i.company_id := (select company_id from public.company_members where email = i.buyer_email and is_owner);
  i.gst_percent := l.gst_percent; i.net_paise := net; i.cgst_paise := half; i.sgst_paise := half; i.total_paise := net + 2 * half;
  i := private.issue_invoice(i);
  return i.id;
exception when unique_violation then raise exception 'quote_used';
end $$;

create function private.lock_invoice(p_invoice uuid) returns public.invoices
language plpgsql security definer set search_path = '' as $$
declare i public.invoices;
begin
  select * into i from public.invoices where id = p_invoice and kind = 'invoice' and replaced_by is null for update;
  if not found then raise exception 'not_found'; end if;
  return i;
end $$;

create function public.record_invoice_payment(p_invoice uuid, p_method text, p_amount_paise int, p_reference text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare i public.invoices;
begin
  perform private.require_staff();
  if p_method not in ('cash', 'upi', 'card', 'bank_transfer', 'tds') then raise exception 'method_invalid'; end if;
  i := private.lock_invoice(p_invoice);
  if coalesce(p_amount_paise, 0) <= 0 or p_amount_paise > private.balance(i.id) then raise exception 'amount_too_high'; end if;
  insert into public.payments (invoice_id, method, amount_paise, reference, recorded_by)
  values (i.id, p_method, p_amount_paise, private.clean(p_reference), (select auth.uid()));
end $$;

-- Website server only: an online payment it has checked. Safe to call twice for the same payment.
create function public.confirm_invoice_payment(p_invoice uuid, p_method text, p_reference text, p_amount_paise int) returns void
language plpgsql security definer set search_path = '' as $$
declare i public.invoices;
begin
  if p_method not in ('demo', 'razorpay') then raise exception 'method_invalid'; end if;
  i := private.lock_invoice(p_invoice);
  if exists (select 1 from public.payments where invoice_id = i.id and method = p_method and reference = p_reference) then return; end if;
  if p_amount_paise <= 0 or p_amount_paise <> private.balance(i.id) then raise exception 'amount_mismatch'; end if;
  insert into public.payments (invoice_id, method, reference, amount_paise) values (i.id, p_method, p_reference, p_amount_paise);
end $$;

-- Reduces an invoice. With a refund method, any overpaid money is recorded as returned.
create function public.credit_invoice(p_invoice uuid, p_amount_paise int, p_reason text, p_refund_method text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare i public.invoices; c public.invoices; credited int; over int;
begin
  perform private.require_admin();
  i := private.lock_invoice(p_invoice);
  if i.booking_id is not null then raise exception 'use_cancellation'; end if;
  if private.clean(p_reason) is null then raise exception 'reason_required'; end if;
  if p_refund_method is not null and p_refund_method not in ('cash', 'upi', 'card', 'bank_transfer') then raise exception 'method_invalid'; end if;
  select coalesce(sum(total_paise), 0) into credited from public.invoices where credits_id = i.id;
  if coalesce(p_amount_paise, 0) <= 0 or p_amount_paise > i.total_paise - credited then raise exception 'credit_too_large'; end if;
  c := private.issue_credit(i, p_amount_paise, trim(p_reason));
  over := -private.balance(i.id);
  if p_refund_method is not null and over > 0 then
    insert into public.payments (invoice_id, kind, method, amount_paise, recorded_by) values (i.id, 'refund', p_refund_method, over, (select auth.uid()));
  end if;
  return c.id;
end $$;

create function public.refund_invoice(p_invoice uuid, p_method text, p_reference text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare i public.invoices; over int;
begin
  perform private.require_admin();
  if p_method not in ('cash', 'upi', 'card', 'bank_transfer') then raise exception 'method_invalid'; end if;
  i := private.lock_invoice(p_invoice); over := -private.balance(i.id);
  if over <= 0 then raise exception 'nothing_to_refund'; end if;
  insert into public.payments (invoice_id, kind, method, amount_paise, reference, recorded_by)
  values (i.id, 'refund', p_method, over, private.clean(p_reference), (select auth.uid()));
end $$;

-- Wrong name or GSTIN: credits the invoice in full, issues a corrected one and moves the payments to it.
create function public.reissue_invoice(p_invoice uuid, p_name text, p_gstin text, p_address text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare o public.invoices; n public.invoices;
begin
  perform private.require_admin();
  o := private.lock_invoice(p_invoice);
  if exists (select 1 from public.invoices where credits_id = o.id) then raise exception 'already_credited'; end if;
  perform private.issue_credit(o, o.total_paise, 'Corrected billing details');
  n := o; n.id := gen_random_uuid(); n.reason := 'Replaces ' || o.number; n.due_on := greatest(o.due_on, private.today());
  n.buyer_name := trim(p_name); n.buyer_gstin := upper(private.clean(p_gstin)); n.buyer_address := private.clean(p_address);
  update public.invoices set replaced_by = n.id where id = o.id;
  n := private.issue_invoice(n);
  update public.payments set invoice_id = n.id where invoice_id = o.id;
  return n.id;
end $$;

-- Staff home page: adds overdue invoices, memberships ending soon, and monthly desks and cabins.
create or replace function public.staff_summary() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  today date := private.today();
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
    'overdue_invoices', (select count(*) from public.invoice_list where state = 'overdue'),
    'memberships_ending', (select count(*) from public.memberships where status = 'active' and end_date between today and today + 45),
    'occupancy', (select coalesce(jsonb_agg(o order by o.sort), '[]') from (
      select t.name, t.sort, count(s.id) as total, count(s.id) filter (where exists (
          select 1 from public.booking_items i join public.bookings b on b.id = i.booking_id
          where i.space_id = s.id and i.active and i.during && day and b.status in ('confirmed', 'completed'))
        or exists (select 1 from public.membership_spaces a join public.memberships m on m.id = a.membership_id
          where a.space_id = s.id and a.active and a.during @> today and m.status = 'active')) as booked
      from public.space_types t join public.spaces s on s.space_type = t.slug and s.active
      group by t.slug) o),
    'month_revenue_paise', case when private.is_admin() then
      (select coalesce(sum(case kind when 'payment' then amount_paise else -amount_paise end), 0) from public.payments where created_at >= month_start and method <> 'tds') end,
    'leads_by_status', case when private.is_admin() then
      (select coalesce(jsonb_object_agg(status, n), '{}') from (select status, count(*) n from public.leads group by status) x) end
  );
end $$;

-- Permissions -------------------------------------------------------------------

alter table public.companies enable row level security;
alter table public.company_members enable row level security;
alter table public.memberships enable row level security;
alter table public.membership_spaces enable row level security;
alter table public.membership_events enable row level security;
alter table public.invoices enable row level security;
alter table public.invoice_counters enable row level security;

revoke all on public.companies, public.company_members, public.memberships, public.membership_spaces, public.membership_events,
  public.invoices, public.invoice_counters, public.invoice_list from public, anon, authenticated, service_role;
revoke all on sequence public.membership_ref_seq from public, anon, authenticated;
grant select on public.companies, public.company_members, public.memberships, public.membership_spaces, public.membership_events,
  public.invoices, public.invoice_list to authenticated, service_role;
grant update (billing_name, gstin, billing_address) on public.profiles to authenticated;
grant update (legal_name, gstin, state_name, state_code, sac_code, invoice_prefix, due_days, contract_terms) on public.locations to authenticated;
grant update (included_hours) on public.space_types to authenticated;

create policy "team or staff companies" on public.companies for select to authenticated
  using ((select private.is_staff()) or private.in_company(id));
create policy "team or staff members" on public.company_members for select to authenticated
  using ((select private.is_staff()) or private.in_company(company_id));
-- Prices and contracts are for the owner, not the whole team.
create policy "owner or staff memberships" on public.memberships for select to authenticated
  using ((select private.is_staff()) or (status <> 'cancelled' and private.owns_company(company_id)));
create policy "owner or staff membership spaces" on public.membership_spaces for select to authenticated
  using ((select private.is_staff()) or exists (select 1 from public.memberships m where m.id = membership_id));
create policy "staff membership events" on public.membership_events for select to authenticated using ((select private.is_staff()));
create policy "own or staff invoices" on public.invoices for select to authenticated
  using ((select private.is_staff()) or user_id = (select auth.uid()) or buyer_email = (select private.my_email())
         or (company_id is not null and private.owns_company(company_id)));
create policy "own invoice payments" on public.payments for select to authenticated
  using (invoice_id is not null and exists (select 1 from public.invoices i where i.id = invoice_id));

revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_staff(), private.is_admin(), private.is_my_lead(uuid), private.my_email(),
  private.in_company(uuid), private.owns_company(uuid) to authenticated;

revoke all on function
  public.set_booking_billing(uuid, text, text, text), public.room_hours(date), public.use_included_hours(uuid),
  public.staff_book(text, date, text, text, text, text, date, time, time, int, uuid, text, text, text, text),
  public.save_company(uuid, text, text, text), public.add_team_member(uuid, text, text), public.remove_team_member(uuid, text),
  public.create_membership(jsonb), public.run_billing(), public.accept_contract(uuid, text), public.renew_membership(uuid, int, int),
  public.end_membership(uuid, date, text), public.set_follow_up(uuid, text), public.create_invoice(jsonb),
  public.record_invoice_payment(uuid, text, int, text), public.confirm_invoice_payment(uuid, text, text, int),
  public.credit_invoice(uuid, int, text, text), public.refund_invoice(uuid, text, text), public.reissue_invoice(uuid, text, text, text)
from public, anon, authenticated;
grant execute on function public.confirm_invoice_payment(uuid, text, text, int) to service_role;
grant execute on function
  public.set_booking_billing(uuid, text, text, text), public.room_hours(date), public.use_included_hours(uuid),
  public.staff_book(text, date, text, text, text, text, date, time, time, int, uuid, text, text, text, text),
  public.save_company(uuid, text, text, text), public.add_team_member(uuid, text, text), public.remove_team_member(uuid, text),
  public.create_membership(jsonb), public.run_billing(), public.accept_contract(uuid, text), public.renew_membership(uuid, int, int),
  public.end_membership(uuid, date, text), public.set_follow_up(uuid, text), public.create_invoice(jsonb),
  public.record_invoice_payment(uuid, text, int, text),
  public.credit_invoice(uuid, int, text, text), public.refund_invoice(uuid, text, text), public.reissue_invoice(uuid, text, text, text)
to authenticated;

-- Monthly invoices are issued every night at 00:05 India time. Skipped where the scheduler is missing, as in tests.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('worksmith-billing', '35 18 * * *', 'select private.run_billing()');
  end if;
end $$;
