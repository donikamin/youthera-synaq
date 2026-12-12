// Правила безопасности проб. Используется и школьником (какие пробы показать),
// и организацией (проверка нового слота в кабинете).
//
// Основание:
//  - Трудовой кодекс РК, ст. 69: работники 14–16 лет не более 24 часов в неделю,
//    16–18 лет не более 36 часов в неделю.
//  - Подземные работы и работы с вредными условиями подросткам до 18 лет не поручаются.
//  - Все форматы Сынақ без трудового договора: экскурсия, разговор, учебная задача,
//    день рядом со специалистом, волонтёрство. Это рекомендация кейса как самый безопасный путь.
//  - Встречи только в группе, в публичном месте и с ответственным взрослым.

import type { Format, Probe } from '../data/catalog';

export type Check = { ok: boolean; reason?: 'too_young' | 'hazard' | 'too_long' | 'group_required' };

// минимальный возраст по формату (младше можно только экскурсии, волонтёрство и задачи без риска)
export const FORMAT_MIN_AGE: Record<Format, number> = {
  excursion: 12,
  volunteer: 12,
  task: 12,
  talk: 12,
  shadow: 14,
};

export function allowedForAge(p: Probe, age: number): Check {
  if (p.hazard === 'underground' || p.hazard === 'hot_work') return { ok: false, reason: 'hazard' };
  const min = Math.max(p.minAge, FORMAT_MIN_AGE[p.format]);
  if (age < min) return { ok: false, reason: 'too_young' };
  return { ok: true };
}

// Проверка слота, который организация добавляет в кабинете
export type SlotDraft = {
  format: Format;
  minAge: number;
  durationMin: number;
  capacity: number;
  hazard?: Probe['hazard'];
};

export type SlotIssue = 'hazard' | 'min_age_low' | 'too_long_for_14' | 'single_person' | 'too_long';

export function checkSlot(d: SlotDraft): SlotIssue[] {
  const issues: SlotIssue[] = [];
  if (d.hazard === 'underground' || d.hazard === 'hot_work') issues.push('hazard');
  if (d.minAge < FORMAT_MIN_AGE[d.format]) issues.push('min_age_low');
  // одна встреча не длиннее 4 часов для 14–15 лет (24 ч в неделю — с запасом на учёбу)
  if (d.minAge < 16 && d.durationMin > 240) issues.push('too_long_for_14');
  if (d.durationMin > 480) issues.push('too_long');
  // встречи один на один со взрослым не проводим: минимум 2 места
  if (d.capacity < 2) issues.push('single_person');
  return issues;
}
