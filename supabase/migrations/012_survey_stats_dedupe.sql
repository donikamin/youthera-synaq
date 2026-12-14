-- Сводка опроса: один человек = один голос.
-- Берём только первый ответ с каждого телефона (повторы с того же телефона не считаем)
-- и не считаем ответы вне аудитории 12–24 лет (возраст «25+»).
-- Сами строки не удаляются: в сводке видно, сколько было всего и сколько отсеяно.
create or replace function public.get_survey_stats()
returns jsonb
language sql
stable
security definer
set search_path to ''
as $function$
  with raw as (
    select * from public.survey_answers
    where session not like 'smoke-%' and session not like 'team-%'
  ),
  a as (
    select distinct on (session) * from raw
    where age is distinct from '25+'
    order by session, created_at
  )
  select jsonb_build_object(
    'total', (select count(*) from a),
    'devices', (select count(distinct session) from a),
    'raw', (select count(*) from raw),
    'repeats', (select count(*) from raw where age is distinct from '25+') - (select count(*) from a),
    'out_of_age', (select count(*) from raw where age = '25+'),
    'reached', (select count(*) from a where reached in ('once','many')),
    'by_age', coalesce((select jsonb_object_agg(age, n) from (select age, count(*) n from a group by age) t), '{}'::jsonb),
    'by_place', coalesce((select jsonb_object_agg(place, n) from (select place, count(*) n from a group by place) t), '{}'::jsonb),
    'by_plan', coalesce((select jsonb_object_agg(plan, n) from (select plan, count(*) n from a group by plan) t), '{}'::jsonb),
    'sources', coalesce((select jsonb_object_agg(v, n) from (select unnest(sources) v, count(*) n from a group by 1) t), '{}'::jsonb),
    'barriers', coalesce((select jsonb_object_agg(v, n) from (select unnest(barriers) v, count(*) n from a group by 1) t), '{}'::jsonb),
    'interests', coalesce((select jsonb_object_agg(v, n) from (select unnest(interests) v, count(*) n from a group by 1) t), '{}'::jsonb),
    'first', (select min(created_at) from a), 'last', (select max(created_at) from a)
  );
$function$;
