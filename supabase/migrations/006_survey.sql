-- Анонимный опрос молодёжи: исходное значение метрики (вопрос «сам писал или приходил в организацию за год»).
-- Ни имени, ни телефона, ни школы. Ответы пишутся только через функцию с проверкой значений.
-- Читать строки не может никто, кроме владельца базы; наружу отдаются только суммы (get_survey_stats).

create table if not exists public.survey_answers (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  session text not null,
  lang text not null default 'ru',
  age text not null,
  place text not null,
  reached text not null,
  sources text[] not null default '{}',
  barriers text[] not null default '{}',
  interests text[] not null default '{}',
  plan text not null,
  wish text,
  constraint survey_wish_len check (wish is null or char_length(wish) <= 400),
  constraint survey_session_len check (char_length(session) between 6 and 64)
);
alter table public.survey_answers enable row level security;
revoke all on public.survey_answers from anon, authenticated;
create index if not exists survey_answers_session_idx on public.survey_answers (session, created_at);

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
  -- один ответ с устройства в сутки
  if exists (select 1 from public.survey_answers where session = p_session and created_at > now() - interval '1 day') then return false; end if;
  insert into public.survey_answers (session, lang, age, place, reached, sources, barriers, interests, plan, wish)
  values (p_session, coalesce(nullif(p_lang,''),'ru'), p_age, p_place, p_reached,
          coalesce(p_sources,'{}'), coalesce(p_barriers,'{}'), coalesce(p_interests,'{}'), p_plan,
          nullif(left(trim(coalesce(p_wish,'')), 400), ''));
  return true;
end $$;

-- Только суммы, без свободного текста (в нём могут случайно оставить что-то личное).
create or replace function public.get_survey_stats() returns jsonb language sql security definer set search_path = '' stable as $$
  with a as (select * from public.survey_answers where session not like 'smoke-%' and session not like 'team-%')
  select jsonb_build_object(
    'total', (select count(*) from a),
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

revoke all on function public.submit_survey(text,text,text,text,text,text[],text[],text[],text,text) from public;
revoke all on function public.get_survey_stats() from public;
grant execute on function public.submit_survey(text,text,text,text,text,text[],text[],text[],text,text) to anon, authenticated;
grant execute on function public.get_survey_stats() to anon, authenticated;
