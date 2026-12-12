-- Сынақ: схема базы. Принцип: аноним (школьник) не читает таблицы напрямую,
-- всё идёт через функции security definer с проверками. Персональных данных минимум:
-- имя (без фамилии), класс, возрастная группа. Ни телефонов, ни школ, ни геолокации.

create extension if not exists pgcrypto with schema extensions;

-- Организации (дублируют справочник из приложения, нужны для кабинета)
create table public.orgs (
  id text primary key,
  name_ru text not null,
  name_kk text not null,
  partner_confirmed boolean not null default false, -- организация подтвердила участие в пилоте
  created_at timestamptz not null default now()
);

-- Секреты кабинета организации хранятся отдельно, только хеш
create table public.org_secrets (
  org_id text primary key references public.orgs(id) on delete cascade,
  code_hash text not null
);

-- Слоты проб: дата, место, число мест, минимальный возраст
create table public.slots (
  id uuid primary key default gen_random_uuid(),
  org_id text not null references public.orgs(id) on delete cascade,
  probe_id text not null,
  starts_at timestamptz not null,
  duration_min int not null default 90 check (duration_min between 30 and 480),
  capacity int not null default 5 check (capacity between 1 and 30),
  min_age int not null default 14 check (min_age between 12 and 18),
  place_ru text not null,
  place_kk text not null,
  is_demo boolean not null default true,
  created_at timestamptz not null default now()
);
create index slots_probe_idx on public.slots (probe_id, starts_at);

-- Заявки школьников
create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  slot_id uuid not null references public.slots(id) on delete cascade,
  org_id text not null references public.orgs(id) on delete cascade,
  probe_id text not null,
  first_name text not null check (char_length(first_name) between 1 and 30),
  grade smallint not null check (grade between 7 and 12),
  age_band text not null check (age_band in ('12-13','14-15','16-17')),
  parent_ok boolean not null check (parent_ok),
  note text check (note is null or char_length(note) <= 200),
  status text not null default 'new' check (status in ('new','confirmed','declined','attended','no_show','cancelled')),
  org_message text check (org_message is null or char_length(org_message) <= 300),
  session text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index bookings_org_idx on public.bookings (org_id, created_at desc);

-- Обезличенные события для метрики (случайный id устройства, без связи с человеком)
create table public.events (
  id bigserial primary key,
  session text not null,
  kind text not null check (kind in ('start','matched','path_opened','booked','status_viewed','compare_opened')),
  probe_id text,
  created_at timestamptz not null default now()
);

-- Отзыв после пробы
create table public.feedback (
  id bigserial primary key,
  booking_code text not null references public.bookings(code) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  again boolean not null,
  comment text check (comment is null or char_length(comment) <= 300),
  created_at timestamptz not null default now(),
  unique (booking_code)
);

-- Канал жалоб (безопасность подростка)
create table public.complaints (
  id bigserial primary key,
  booking_code text,
  body text not null check (char_length(body) between 3 and 1000),
  created_at timestamptz not null default now()
);

alter table public.orgs enable row level security;
alter table public.org_secrets enable row level security;
alter table public.slots enable row level security;
alter table public.bookings enable row level security;
alter table public.events enable row level security;
alter table public.feedback enable row level security;
alter table public.complaints enable row level security;

-- Публично читаются только организации и будущие слоты
create policy orgs_read on public.orgs for select to anon, authenticated using (true);
create policy slots_read on public.slots for select to anon, authenticated using (starts_at > now() - interval '1 day');

-- ===== Функции =====

create or replace function public._new_code() returns text
language plpgsql as $$
declare
  alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  c text;
begin
  loop
    c := 'SH-';
    for i in 1..5 loop
      c := c || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.bookings where code = c);
  end loop;
  return c;
end $$;

create or replace function public._check_org(p_org text, p_code text) returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select exists (
    select 1 from public.org_secrets s
    where s.org_id = p_org and s.code_hash = extensions.crypt(upper(trim(p_code)), s.code_hash)
  );
$$;

-- Записаться на пробу
create or replace function public.create_booking(
  p_slot uuid, p_name text, p_grade int, p_age_band text,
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
  if coalesce(p_parent_ok, false) = false then
    raise exception 'parent_consent_required';
  end if;
  select * into s from public.slots where id = p_slot;
  if not found then raise exception 'slot_not_found'; end if;
  if s.starts_at < now() then raise exception 'slot_in_past'; end if;

  min_age_of_band := case p_age_band when '12-13' then 12 when '14-15' then 14 when '16-17' then 16 else null end;
  if min_age_of_band is null then raise exception 'bad_age_band'; end if;
  if min_age_of_band < s.min_age then raise exception 'too_young'; end if;

  select count(*) into taken from public.bookings
    where slot_id = p_slot and status in ('new','confirmed','attended');
  if taken >= s.capacity then raise exception 'slot_full'; end if;

  -- не больше 3 активных заявок с одного устройства: защита от спама
  select count(*) into active from public.bookings
    where session = p_session and status in ('new','confirmed');
  if active >= 3 then raise exception 'too_many_active'; end if;

  if exists (select 1 from public.bookings where session = p_session and slot_id = p_slot and status in ('new','confirmed')) then
    raise exception 'already_booked';
  end if;

  c := public._new_code();
  insert into public.bookings (code, slot_id, org_id, probe_id, first_name, grade, age_band, parent_ok, note, session)
  values (c, s.id, s.org_id, s.probe_id, left(trim(p_name), 30), p_grade, p_age_band, true,
          nullif(left(trim(coalesce(p_note, '')), 200), ''), left(p_session, 64));
  insert into public.events (session, kind, probe_id) values (left(p_session, 64), 'booked', s.probe_id);
  return json_build_object('code', c, 'status', 'new');
end $$;

-- Статус заявки по коду (без персональных данных)
create or replace function public.get_booking(p_code text) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'code', b.code, 'status', b.status, 'org_message', b.org_message,
    'probe_id', b.probe_id, 'org_id', b.org_id,
    'starts_at', s.starts_at, 'duration_min', s.duration_min,
    'place_ru', s.place_ru, 'place_kk', s.place_kk, 'is_demo', s.is_demo,
    'has_feedback', exists (select 1 from public.feedback f where f.booking_code = b.code)
  )
  from public.bookings b join public.slots s on s.id = b.slot_id
  where b.code = upper(trim(p_code));
$$;

create or replace function public.cancel_booking(p_code text) returns boolean
language sql security definer set search_path = public as $$
  update public.bookings set status = 'cancelled', updated_at = now()
  where code = upper(trim(p_code)) and status in ('new','confirmed')
  returning true;
$$;

create or replace function public.log_event(p_session text, p_kind text, p_probe text default null) returns void
language sql security definer set search_path = public as $$
  insert into public.events (session, kind, probe_id) values (left(p_session, 64), p_kind, left(p_probe, 64));
$$;

create or replace function public.submit_feedback(p_code text, p_rating int, p_again boolean, p_comment text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.bookings where code = upper(trim(p_code)) and status in ('confirmed','attended')) then
    raise exception 'booking_not_eligible';
  end if;
  insert into public.feedback (booking_code, rating, again, comment)
  values (upper(trim(p_code)), p_rating, p_again, nullif(left(trim(coalesce(p_comment,'')), 300), ''))
  on conflict (booking_code) do update set rating = excluded.rating, again = excluded.again, comment = excluded.comment;
  return true;
end $$;

create or replace function public.submit_complaint(p_code text, p_body text) returns boolean
language sql security definer set search_path = public as $$
  insert into public.complaints (booking_code, body) values (nullif(upper(trim(coalesce(p_code,''))), ''), left(trim(p_body), 1000))
  returning true;
$$;

-- ===== Кабинет организации =====

create or replace function public.org_login(p_org text, p_code text) returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select public._check_org(p_org, p_code);
$$;

create or replace function public.org_bookings(p_org text, p_code text) returns json
language plpgsql stable security definer set search_path = public, extensions as $$
begin
  if not public._check_org(p_org, p_code) then raise exception 'unauthorized'; end if;
  return coalesce((
    select json_agg(row_to_json(x) order by x.starts_at, x.created_at)
    from (
      select b.code, b.first_name, b.grade, b.age_band, b.note, b.status, b.org_message,
             b.probe_id, b.created_at, s.starts_at, s.place_ru, s.place_kk, s.id as slot_id
      from public.bookings b join public.slots s on s.id = b.slot_id
      where b.org_id = p_org and b.status <> 'cancelled'
    ) x
  ), '[]'::json);
end $$;

create or replace function public.org_set_status(p_org text, p_code text, p_booking text, p_status text, p_message text)
returns boolean
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not public._check_org(p_org, p_code) then raise exception 'unauthorized'; end if;
  if p_status not in ('confirmed','declined','attended','no_show') then raise exception 'bad_status'; end if;
  update public.bookings
    set status = p_status,
        org_message = coalesce(nullif(left(trim(coalesce(p_message,'')), 300), ''), org_message),
        updated_at = now()
    where code = upper(trim(p_booking)) and org_id = p_org;
  return found;
end $$;

create or replace function public.org_add_slot(
  p_org text, p_code text, p_probe text, p_starts_at timestamptz, p_duration int,
  p_capacity int, p_min_age int, p_place_ru text, p_place_kk text
) returns uuid
language plpgsql security definer set search_path = public, extensions as $$
declare new_id uuid;
begin
  if not public._check_org(p_org, p_code) then raise exception 'unauthorized'; end if;
  if p_starts_at < now() then raise exception 'slot_in_past'; end if;
  insert into public.slots (org_id, probe_id, starts_at, duration_min, capacity, min_age, place_ru, place_kk, is_demo)
  values (p_org, left(p_probe, 64), p_starts_at, p_duration, p_capacity, p_min_age,
          left(trim(p_place_ru), 200), left(trim(coalesce(nullif(p_place_kk,''), p_place_ru)), 200), true)
  returning id into new_id;
  return new_id;
end $$;

-- ===== Метрика: обезличенная воронка =====
create or replace function public.get_metrics() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'sessions_started', (select count(distinct session) from public.events where kind = 'start'),
    'sessions_matched', (select count(distinct session) from public.events where kind = 'matched'),
    'sessions_booked',  (select count(distinct session) from public.bookings),
    'bookings_total',   (select count(*) from public.bookings),
    'bookings_confirmed', (select count(*) from public.bookings where status in ('confirmed','attended')),
    'bookings_attended',  (select count(*) from public.bookings where status = 'attended'),
    'feedback_again',     (select count(*) from public.feedback where again),
    'feedback_total',     (select count(*) from public.feedback),
    'avg_rating',         (select round(avg(rating)::numeric, 2) from public.feedback),
    'by_probe', coalesce((select json_object_agg(probe_id, n) from (
        select probe_id, count(*) n from public.bookings group by probe_id) t), '{}'::json)
  );
$$;

-- Права: анониму только функции
revoke all on all tables in schema public from anon, authenticated;
grant select on public.orgs, public.slots to anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function
  public.create_booking(uuid, text, int, text, boolean, text, text),
  public.get_booking(text),
  public.cancel_booking(text),
  public.log_event(text, text, text),
  public.submit_feedback(text, int, boolean, text),
  public.submit_complaint(text, text),
  public.org_login(text, text),
  public.org_bookings(text, text),
  public.org_set_status(text, text, text, text, text),
  public.org_add_slot(text, text, text, timestamptz, int, int, int, text, text),
  public.get_metrics()
to anon, authenticated;
