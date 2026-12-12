import { CITIES, MEDIAN_KZ, MZP_2026, SECTORS, type City, type Sector } from '../data/money';
import type { Experience, Interest } from '../profile';

// Честное сравнение «остаться или уехать».
// Мы НЕ обещаем зарплату: показываем среднюю по региону (в ней и опытные, и новички)
// и сколько из неё уходит на жильё. Для человека без опыта добавляем честную рамку:
// половина страны получает меньше медианы, а ниже МЗП за полный месяц платить нельзя.

export type CityRow = {
  city: City;
  wage: number;        // средняя по региону, до налогов
  rent: number;        // аренда 1-комнатной; 0, если живёшь с родителями в родном городе
  left: number;        // что остаётся после жилья, до налогов
  leftNet: number;     // примерно на руки: ~80% от зарплаты минус жильё
};

export const NET_SHARE = 0.8; // грубо: пенсионный взнос 10% + налог; точнее считает работодатель

export function compareCities(opts: { withParents: boolean; cityIds?: string[] }): CityRow[] {
  const list = opts.cityIds ? CITIES.filter((c) => opts.cityIds!.includes(c.id)) : CITIES;
  return list.map((city) => {
    const rent = city.home && opts.withParents ? 0 : city.rent;
    return {
      city, wage: city.wage, rent,
      left: city.wage - rent,
      leftNet: Math.round(city.wage * (city.net ?? NET_SHARE) - rent),
    };
  });
}

/** Разница «Астана минус Павлодар» в том, что остаётся на руках после жилья. */
export function gap(rows: CityRow[], a = 'astana', b = 'pavlodar'): number {
  const ra = rows.find((r) => r.city.id === a);
  const rb = rows.find((r) => r.city.id === b);
  return ra && rb ? ra.leftNet - rb.leftNet : 0;
}

export type Frame = { from: number; to: number | null; note: 'start' | 'some' | 'avg' };

/**
 * Рамка по опыту. Без опыта: от МЗП до медианы страны (честно: стартовые зарплаты
 * обычно ниже средней). С опытом до 3 лет: от медианы до средней по региону.
 * Больше 3 лет: от средней и выше, зависит от отрасли.
 */
export function frameFor(exp: Experience, regionAvg: number): Frame {
  if (exp === 'none' || exp === 'clubs' || exp === 'side') return { from: MZP_2026, to: MEDIAN_KZ, note: 'start' };
  if (exp === 'year') return { from: MEDIAN_KZ, to: regionAvg, note: 'some' };
  return { from: regionAvg, to: null, note: 'avg' };
}

export function sectorsFor(interests: Interest[]): Sector[] {
  const hit = SECTORS.filter((s) => s.interests.some((i) => interests.includes(i)));
  return (hit.length ? hit : SECTORS.slice(0, 4)).sort((x, y) => y.wage - x.wage);
}
