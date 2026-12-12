-- Автотесты (session 'smoke-%') и ручные проверки команды ('team-%') не попадают в метрику
create or replace function public.get_metrics() returns json
language sql stable security definer set search_path = public as $$
  with b as (select * from public.bookings where session not like 'smoke-%' and session not like 'team-%'),
       e as (select * from public.events where session not like 'smoke-%' and session not like 'team-%')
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
        select probe_id, count(*) n from b group by probe_id) t), '{}'::json)
  );
$$;
grant execute on function public.get_metrics() to anon, authenticated;

-- Удаление персональных полей через 60 дней после пробы (минимизация хранения)
create or replace function public.purge_old_personal() returns int
language sql security definer set search_path = public as $$
  with u as (
    update public.bookings b set first_name = '—', note = null
    from public.slots s
    where s.id = b.slot_id and s.starts_at < now() - interval '60 days' and b.first_name <> '—'
    returning 1
  ) select count(*)::int from u;
$$;
revoke execute on function public.purge_old_personal() from public, anon, authenticated;
