-- Организация сама предлагает новую возможность (экскурсию, кружок, практику).
-- Предложение не попадает в ленту сразу: команда проверяет источник и возраст, потом добавляет
-- возможность в каталог (app/src/data/opps.ts) и ставит статус approved. Так в ленте остаются
-- только проверенные возможности, а организациям не нужно звонить нам, чтобы появиться.
-- Таблица закрыта RLS без политик: читать и писать можно только через функции ниже.

create table if not exists public.opp_proposals (
  id uuid primary key default gen_random_uuid(),
  org_id text not null references public.orgs (id),
  type text not null check (type in ('excursion','trial','internship','course','event','tour','volunteer','job','admission')),
  title text not null check (char_length(title) between 5 and 120),
  summary text not null check (char_length(summary) between 20 and 600),
  min_age int not null check (min_age between 10 and 30),
  max_age int check (max_age is null or max_age between min_age and 40),
  when_text text not null default '' check (char_length(when_text) <= 200),
  cost_text text not null default '' check (char_length(cost_text) <= 200),
  steps text not null default '' check (char_length(steps) <= 600),
  source_url text not null check (source_url ~ '^https?://' and char_length(source_url) <= 300),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  review_note text,
  created_at timestamptz not null default now()
);

alter table public.opp_proposals enable row level security;
revoke all on public.opp_proposals from anon, authenticated;

-- те же возрастные границы по типу, что в app/src/logic/safety.ts (TYPE_MIN_AGE)
create or replace function public._type_min_age(p_type text) returns int
language sql immutable set search_path = public as $$
  select case p_type
    when 'tour' then 10
    when 'admission' then 14 when 'trial' then 14
    when 'internship' then 16 when 'job' then 16
    else 12 end;
$$;

create or replace function public.org_propose_opp(
  p_org text, p_code text, p_type text, p_title text, p_summary text,
  p_min_age int, p_max_age int, p_when text, p_cost text, p_steps text, p_source text
) returns uuid
language plpgsql security definer set search_path = public, extensions as $$
declare new_id uuid;
begin
  if not public._check_org(p_org, p_code) then raise exception 'unauthorized'; end if;
  if p_min_age < public._type_min_age(p_type) then raise exception 'min_age_low'; end if;
  -- не больше 5 предложений на проверке от одной организации: защита от спама
  if (select count(*) from public.opp_proposals where org_id = p_org and status = 'pending') >= 5 then
    raise exception 'too_many_pending';
  end if;
  insert into public.opp_proposals (org_id, type, title, summary, min_age, max_age, when_text, cost_text, steps, source_url)
  values (p_org, p_type, trim(p_title), trim(p_summary), p_min_age, p_max_age,
          left(trim(coalesce(p_when, '')), 200), left(trim(coalesce(p_cost, '')), 200),
          left(trim(coalesce(p_steps, '')), 600), trim(p_source))
  returning id into new_id;
  return new_id;
end $$;

create or replace function public.org_proposals(p_org text, p_code text) returns json
language plpgsql stable security definer set search_path = public, extensions as $$
begin
  if not public._check_org(p_org, p_code) then raise exception 'unauthorized'; end if;
  return coalesce((select json_agg(json_build_object(
      'id', id, 'type', type, 'title', title, 'status', status, 'review_note', review_note, 'created_at', created_at)
      order by created_at desc)
    from public.opp_proposals where org_id = p_org), '[]'::json);
end $$;

revoke execute on function public._type_min_age(text) from public, anon, authenticated;
revoke execute on function public.org_propose_opp(text, text, text, text, text, int, int, text, text, text, text) from public;
revoke execute on function public.org_proposals(text, text) from public;
grant execute on function
  public.org_propose_opp(text, text, text, text, text, int, int, text, text, text, text),
  public.org_proposals(text, text)
to anon, authenticated;
