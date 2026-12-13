import { CITIES, MEDIAN_KZ, MZP_2026, MRP_2026, PM_2026, SECTORS, type City, type Sector } from '../data/money';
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

export const NET_SHARE = 0.8; // устарело: оставлено для совместимости, считаем через netOf()

export function compareCities(opts: { withParents: boolean; cityIds?: string[] }): CityRow[] {
  const list = opts.cityIds ? CITIES.filter((c) => opts.cityIds!.includes(c.id)) : CITIES;
  return list.map((city) => {
    const rent = city.home && opts.withParents ? 0 : city.rent;
    return {
      city, wage: city.wage, rent,
      left: city.wage - rent,
      leftNet: city.net ? Math.round(city.wage * city.net - rent) : netOf(city.wage) - rent,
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

/**
 * На руки из зарплаты по правилам 2026 года (упрощённо, для работника по найму):
 * 10% пенсионный взнос, 2% медстрахование, 10% подоходный налог с остатка после вычета 30 МРП.
 */
export function netOf(gross: number): number {
  const opv = gross * 0.1;
  const vosms = gross * 0.02;
  const base = Math.max(0, gross - opv - vosms - 30 * MRP_2026);
  return Math.round(gross - opv - vosms - base * 0.1);
}

export type Budget = { gross: number; net: number; rent: number; food: number; transport: number; left: number };

/**
 * Месяц на старте: зарплата новичка минус жильё, еда и проезд.
 * Еду и самое нужное считаем по прожиточному минимуму (это минимум, а не комфорт).
 * Результат может быть маленьким или отрицательным, и мы так и показываем.
 */
export function budget(opts: { gross: number; city: City; withParents: boolean; share: boolean; trips: number; fare: number }): Budget {
  const net = netOf(opts.gross);
  const rent = opts.city.home && opts.withParents ? 0 : Math.round(opts.city.rent / (opts.share ? 2 : 1));
  const food = PM_2026;
  const transport = opts.trips * opts.fare;
  return { gross: opts.gross, net, rent, food, transport, left: net - rent - food - transport };
}

export const START_WAGES = [
  { id: 'mzp', gross: MZP_2026 },
  { id: 'median', gross: MEDIAN_KZ },
] as const;
