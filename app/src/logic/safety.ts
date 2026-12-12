// Правила безопасности. Используются и в ленте (что показать человеку),
// и в кабинете организации (проверка нового слота).
//
// Основание:
//  - Трудовой кодекс РК, ст. 69: работники 14–16 лет не более 24 часов в неделю,
//    16–18 лет не более 36 часов в неделю. Поэтому одна встреча для 14–15 лет не длиннее 4 часов.
//  - Работы с вредными и тяжёлыми условиями до 18 лет не поручаются: работу (job) и практику
//    по трудовому договору несовершеннолетним мы показываем, только если организация сама
//    указала возраст до 18 лет.
//  - Встречи только в группе (минимум 2 места) и в публичном месте.

import type { Opp, OppType } from '../data/opps';
import type { Profile } from '../profile';
import { ageMin } from '../profile';

export type Block = 'too_young' | 'too_old' | 'role' | 'employer';

export function eligible(o: Opp, p: Pick<Profile, 'age' | 'role'>): Block | null {
  if (p.role === 'employer') return 'employer';
  const age = ageMin(p.age);
  if (age < o.minAge) return 'too_young';
  if (o.maxAge !== undefined && age > o.maxAge) return 'too_old';
  if (o.roles && o.roles.length && !o.roles.includes(p.role)) return 'role';
  return null;
}

// минимальный возраст слота по типу: младше 14 только экскурсии, туры, волонтёрство и встречи
export const TYPE_MIN_AGE: Record<OppType, number> = {
  excursion: 12, tour: 10, volunteer: 12, event: 12, course: 12, admission: 14,
  trial: 14, internship: 16, job: 16,
};

export type SlotDraft = { type: OppType; minAge: number; durationMin: number; capacity: number };
export type SlotIssue = 'min_age_low' | 'too_long_for_14' | 'single_person' | 'too_long';

export function checkSlot(d: SlotDraft): SlotIssue[] {
  const issues: SlotIssue[] = [];
  if (d.minAge < TYPE_MIN_AGE[d.type]) issues.push('min_age_low');
  if (d.minAge < 16 && d.durationMin > 240) issues.push('too_long_for_14');
  if (d.durationMin > 480) issues.push('too_long');
  if (d.capacity < 2) issues.push('single_person');
  return issues;
}

// Предложение новой возможности от организации. Те же правила проверяет функция базы
// org_propose_opp (supabase/migrations/006_opp_proposals.sql), из браузера их не обойти.
export type OppDraft = { type: OppType; title: string; summary: string; minAge: number; maxAge: number | null; source: string };
export type OppIssue = 'min_age_low' | 'title_short' | 'summary_short' | 'no_source' | 'max_below_min';

export function checkProposal(d: OppDraft): OppIssue[] {
  const issues: OppIssue[] = [];
  if (d.minAge < TYPE_MIN_AGE[d.type]) issues.push('min_age_low');
  if (d.maxAge !== null && d.maxAge < d.minAge) issues.push('max_below_min');
  if (d.title.trim().length < 5) issues.push('title_short');
  if (d.summary.trim().length < 20) issues.push('summary_short');
  if (!/^https?:\/\/\S+\.\S+/.test(d.source.trim())) issues.push('no_source');
  return issues;
}
