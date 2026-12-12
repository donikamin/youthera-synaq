// Павлодарская область: города и районы. Координаты: OpenStreetMap (Nominatim), центр населённого пункта.
// Нужны только для грубой оценки «далеко/близко», точный адрес у каждой возможности свой.

export type L = { ru: string; kk: string };
export type Place = { id: string; name: L; kind: 'city' | 'district'; lat: number; lon: number };

export const PLACES: Place[] = [
  { id: 'pavlodar', name: { ru: 'Павлодар', kk: 'Павлодар' }, kind: 'city', lat: 52.2858, lon: 76.9455 },
  { id: 'ekibastuz', name: { ru: 'Экибастуз', kk: 'Екібастұз' }, kind: 'city', lat: 51.7276, lon: 75.3289 },
  { id: 'aksu', name: { ru: 'Аксу', kk: 'Ақсу' }, kind: 'city', lat: 52.0354, lon: 76.9341 },
  { id: 'pavl-d', name: { ru: 'Павлодарский район', kk: 'Павлодар ауданы' }, kind: 'district', lat: 52.3587, lon: 77.2698 },
  { id: 'akkuly', name: { ru: 'Аккулинский район (Аккулы)', kk: 'Аққулы ауданы' }, kind: 'district', lat: 51.4665, lon: 77.7855 },
  { id: 'aktogay', name: { ru: 'Актогайский район', kk: 'Ақтоғай ауданы' }, kind: 'district', lat: 53.0098, lon: 75.9807 },
  { id: 'bayanaul', name: { ru: 'Баянаульский район', kk: 'Баянауыл ауданы' }, kind: 'district', lat: 50.7929, lon: 75.7028 },
  { id: 'zhelezinka', name: { ru: 'Железинский район', kk: 'Железин ауданы' }, kind: 'district', lat: 53.5379, lon: 75.3129 },
  { id: 'irtysh', name: { ru: 'Иртышский район', kk: 'Ертіс ауданы' }, kind: 'district', lat: 53.3325, lon: 75.4584 },
  { id: 'terenkol', name: { ru: 'Теренкольский район', kk: 'Тереңкөл ауданы' }, kind: 'district', lat: 53.0666, lon: 76.0992 },
  { id: 'may', name: { ru: 'Майский район (Коктобе)', kk: 'Май ауданы (Көктөбе)' }, kind: 'district', lat: 51.5303, lon: 77.468 },
  { id: 'uspenka', name: { ru: 'Успенский район', kk: 'Успен ауданы' }, kind: 'district', lat: 52.9072, lon: 77.4185 },
  { id: 'sharbakty', name: { ru: 'Щербактинский район (Шарбакты)', kk: 'Шарбақты ауданы' }, kind: 'district', lat: 52.4894, lon: 78.1593 },
];

export const placeById = (id: string | undefined) => PLACES.find((p) => p.id === id);

/** Расстояние по прямой, км (формула гаверсинуса). */
export function distanceKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const R = 6371;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
