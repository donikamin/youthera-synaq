-- 009: где люди бросают анкету. Событие ob_step с номером пройденного шага (0..5),
-- финал анкеты по-прежнему profile_done. Только расширяет список событий и добавляет
-- функцию со сводкой; данные не трогает. Команда и тесты не считаются.
alter table public.events drop constraint if exists events_kind_check;
alter table public.events add constraint events_kind_check check (kind in (
  'start','matched','path_opened','booked','status_viewed','compare_opened',
  'profile_done','opp_opened','contact_opened','template_copied','map_opened','panorama_opened','money_opened',
  'friend_invite','calendar_added','ob_step'));

create or replace function public.get_onboarding_funnel() returns json
language sql stable security definer set search_path = public as $$
  with e as (select * from public.events
             where session not like 'smoke-%' and session not like 'team-%'
               and created_at >= timestamptz '2026-12-13 18:50:00+05:00')
  select json_build_object(
    'steps', coalesce((select json_object_agg(probe_id, n) from (
        select probe_id, count(distinct session) n from e where kind = 'ob_step' group by probe_id) t), '{}'::json),
    'done', (select count(distinct session) from e where kind = 'profile_done'),
    'since', '2026-12-13T18:50:00+05:00');
$$;
revoke execute on function public.get_onboarding_funnel() from public;
grant execute on function public.get_onboarding_funnel() to anon, authenticated;
