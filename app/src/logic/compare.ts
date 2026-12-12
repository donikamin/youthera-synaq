// «Остаться или уехать» в деньгах. Без давления: показываем цифры и честно говорим,
// чего мы не знаем. Источники в data/catalog.ts → COMPARE.

import { COMPARE } from '../data/catalog';

export type Place = 'shakhtinsk' | 'karaganda' | 'astana';

export type CompareRow = {
  place: Place;
  wage: number;
  rent: number | null; // null: в городе обычно живут с семьёй / данных нет
  left: number | null; // остаток после аренды
};

export function compareRows(livesWithFamily: boolean): CompareRow[] {
  const w = COMPARE.wages;
  const r = COMPARE.rent1room;
  const rows: CompareRow[] = [
    { place: 'shakhtinsk', wage: w.shakhtinsk.value, rent: livesWithFamily ? 0 : null, left: null },
    { place: 'karaganda', wage: w.karaganda.value, rent: r.karaganda.value, left: null },
    { place: 'astana', wage: w.astana.value, rent: r.astana.value, left: null },
  ];
  for (const row of rows) row.left = row.rent === null ? null : row.wage - row.rent;
  return rows;
}

import { fmtTenge as f } from './format';
// lang оставлен в сигнатуре для совместимости вызовов
export const fmtTenge = (n: number, _lang?: 'ru' | 'kk') => f(n);
