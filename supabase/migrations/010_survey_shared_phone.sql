-- 010: несколько человек могут пройти опрос на одном телефоне (до 3 в сутки), в сводке видно число устройств.
-- Только заменяет две функции, данные не трогает.
create or replace function public.submit_survey(
  p_session text, p_lang text, p_age text, p_place text, p_reached text,
  p_sources text[], p_barriers text[], p_interests text[], p_plan text, p_wish text
) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if p_age not in ('u14','14-15','16-17','18-20','21-24','25+') then raise exception 'bad age'; end if;
  if p_place not in ('pavlodar','ekibastuz','aksu','district','left') then raise exception 'bad place'; end if;
  if p_reached not in ('once','many','no','dontknow') then raise exception 'bad reached'; end if;
  if p_plan not in ('stay','leave','back','unsure') then raise exception 'bad plan'; end if;
  if not (coalesce(p_sources,'{}') <@ array['instagram','tiktok','messengers','school','friends','sites','nowhere']) then raise exception 'bad sources'; end if;
  if not (coalesce(p_barriers,'{}') <@ array['where','what','far','money','parents','time','boring','alone']) then raise exception 'bad barriers'; end if;
  if not (coalesce(p_interests,'{}') <@ array['sport','it','industry','health','art','business','volunteer','job','study']) then raise exception 'bad interests'; end if;
  -- В классе опрос часто проходят по очереди на одном телефоне: до 3 ответов с устройства в сутки,
  -- не чаще одного в минуту (защита от двойного нажатия и накрутки).
  if (select count(*) from public.survey_answers where session = p_session and created_at > now() - interval '1 day') >= 3 then return false; end if;
  if exists (select 1 from public.survey_answers where session = p_session and created_at > now() - interval '1 minute') then return false; end if;
  insert into public.survey_answers (session, lang, age, place, reached, sources, barriers, interests, plan, wish)
  values (p_session, coalesce(nullif(p_lang,''),'ru'), p_age, p_place, p_reached,
          coalesce(p_sources,'{}'), coalesce(p_barriers,'{}'), coalesce(p_interests,'{}'), p_plan,
          nullif(left(trim(coalesce(p_wish,'')), 400), ''));
  return true;
end $$;

create or replace function public.get_survey_stats() returns jsonb language sql security definer set search_path = '' stable as $$
  with a as (select * from public.survey_answers where session not like 'smoke-%' and session not like 'team-%')
  select jsonb_build_object(
    'total', (select count(*) from a),
    'devices', (select count(distinct session) from a),
    'reached', (select count(*) from a where reached in ('once','many')),
    'by_age', coalesce((select jsonb_object_agg(age, n) from (select age, count(*) n from a group by age) t), '{}'::jsonb),
    'by_place', coalesce((select jsonb_object_agg(place, n) from (select place, count(*) n from a group by place) t), '{}'::jsonb),
    'by_plan', coalesce((select jsonb_object_agg(plan, n) from (select plan, count(*) n from a group by plan) t), '{}'::jsonb),
    'sources', coalesce((select jsonb_object_agg(v, n) from (select unnest(sources) v, count(*) n from a group by 1) t), '{}'::jsonb),
    'barriers', coalesce((select jsonb_object_agg(v, n) from (select unnest(barriers) v, count(*) n from a group by 1) t), '{}'::jsonb),
    'interests', coalesce((select jsonb_object_agg(v, n) from (select unnest(interests) v, count(*) n from a group by 1) t), '{}'::jsonb),
    'first', (select min(created_at) from a), 'last', (select max(created_at) from a)
  );
$$;

