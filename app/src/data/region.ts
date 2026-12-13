// Где живёт человек. Координаты: OpenStreetMap (Nominatim), центр населённого пункта; проверены 13.12.2026.
// Если человек разрешил геолокацию, считаем от его точки (она остаётся в телефоне), иначе от центра места
// и честно пишем «от центра» и «примерно».

export type L = { ru: string; kk: string };
export type PlaceKind = 'city' | 'district' | 'village' | 'kz' | 'abroad';
export type Place = { id: string; name: L; kind: PlaceKind; lat: number; lon: number; region?: L };

const r = (ru: string, kk: string): L => ({ ru, kk });

export const PLACES: Place[] = [
  // Города области
  { id: 'pavlodar', name: r('Павлодар', 'Павлодар'), kind: 'city', lat: 52.2858, lon: 76.9455 },
  { id: 'ekibastuz', name: r('Экибастуз', 'Екібастұз'), kind: 'city', lat: 51.7276, lon: 75.3289 },
  { id: 'aksu', name: r('Аксу', 'Ақсу'), kind: 'city', lat: 52.0354, lon: 76.9341 },
  // Районные центры (id районов оставлены прежними, чтобы старые профили не сломались)
  { id: 'pavl-d', name: r('Кеменгер (Павлодарский р-н)', 'Кеменгер (Павлодар ауданы)'), kind: 'district', lat: 52.3587, lon: 77.2698 },
  { id: 'akkuly', name: r('Аккулы', 'Аққулы'), kind: 'district', lat: 51.4665, lon: 77.7855 },
  { id: 'aktogay', name: r('Актогай', 'Ақтоғай'), kind: 'district', lat: 53.0098, lon: 75.9807 },
  { id: 'bayanaul', name: r('Баянаул', 'Баянауыл'), kind: 'district', lat: 50.7929, lon: 75.7028 },
  { id: 'zhelezinka', name: r('Железинка', 'Железин'), kind: 'district', lat: 53.5379, lon: 75.3129 },
  { id: 'irtysh', name: r('Иртышск', 'Ертіс'), kind: 'district', lat: 53.3326, lon: 75.4584 },
  { id: 'terenkol', name: r('Теренколь', 'Тереңкөл'), kind: 'district', lat: 53.0666, lon: 76.0993 },
  { id: 'may', name: r('Коктобе (Майский р-н)', 'Көктөбе (Май ауданы)'), kind: 'district', lat: 51.5303, lon: 77.4681 },
  { id: 'uspenka', name: r('Успенка', 'Успенка'), kind: 'district', lat: 52.9072, lon: 77.4186 },
  { id: 'sharbakty', name: r('Шарбакты', 'Шарбақты'), kind: 'district', lat: 52.4894, lon: 78.1594 },
  // Посёлки и сёла
  { id: 'pavlodarskoe', name: r('Павлодарское', 'Павлодар ауылы'), kind: 'village', lat: 52.3881, lon: 76.8614, region: r('Павлодар', 'Павлодар') },
  { id: 'michurino', name: r('Мичурино', 'Мичурино'), kind: 'village', lat: 52.4821, lon: 76.8164, region: r('Павлодарский р-н', 'Павлодар ауданы') },
  { id: 'zarya', name: r('Заря', 'Заря'), kind: 'village', lat: 52.0989, lon: 77.1029, region: r('Павлодарский р-н', 'Павлодар ауданы') },
  { id: 'rozovka', name: r('Розовка', 'Розовка'), kind: 'village', lat: 52.6117, lon: 77.4316, region: r('Павлодарский р-н', 'Павлодар ауданы') },
  { id: 'shakat', name: r('Шакат', 'Шақат'), kind: 'village', lat: 52.3301, lon: 77.3062, region: r('Павлодарский р-н', 'Павлодар ауданы') },
  { id: 'kamzin', name: r('Канаш Камзин', 'Қанаш Қамзин'), kind: 'village', lat: 52.3384, lon: 76.7234, region: r('Аксу', 'Ақсу') },
  { id: 'kalkaman', name: r('Калкаман', 'Қалқаман'), kind: 'village', lat: 51.9534, lon: 76.0157, region: r('Аксу', 'Ақсу') },
  { id: 'solnechny', name: r('Солнечный', 'Солнечный'), kind: 'village', lat: 52.0368, lon: 75.4634, region: r('Экибастуз', 'Екібастұз') },
  { id: 'shiderty', name: r('Шидерты', 'Шідерті'), kind: 'village', lat: 51.7138, lon: 74.6808, region: r('Экибастуз', 'Екібастұз') },
  { id: 'tortuy', name: r('Тортуй', 'Төртүй'), kind: 'village', lat: 51.9917, lon: 74.915, region: r('Экибастуз', 'Екібастұз') },
  { id: 'maikain', name: r('Майкаин', 'Майқайың'), kind: 'village', lat: 51.4594, lon: 75.7979, region: r('Баянаульский р-н', 'Баянауыл ауданы') },
  { id: 'toraigyr', name: r('Торайгыр', 'Торайғыр'), kind: 'village', lat: 50.865, lon: 75.6293, region: r('Баянаульский р-н', 'Баянауыл ауданы') },
  // Другие города Казахстана: для тех, кто уехал учиться или работать и смотрит, куда можно вернуться
  { id: 'astana', name: r('Астана', 'Астана'), kind: 'kz', lat: 51.1694, lon: 71.4491 },
  { id: 'almaty', name: r('Алматы', 'Алматы'), kind: 'kz', lat: 43.2389, lon: 76.8897 },
  { id: 'shymkent', name: r('Шымкент', 'Шымкент'), kind: 'kz', lat: 42.3417, lon: 69.5901 },
  { id: 'karaganda', name: r('Караганда', 'Қарағанды'), kind: 'kz', lat: 49.8047, lon: 73.1094 },
  { id: 'temirtau', name: r('Темиртау', 'Теміртау'), kind: 'kz', lat: 50.0549, lon: 72.9646 },
  { id: 'semey', name: r('Семей', 'Семей'), kind: 'kz', lat: 50.4111, lon: 80.2275 },
  { id: 'oskemen', name: r('Усть-Каменогорск', 'Өскемен'), kind: 'kz', lat: 49.9483, lon: 82.6279 },
  { id: 'petropavl', name: r('Петропавловск', 'Петропавл'), kind: 'kz', lat: 54.8667, lon: 69.15 },
  { id: 'kokshetau', name: r('Кокшетау', 'Көкшетау'), kind: 'kz', lat: 53.2833, lon: 69.3833 },
  { id: 'kostanay', name: r('Костанай', 'Қостанай'), kind: 'kz', lat: 53.2144, lon: 63.6246 },
  { id: 'aktobe', name: r('Актобе', 'Ақтөбе'), kind: 'kz', lat: 50.2839, lon: 57.167 },
  { id: 'oral', name: r('Уральск', 'Орал'), kind: 'kz', lat: 51.2333, lon: 51.3667 },
  { id: 'atyrau', name: r('Атырау', 'Атырау'), kind: 'kz', lat: 47.1167, lon: 51.8833 },
  { id: 'aktau', name: r('Актау', 'Ақтау'), kind: 'kz', lat: 43.65, lon: 51.15 },
  { id: 'taraz', name: r('Тараз', 'Тараз'), kind: 'kz', lat: 42.9, lon: 71.3667 },
  { id: 'kyzylorda', name: r('Кызылорда', 'Қызылорда'), kind: 'kz', lat: 44.8528, lon: 65.5092 },
  { id: 'taldykorgan', name: r('Талдыкорган', 'Талдықорған'), kind: 'kz', lat: 45.0156, lon: 78.3739 },
  { id: 'turkestan', name: r('Туркестан', 'Түркістан'), kind: 'kz', lat: 43.2973, lon: 68.2518 },
  { id: 'zhezkazgan', name: r('Жезказган', 'Жезқазған'), kind: 'kz', lat: 47.7833, lon: 67.7667 },
  // Частые направления учёбы за рубежом
  { id: 'omsk', name: r('Омск (Россия)', 'Омбы (Ресей)'), kind: 'abroad', lat: 54.9885, lon: 73.3242 },
  { id: 'novosibirsk', name: r('Новосибирск (Россия)', 'Новосібір (Ресей)'), kind: 'abroad', lat: 55.0084, lon: 82.9357 },
];

export const placeById = (id: string | undefined) => PLACES.find((p) => p.id === id);
export const inRegion = (p: Place | undefined) => !!p && (p.kind === 'city' || p.kind === 'district' || p.kind === 'village');

/** Расстояние по прямой, км (формула гаверсинуса). */
export function distanceKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const R = 6371;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Ближайшее место из списка к точке (для подписи «рядом с …» при геолокации). */
export function nearestPlace(pt: { lat: number; lon: number }): Place {
  let best = PLACES[0];
  let d = Infinity;
  for (const p of PLACES) {
    const k = distanceKm(pt, p);
    if (k < d) { d = k; best = p; }
  }
  return best;
}

/**
 * Сколько в среднем ехать. Дорога длиннее прямой примерно в 1,3 раза.
 * В городе (до 25 км): автобус ~18 км/ч плюс 10 минут ожидания. Между городами: ~70 км/ч.
 * Это оценка «в среднем», а не расписание: так и подписываем.
 */
export function travelMinutes(km: number): number {
  const road = km * 1.3;
  if (km < 25) return Math.round(10 + (road / 18) * 60);
  return Math.round((road / 70) * 60);
}
