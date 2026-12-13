import type { L } from './region';
import type { Interest } from '../profile';

// Деньги: только официальные и открытые цифры, у каждой есть источник и дата.
// Зарплата: Бюро национальной статистики, III квартал 2026 (опубл. 09.12.2026), среднемесячная номинальная, до налогов.
// Аренда: finratings.kz, медианные цены объявлений, ноябрь 2026, 1-комнатная квартира.

export const SOURCES = {
  wage: { url: 'https://stat.gov.kz/ru/news/zarabotnaya-plata-za-iii-kvartal-2026-goda/', label: { ru: 'stat.gov.kz, зарплата за III квартал 2026', kk: 'stat.gov.kz, 2026 жылғы III тоқсан жалақысы' } },
  rent: { url: 'https://finratings.kz/news/17804-arenda-kvartir-v-kazakhstane-podeshevela-gde-silnee-vsego-upali-tseny-v-noiabre/', label: { ru: 'finratings.kz, аренда, ноябрь 2026', kk: 'finratings.kz, жалға алу, қараша 2026' } },
  mzp: { url: 'https://prg.kz/document/?doc_id=1026672', label: { ru: 'МЗП, МРП и прожиточный минимум на 2026 год', kk: '2026 жылғы ЕТЖ, АЕК және ең төмен күнкөріс деңгейі' } },
};

export const MEDIAN_KZ = 332_259;   // медиана зарплаты по стране, III кв. 2026
export const MZP_2026 = 85_000;     // минимальная зарплата
export const MRP_2026 = 4_325;
export const PM_2026 = 50_851;      // прожиточный минимум на 2026 год: еда и самое необходимое на одного человека
export const FARE_GUESS = 150;      // наша оценка цены одной поездки на автобусе; человек может поправить

export type City = { id: string; name: L; wage: number; wageArea: L; rent: number; home?: boolean };

export const CITIES: City[] = [
  { id: 'pavlodar', name: { ru: 'Павлодар', kk: 'Павлодар' }, wage: 446_679, wageArea: { ru: 'Павлодарская область', kk: 'Павлодар облысы' }, rent: 160_000, home: true },
  { id: 'astana', name: { ru: 'Астана', kk: 'Астана' }, wage: 605_243, wageArea: { ru: 'г. Астана', kk: 'Астана қ.' }, rent: 230_000 },
  { id: 'almaty', name: { ru: 'Алматы', kk: 'Алматы' }, wage: 578_275, wageArea: { ru: 'г. Алматы', kk: 'Алматы қ.' }, rent: 220_000 },
  { id: 'karaganda', name: { ru: 'Караганда', kk: 'Қарағанды' }, wage: 440_057, wageArea: { ru: 'Карагандинская область', kk: 'Қарағанды облысы' }, rent: 150_000 },
  { id: 'oskemen', name: { ru: 'Усть-Каменогорск', kk: 'Өскемен' }, wage: 436_375, wageArea: { ru: 'Восточно-Казахстанская область', kk: 'Шығыс Қазақстан облысы' }, rent: 160_000 },
];

// Средняя по отраслям по стране, III кв. 2026 (по регионам в разрезе отраслей открытых данных нет)
export type Sector = { id: string; name: L; wage: number; interests: Interest[] };
export const SECTORS: Sector[] = [
  { id: 'agro', name: { ru: 'Сельское хозяйство', kk: 'Ауыл шаруашылығы' }, wage: 403_738, interests: ['agro', 'animals'] },
  { id: 'mining', name: { ru: 'Добыча (уголь, руда)', kk: 'Тау-кен өндірісі' }, wage: 995_297, interests: ['energy', 'industry'] },
  { id: 'manuf', name: { ru: 'Заводы (обработка)', kk: 'Өңдеу өнеркәсібі' }, wage: 599_500, interests: ['industry', 'tech'] },
  { id: 'power', name: { ru: 'Энергетика', kk: 'Энергетика' }, wage: 504_693, interests: ['energy'] },
  { id: 'build', name: { ru: 'Строительство', kk: 'Құрылыс' }, wage: 597_396, interests: ['build'] },
  { id: 'it', name: { ru: 'IT и связь', kk: 'IT және байланыс' }, wage: 844_985, interests: ['it', 'media'] },
  { id: 'trade', name: { ru: 'Торговля', kk: 'Сауда' }, wage: 461_019, interests: ['business'] },
  { id: 'food', name: { ru: 'Кафе и гостиницы', kk: 'Тамақ және қонақ үй' }, wage: 389_411, interests: ['service', 'tourism'] },
  { id: 'transport', name: { ru: 'Транспорт и склады', kk: 'Көлік және қойма' }, wage: 651_051, interests: ['tech'] },
  { id: 'health', name: { ru: 'Здравоохранение', kk: 'Денсаулық сақтау' }, wage: 345_170, interests: ['health'] },
  { id: 'edu', name: { ru: 'Образование', kk: 'Білім беру' }, wage: 306_979, interests: ['edu', 'social'] },
  { id: 'science', name: { ru: 'Наука и инженерия', kk: 'Ғылым және инженерия' }, wage: 681_133, interests: ['science'] },
  { id: 'arts', name: { ru: 'Культура и спорт', kk: 'Мәдениет және спорт' }, wage: 322_271, interests: ['media', 'tourism'] },
];
