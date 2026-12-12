-- Мүмкіндік: переход на Павлодарскую область и широкую аудиторию (от 10 лет до взрослых).
-- Ничего не удаляем: старые заявки остаются, расширяем ограничения и добавляем функции.

-- 1. Заявки: не только школьники
alter table public.bookings alter column grade drop not null;
alter table public.bookings drop constraint if exists bookings_grade_check;
alter table public.bookings drop constraint if exists bookings_age_band_check;
alter table public.bookings add constraint bookings_age_band_check
  check (age_band in ('u12','12-13','14-15','16-17','18-21','22-29','30+'));
alter table public.bookings drop constraint if exists bookings_parent_ok_check;
alter table public.bookings add column if not exists role text
  check (role is null or role in ('school','college','graduate','adult','parent'));

-- 2. Слоты: туры и экскурсии бывают с 10 лет, работа с 18+
alter table public.slots drop constraint if exists slots_min_age_check;
alter table public.slots add constraint slots_min_age_check check (min_age between 10 and 30);

-- 3. События воронки: новые шаги
alter table public.events drop constraint if exists events_kind_check;
alter table public.events add constraint events_kind_check check (kind in (
  'start','matched','path_opened','booked','status_viewed','compare_opened',
  'profile_done','opp_opened','contact_opened','template_copied','map_opened','panorama_opened','money_opened'));

-- 4. Новая заявка: возрастная группа + роль; согласие родителя обязательно только до 18 лет
create or replace function public.create_request(
  p_slot uuid, p_name text, p_age_band text, p_role text,
  p_parent_ok boolean, p_note text, p_session text
) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  s public.slots;
  taken int;
  active int;
  min_age_of_band int;
  c text;
begin
  select * into s from public.slots where id = p_slot;
  if not found then raise exception 'slot_not_found'; end if;
  if s.starts_at < now() then raise exception 'slot_in_past'; end if;

  min_age_of_band := case p_age_band
    when 'u12' then 10 when '12-13' then 12 when '14-15' then 14 when '16-17' then 16
    when '18-21' then 18 when '22-29' then 22 when '30+' then 30 else null end;
  if min_age_of_band is null then raise exception 'bad_age_band'; end if;
  if min_age_of_band < s.min_age then raise exception 'too_young'; end if;
  if min_age_of_band < 18 and coalesce(p_parent_ok, false) = false then
    raise exception 'parent_consent_required';
  end if;
  if p_role is not null and p_role not in ('school','college','graduate','adult','parent') then
    raise exception 'bad_role';
  end if;
  if char_length(trim(coalesce(p_name, ''))) = 0 then raise exception 'name_required'; end if;

  select count(*) into taken from public.bookings
    where slot_id = p_slot and status in ('new','confirmed','attended');
  if taken >= s.capacity then raise exception 'slot_full'; end if;

  select count(*) into active from public.bookings
    where session = p_session and status in ('new','confirmed');
  if active >= 3 then raise exception 'too_many_active'; end if;

  if exists (select 1 from public.bookings where session = p_session and slot_id = p_slot and status in ('new','confirmed')) then
    raise exception 'already_booked';
  end if;

  c := public._new_code();
  insert into public.bookings (code, slot_id, org_id, probe_id, first_name, grade, age_band, role, parent_ok, note, session)
  values (c, s.id, s.org_id, s.probe_id, left(trim(p_name), 30), null, p_age_band, p_role,
          coalesce(p_parent_ok, false), nullif(left(trim(coalesce(p_note, '')), 200), ''), left(p_session, 64));
  insert into public.events (session, kind, probe_id) values (left(p_session, 64), 'booked', s.probe_id);
  return json_build_object('code', c, 'status', 'new');
end $$;

-- 5. Кабинет организации: роль вместо класса
create or replace function public.org_bookings(p_org text, p_code text) returns json
language plpgsql stable security definer set search_path = public, extensions as $$
begin
  if not public._check_org(p_org, p_code) then raise exception 'unauthorized'; end if;
  return coalesce((
    select json_agg(row_to_json(x) order by x.starts_at, x.created_at)
    from (
      select b.code, b.first_name, b.role, b.age_band, b.note, b.status, b.org_message,
             b.probe_id, b.created_at, s.starts_at, s.place_ru, s.place_kk, s.id as slot_id
      from public.bookings b join public.slots s on s.id = b.slot_id
      where b.org_id = p_org and b.status <> 'cancelled'
    ) x
  ), '[]'::json);
end $$;

-- 6. Отзывы: только от тех, кого организация отметила «пришёл». Без имён: только возрастная группа.
create or replace function public.get_reviews(p_probe text) returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(row_to_json(x) order by x.created_at desc), '[]'::json)
  from (
    select f.rating, f.again, f.comment, b.age_band, f.created_at
    from public.feedback f join public.bookings b on b.code = f.booking_code
    where b.probe_id = left(p_probe, 64) and b.status = 'attended'
      and b.session not like 'smoke-%'
    limit 50
  ) x;
$$;

-- Отзыв можно оставить только после встречи
create or replace function public.submit_feedback(p_code text, p_rating int, p_again boolean, p_comment text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.bookings where code = upper(trim(p_code)) and status = 'attended') then
    raise exception 'not_attended';
  end if;
  insert into public.feedback (booking_code, rating, again, comment)
  values (upper(trim(p_code)), p_rating, coalesce(p_again, false), nullif(left(trim(coalesce(p_comment, '')), 300), ''))
  on conflict (booking_code) do update set rating = excluded.rating, again = excluded.again, comment = excluded.comment;
  return true;
end $$;

-- 7. Метрика Мүмкіндік: с момента перезапуска на Павлодар (13.12.2026 00:00 UTC+5)
create or replace function public.get_metrics() returns json
language sql stable security definer set search_path = public as $$
  with b as (select * from public.bookings
             where session not like 'smoke-%' and session not like 'team-%'
               and created_at >= timestamptz '2026-12-12 19:00:00+00'),
       e as (select * from public.events
             where session not like 'smoke-%' and session not like 'team-%'
               and created_at >= timestamptz '2026-12-12 19:00:00+00')
  select json_build_object(
    'sessions_started', (select count(distinct session) from e where kind = 'start'),
    'sessions_matched', (select count(distinct session) from e where kind in ('matched','profile_done')),
    'sessions_contacted', (select count(distinct session) from e where kind in ('contact_opened','template_copied')),
    'sessions_booked',  (select count(distinct session) from b),
    'sessions_acted',   (select count(distinct s) from (
        select session s from b union select session from e where kind in ('contact_opened','template_copied')) t),
    'bookings_total',   (select count(*) from b),
    'bookings_confirmed', (select count(*) from b where status in ('confirmed','attended')),
    'bookings_attended',  (select count(*) from b where status = 'attended'),
    'feedback_again',     (select count(*) from public.feedback f join b on b.code = f.booking_code where f.again),
    'feedback_total',     (select count(*) from public.feedback f join b on b.code = f.booking_code),
    'avg_rating',         (select round(avg(f.rating)::numeric, 2) from public.feedback f join b on b.code = f.booking_code),
    'by_probe', coalesce((select json_object_agg(probe_id, n) from (
        select probe_id, count(*) n from b group by probe_id) t), '{}'::json),
    'since', '2026-12-13T00:00:00+05:00'
  );
$$;

revoke execute on function public.create_request(uuid, text, text, text, boolean, text, text) from public;
revoke execute on function public.get_reviews(text) from public;
grant execute on function
  public.create_request(uuid, text, text, text, boolean, text, text),
  public.get_reviews(text),
  public.org_bookings(text, text),
  public.submit_feedback(text, int, boolean, text),
  public.get_metrics()
to anon, authenticated;
