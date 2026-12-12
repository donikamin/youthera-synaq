-- Фиксированный search_path для генератора кодов (замечание Supabase advisor 0011)
alter function public._new_code() set search_path = public;

-- Метрика считается только с момента публичного запуска (12.12.2026 16:10 UTC+5).
-- Всё, что раньше, это проверки разработчиков. Плюс исключаем автотесты (smoke-) и устройства команды (team-).
create or replace function public.get_metrics() returns json
language sql stable security definer set search_path = public as $$
  with b as (select * from public.bookings
             where session not like 'smoke-%' and session not like 'team-%'
               and created_at >= timestamptz '2026-12-12 11:10:00+00'),
       e as (select * from public.events
             where session not like 'smoke-%' and session not like 'team-%'
               and created_at >= timestamptz '2026-12-12 11:10:00+00')
  select json_build_object(
    'sessions_started', (select count(distinct session) from e where kind = 'start'),
    'sessions_matched', (select count(distinct session) from e where kind = 'matched'),
    'sessions_booked',  (select count(distinct session) from b),
    'bookings_total',   (select count(*) from b),
    'bookings_confirmed', (select count(*) from b where status in ('confirmed','attended')),
    'bookings_attended',  (select count(*) from b where status = 'attended'),
    'feedback_again',     (select count(*) from public.feedback f join b on b.code = f.booking_code where f.again),
    'feedback_total',     (select count(*) from public.feedback f join b on b.code = f.booking_code),
    'avg_rating',         (select round(avg(f.rating)::numeric, 2) from public.feedback f join b on b.code = f.booking_code),
    'by_probe', coalesce((select json_object_agg(probe_id, n) from (
        select probe_id, count(*) n from b group by probe_id) t), '{}'::json),
    'since', '2026-12-12T16:10:00+05:00'
  );
$$;
grant execute on function public.get_metrics() to anon, authenticated;
