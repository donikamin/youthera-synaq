-- Необязательный профиль для тех, кто сам вошёл через Google.
-- Без входа профиль живёт только в телефоне. Строку видит и меняет только её владелец (RLS по auth.uid()).
-- Владелец может удалить её сам (кнопка «Выйти и удалить с сервера»).

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint profiles_size check (pg_column_size(data) < 8192)
);

alter table public.profiles enable row level security;


create policy profiles_select_own on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy profiles_insert_own on public.profiles for insert to authenticated with check ((select auth.uid()) = id);
create policy profiles_update_own on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy profiles_delete_own on public.profiles for delete to authenticated using ((select auth.uid()) = id);

revoke all on public.profiles from anon;
grant select, insert, update, delete on public.profiles to authenticated;

create or replace function public.profiles_touch() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
create trigger profiles_touch before update on public.profiles for each row execute function public.profiles_touch();
