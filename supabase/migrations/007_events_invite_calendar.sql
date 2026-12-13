-- 007: два новых шага воронки: «позвал друга» и «добавил в календарь».
-- Только расширяет список разрешённых событий, данные не трогает.
alter table public.events drop constraint if exists events_kind_check;
alter table public.events add constraint events_kind_check check (kind in (
  'start','matched','path_opened','booked','status_viewed','compare_opened',
  'profile_done','opp_opened','contact_opened','template_copied','map_opened','panorama_opened','money_opened',
  'friend_invite','calendar_added'));
