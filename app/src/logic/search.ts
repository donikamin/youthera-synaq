import { orgById, typeById, type Opp } from '../data/opps';
import { placeById } from '../data/region';
import { INTERESTS } from '../profile';

// Поиск по всему, что есть в карточке, сразу на двух языках и с опечатками.
// «теган» найдёт «тегін», «хакатон» найдёт хакатоны, «бокс» найдёт секцию, «экибастуз» найдёт всё в Экибастузе.

// Казахские буквы приводим к похожим русским: так «қала» и «кала», «тегін» и «тегин» совпадают.
const MAP: Record<string, string> = { 'ә': 'а', 'і': 'и', 'ң': 'н', 'ғ': 'г', 'ү': 'у', 'ұ': 'у', 'қ': 'к', 'ө': 'о', 'һ': 'х', 'ё': 'е', 'й': 'и' };
export const norm = (s: string) => s.toLowerCase().replace(/[әіңғүұқөһёй]/g, (c) => MAP[c] ?? c);
const words = (s: string) => norm(s).split(/[^a-zа-я0-9]+/).filter((w) => w.length > 1);

function dist(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      best = Math.min(best, cur[j]);
    }
    if (best > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

const L2 = (l?: { ru: string; kk: string }) => (l ? `${l.ru} ${l.kk}` : '');
const cache = new Map<string, string[]>();
function bag(o: Opp): string[] {
  const hit = cache.get(o.id);
  if (hit) return hit;
  const org = orgById(o.org);
  const place = org ? placeById(org.place) : undefined;
  const text = [
    L2(o.title), L2(o.summary), L2(o.when), L2(o.duration), L2(o.cost), L2(o.money),
    ...o.doWhat.map(L2), ...o.needs.map(L2), ...o.steps.map(L2), ...(o.gain ?? []).map(L2),
    L2(typeById(o.type).name), ...o.tags.map((t) => L2(INTERESTS.find((i) => i.id === t)?.name)),
    org ? `${L2(org.name)} ${L2(org.about)} ${L2(org.address)}` : '', place ? L2(place.name) : '',
  ].join(' ');
  const w = [...new Set(words(text))];
  cache.set(o.id, w);
  return w;
}

/** Насколько карточка подходит под запрос: 0 — не подходит. Каждое слово запроса должно найтись. */
export function searchScore(o: Opp, query: string): number {
  const q = words(query);
  if (!q.length) return 1;
  const b = bag(o);
  let total = 0;
  for (const w of q) {
    let best = 0;
    for (const t of b) {
      if (t === w) { best = 4; break; }
      if (t.startsWith(w)) best = Math.max(best, 3);
      else if (w.length >= 4 && t.includes(w)) best = Math.max(best, 2);
      else if (w.length >= 4 && best < 1) {
        const max = w.length >= 7 ? 2 : 1;
        // опечатка: сравниваем с началом слова такой же длины («теган» ~ «тегин»)
        if (dist(w, t.slice(0, w.length), max) <= max || dist(w, t, max) <= max) best = 1;
      }
    }
    if (!best) return 0;
    total += best;
  }
  return total;
}
