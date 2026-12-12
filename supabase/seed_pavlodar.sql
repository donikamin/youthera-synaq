-- Мүмкіндік, Павлодарская область. Организации реальные, но пилот с ними ещё НЕ согласован,
-- поэтому все слоты тестовые (is_demo = true) и приложение пишет это рядом с кнопкой записи.
-- Код кабинета для жюри: DEMO-2026. Настоящей организации выдаётся свой код.

insert into public.orgs (id, name_ru, name_kk) values
  ('crmi', 'Центр развития молодёжных инициатив, Павлодар', 'Жастар бастамаларын дамыту орталығы, Павлодар'),
  ('pavhub', 'Pavlodar Hub', 'Pavlodar Hub'),
  ('tou', 'Торайгыров университет', 'Торайғыров университеті'),
  ('ertis', 'Аграрный колледж «Ertis»', '«Ertis» аграрлық колледжі')
on conflict (id) do nothing;

insert into public.org_secrets (org_id, code_hash)
select id, extensions.crypt('DEMO-2026', extensions.gen_salt('bf')) from public.orgs
where id in ('crmi','pavhub','tou','ertis')
on conflict (org_id) do update set code_hash = excluded.code_hash;

with o(probe_id, org_id, min_age, dur, cap, place_ru, place_kk) as (values
  ('crmi-free',  'crmi',   14, 90, 12, 'Павлодар, ул. Ломова, 38, корпус С', 'Павлодар, Ломов к., 38, С корпусы'),
  ('hub-ai',     'pavhub', 14, 90, 20, 'Павлодар, ул. Генерала Дюсенова, 80, 2 этаж', 'Павлодар, Генерал Дүйсенов к., 80, 2-қабат'),
  ('tou-career', 'tou',    12, 90, 15, 'Павлодар, ул. Ломова, 64, центр профориентации', 'Павлодар, Ломов к., 64, кәсіптік бағдар орталығы'),
  ('ertis-adm',  'ertis',  14, 120, 10, 'Павлодарский район, с. Кеменгер, колледж «Ertis»', 'Павлодар ауданы, Кеменгер а., «Ertis» колледжі')
), d(n) as (values (4),(9),(15))
insert into public.slots (org_id, probe_id, starts_at, duration_min, capacity, min_age, place_ru, place_kk, is_demo)
select o.org_id, o.probe_id,
       (dd.day + case when extract(isodow from dd.day) = 6 then interval '11 hours' else interval '16 hours' end) at time zone 'Etc/GMT-5',
       o.dur, o.cap, o.min_age, o.place_ru, o.place_kk, true
from o
cross join d
cross join lateral (
  select (date_trunc('day', now() at time zone 'Etc/GMT-5') + make_interval(days => d.n))::timestamp as day0
) z
cross join lateral (
  select case when extract(isodow from z.day0) = 7 then z.day0 + interval '1 day' else z.day0 end as day
) dd
where not exists (select 1 from public.slots s where s.probe_id = o.probe_id and s.starts_at > now());
