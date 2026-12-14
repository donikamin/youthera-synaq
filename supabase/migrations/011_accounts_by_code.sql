-- 011: аккаунт без личных данных. Регистрация = имя + личный код входа (например K7M2-Q9XP).
-- Ни почты, ни телефона, ни пароля: код и есть ключ. В базе хранится только его хеш SHA-256.
-- Таблица закрыта RLS без политик: читать и писать можно только через функции ниже.
create table if not exists public.accounts (
  code_hash text primary key,
  name text not null default '',
  data jsonb not null default '{}'::jsonb,
  saved jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.accounts enable row level security;
revoke all on public.accounts from anon, authenticated;

create or replace function public.account_hash(p_code text) returns text
language sql immutable set search_path = '' as $$
  select encode(extensions.digest(upper(regexp_replace(coalesce(p_code,''), '[^A-Za-z0-9]', '', 'g')), 'sha256'), 'hex')
$$;
revoke all on function public.account_hash(text) from anon, authenticated;

create or replace function public.account_create(p_name text, p_data jsonb, p_saved jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare
  abc constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  raw text; i int; tries int := 0;
begin
  if length(coalesce(p_data::text,'')) > 8000 or length(coalesce(p_saved::text,'')) > 4000 then raise exception 'too big'; end if;
  -- защита от массового создания: не больше 300 аккаунтов в час на весь сервис
  if (select count(*) from public.accounts where created_at > now() - interval '1 hour') >= 300 then raise exception 'busy'; end if;
  loop
    raw := '';
    for i in 1..8 loop raw := raw || substr(abc, 1 + floor(random() * length(abc))::int, 1); end loop;
    exit when not exists (select 1 from public.accounts where code_hash = public.account_hash(raw));
    tries := tries + 1; if tries > 5 then raise exception 'retry'; end if;
  end loop;
  -- точку геолокации на сервер не кладём никогда
  insert into public.accounts (code_hash, name, data, saved)
  values (public.account_hash(raw), left(trim(coalesce(p_name,'')), 30), coalesce(p_data,'{}'::jsonb) - 'geo', coalesce(p_saved,'[]'::jsonb));
  return substr(raw,1,4) || '-' || substr(raw,5,4);
end $$;

create or replace function public.account_load(p_code text)
returns jsonb language sql security definer set search_path = '' stable as $$
  select jsonb_build_object('name', name, 'data', data, 'saved', saved)
  from public.accounts where code_hash = public.account_hash(p_code)
$$;

create or replace function public.account_save(p_code text, p_name text, p_data jsonb, p_saved jsonb)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if length(coalesce(p_data::text,'')) > 8000 or length(coalesce(p_saved::text,'')) > 4000 then raise exception 'too big'; end if;
  update public.accounts set name = left(trim(coalesce(p_name,'')), 30), data = coalesce(p_data,'{}'::jsonb) - 'geo',
    saved = coalesce(p_saved,'[]'::jsonb), updated_at = now()
  where code_hash = public.account_hash(p_code);
  return found;
end $$;

create or replace function public.account_delete(p_code text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  delete from public.accounts where code_hash = public.account_hash(p_code);
  return found;
end $$;

grant execute on function public.account_create(text, jsonb, jsonb) to anon, authenticated;
grant execute on function public.account_load(text) to anon, authenticated;
grant execute on function public.account_save(text, text, jsonb, jsonb) to anon, authenticated;
grant execute on function public.account_delete(text) to anon, authenticated;
