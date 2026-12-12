// Подбор путей под школьника. Чистая функция, покрыта тестами (match.test.ts).
//
// Идея: школьник выбирает 2–4 занятия, которые ему нравятся. У каждого пути есть веса
// занятий 0..3. Счёт пути = сумма весов выбранных занятий, нормированная на лучший
// возможный счёт для такого числа выборов. Дальше штрафы и бонусы:
//  - нет ни одной пробы, разрешённой по возрасту → путь ниже и помечен;
//  - формат проб подходит под время, которое готов потратить школьник → бонус;
//  - выдача разнообразна: два пути с одинаковым главным занятием подряд не идут.
// Объяснение «почему» строится из занятий, которые дали больше всего очков.

import { PATHS, type Path, type Tag, type Probe, FORMATS } from '../data/catalog';
import { allowedForAge } from './safety';

export type AgeBand = '12-13' | '14-15' | '16-17';
export type TimeBudget = 'short' | 'long'; // один визит или несколько встреч (5–20 ч)

export type Answers = {
  age: AgeBand;
  tags: Tag[];
  time: TimeBudget;
};

export type Match = {
  path: Path;
  score: number; // 0..100
  reasons: Tag[]; // занятия, которые сильнее всего совпали
  probes: Probe[]; // пробы, разрешённые по возрасту, подходящие первыми
  noProbeForAge: boolean;
};

export const ageMin = (a: AgeBand) => (a === '12-13' ? 12 : a === '14-15' ? 14 : 16);

const fitsTime = (p: Probe, t: TimeBudget) => {
  const [, max] = FORMATS[p.format].hours;
  return t === 'long' ? true : max <= 4;
};

export function scorePath(path: Path, a: Answers): Match {
  const picked = a.tags.length ? a.tags : [];
  const raw = picked.reduce((s, t) => s + (path.weights[t] ?? 0), 0);
  const best = Math.max(1, picked.length) * 3;
  let score = (raw / best) * 100;

  const age = ageMin(a.age);
  const allowed = path.probes.filter((p) => allowedForAge(p, age).ok);
  const noProbeForAge = allowed.length === 0;
  if (noProbeForAge) score *= 0.6;

  // пробы, которые подходят по времени, вперёд
  const probes = [...allowed].sort((x, y) => Number(fitsTime(y, a.time)) - Number(fitsTime(x, a.time)));
  if (probes.length && fitsTime(probes[0], a.time)) score += 5;

  const reasons = picked
    .filter((t) => (path.weights[t] ?? 0) > 0)
    .sort((x, y) => (path.weights[y] ?? 0) - (path.weights[x] ?? 0))
    .slice(0, 2);

  return { path, score: Math.max(0, Math.min(100, Math.round(score))), reasons, probes, noProbeForAge };
}

const mainTag = (p: Path): Tag | undefined =>
  (Object.entries(p.weights) as [Tag, number][]).sort((a, b) => b[1] - a[1])[0]?.[0];

export function matchPaths(a: Answers, paths: Path[] = PATHS, limit = 3): Match[] {
  const scored = paths
    .map((p) => scorePath(p, a))
    .filter((m) => m.score > 0)
    .sort((x, y) => y.score - x.score || x.path.id.localeCompare(y.path.id));

  // разнообразие: не ставим подряд два пути с одним главным занятием, если есть альтернатива
  const out: Match[] = [];
  const rest = [...scored];
  while (out.length < limit && rest.length) {
    const prev = out[out.length - 1];
    let idx = 0;
    if (prev) {
      const alt = rest.findIndex((m) => mainTag(m.path) !== mainTag(prev.path) && m.score >= rest[0].score - 15);
      if (alt > 0) idx = alt;
    }
    out.push(rest.splice(idx, 1)[0]);
  }
  return out;
}
