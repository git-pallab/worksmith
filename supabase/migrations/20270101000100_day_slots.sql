-- The hours of one day for hourly rooms, so people can pick a time from a grid.
-- Two more answers on the quote and tour forms.

create function public.day_slots(p_space_type text, p_day date)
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
        where x.at <= now() or exists (
          select 1 from public.booking_items i join public.bookings b on b.id = i.booking_id
          where i.space_id = s.id and i.active and i.during && tstzrange(x.at, x.at + interval '1 hour', '[)')
            and not (b.status = 'held' and b.hold_expires_at <= now()))), '{}')
    from public.spaces s
    where s.active and s.location_id = l.id and s.space_type = coalesce(t.pool, t.slug)
    order by length(s.name), s.name;
end $$;
revoke all on function public.day_slots(text, date) from public, anon, authenticated;
grant execute on function public.day_slots(text, date) to anon, authenticated, service_role;

alter table public.leads
  add column term text check (char_length(term) <= 40),
  add column whatsapp_ok boolean not null default false;

-- Same as before, plus the two new answers.
create or replace function public.submit_lead(p jsonb) returns uuid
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
                            team_size, start_date, term, whatsapp_ok, subject, message, source_page, ip_hash)
  values (v_location, v_kind, trim(p ->> 'name'), v_email, p ->> 'phone', p ->> 'company',
          p ->> 'space_type', (p ->> 'team_size')::int, (p ->> 'start_date')::date,
          p ->> 'term', coalesce((p ->> 'whatsapp_ok')::boolean, false),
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
