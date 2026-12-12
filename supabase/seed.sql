-- Тестовые данные. Организации реальные, слоты ТЕСТОВЫЕ (is_demo = true):
-- пилот с организациями ещё не согласован. Код кабинета для жюри: DEMO-2026.
-- При подключении настоящей организации ей выдаётся отдельный код, а demo-код удаляется.

insert into public.orgs (id, name_ru, name_kk) values
  ('shtk', 'Шахтинский технологический колледж', 'Шахтинск технологиялық колледжі'),
  ('rcm', 'Ресурсный центр молодёжи г. Шахтинска', 'Шахтинск қаласының жастар ресурстық орталығы'),
  ('qarmet', 'Qarmet, угольный департамент', 'Qarmet, көмір департаменті'),
  ('library', 'Централизованная библиотечная система г. Шахтинска', 'Шахтинск қаласының орталықтандырылған кітапхана жүйесі'),
  ('akimat', 'Аппарат акима г. Шахтинска', 'Шахтинск қаласы әкімінің аппараты')
on conflict (id) do nothing;

insert into public.org_secrets (org_id, code_hash)
select id, extensions.crypt('DEMO-2026', extensions.gen_salt('bf')) from public.orgs
on conflict (org_id) do update set code_hash = excluded.code_hash;

-- Слоты: для каждой пробы 3 даты в ближайшие 2 недели, 15:00 по Шахтинску (UTC+5), в субботу 11:00, воскресенье пропускаем
with probes(probe_id, org_id, min_age, dur, cap, place_ru, place_kk) as (values
  ('shtk_mining_lab','shtk',12,90,8,'Колледж, пр. Абая 9, вход с главного крыльца','Колледж, Абай даңғылы 9, бас кіреберіс'),
  ('qarmet_talk','rcm',14,60,10,'Молодёжный центр, ул. Казахстанская 101','Жастар орталығы, Қазақстан көшесі 101'),
  ('shtk_network_task','shtk',14,120,6,'Колледж, пр. Абая 9, компьютерный класс','Колледж, Абай даңғылы 9, компьютер сыныбы'),
  ('shtk_solder','shtk',14,150,6,'Колледж, лаборатория электроники','Колледж, электроника зертханасы'),
  ('shtk_3d_task','shtk',12,120,8,'Колледж, компьютерный класс','Колледж, компьютер сыныбы'),
  ('shtk_weld_tour','shtk',12,60,8,'Колледж, сварочная мастерская','Колледж, дәнекерлеу шеберханасы'),
  ('shtk_auto_shadow','shtk',14,180,4,'Колледж, учебная автомастерская','Колледж, оқу автошеберханасы'),
  ('shtk_cook_task','shtk',14,180,6,'Колледж, учебная кухня','Колледж, оқу асханасы'),
  ('rcm_volunteer','rcm',12,180,12,'Молодёжный центр, ул. Казахстанская 101','Жастар орталығы, Қазақстан көшесі 101'),
  ('rcm_project_task','rcm',14,120,10,'Молодёжный центр, ул. Казахстанская 101','Жастар орталығы, Қазақстан көшесі 101'),
  ('library_video_task','library',12,120,8,'Городская библиотека','Қалалық кітапхана'),
  ('rcm_kids_class','rcm',14,90,4,'Молодёжный центр, ул. Казахстанская 101','Жастар орталығы, Қазақстан көшесі 101'),
  ('medic_talk','rcm',14,60,15,'Молодёжный центр, ул. Казахстанская 101','Жастар орталығы, Қазақстан көшесі 101'),
  ('business_talk','rcm',14,60,15,'Молодёжный центр, ул. Казахстанская 101','Жастар орталығы, Қазақстан көшесі 101'),
  ('shtk_build_shadow','shtk',14,180,4,'Колледж, отделочная мастерская','Колледж, әрлеу шеберханасы')
), days(n) as (values (3),(7),(12))
insert into public.slots (org_id, probe_id, starts_at, duration_min, capacity, min_age, place_ru, place_kk, is_demo)
select p.org_id, p.probe_id,
       (dd.day + case when extract(isodow from dd.day) = 6 then interval '11 hours' else interval '15 hours' end) at time zone 'Etc/GMT-5',
       p.dur, p.cap, p.min_age, p.place_ru, p.place_kk, true
from probes p
cross join days d
cross join lateral (
  select case when extract(isodow from x) = 7 then x + interval '1 day' else x end as day
  from (select date_trunc('day', now() at time zone 'Etc/GMT-5') + make_interval(days => d.n + abs(hashtext(p.probe_id)) % 3) as x) t
) dd;
