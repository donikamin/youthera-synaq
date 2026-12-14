import type { L } from './region';
import type { Interest } from '../profile';

// Деньги: только официальные и открытые цифры, у каждой есть источник и дата.
// Зарплата: Бюро национальной статистики, III квартал 2026 (опубл. 09.12.2026), среднемесячная номинальная, до налогов.
// Аренда: finratings.kz, медианные цены объявлений, ноябрь 2026, 1-комнатная квартира.

export const SOURCES = {
  wage: { url: 'https://stat.gov.kz/ru/news/zarabotnaya-plata-za-iii-kvartal-2026-goda/', label: { ru: 'stat.gov.kz, зарплата за III квартал 2026', kk: 'stat.gov.kz, 2026 жылғы III тоқсан жалақысы' } },
  rent: { url: 'https://finratings.kz/news/17804-arenda-kvartir-v-kazakhstane-podeshevela-gde-silnee-vsego-upali-tseny-v-noiabre/', label: { ru: 'finratings.kz, аренда, ноябрь 2026', kk: 'finratings.kz, жалға алу, қараша 2026' } },
  ru_wage: { url: 'https://t-j.ru/news/salary-rosstat-2026-10/', label: { ru: 'Росстат, зарплата по регионам РФ за август 2026 (по Т—Ж)', kk: 'Росстат, РФ өңірлері жалақысы, тамыз 2026 (Т—Ж бойынша)' } },
  ru_rent: { url: 'https://omskinform.ru/news/232145', label: { ru: 'агентство «Этажи», аренда в Омске и Новосибирске, ноябрь 2026', kk: '«Этажи» агенттігі, Омбы мен Новосібірдегі жалдау, қараша 2026' } },
  ru_rent_tomsk: { url: 'https://tomsk.aif.ru/society/details/arenda-odnushek-v-tomske-podeshevela-sobstvenniki-poshli-na-ustupki', label: { ru: '«Мир квартир», аренда в Томске, февраль 2026', kk: '«Мир квартир», Томскідегі жалдау, ақпан 2026' } },
  rub: { url: 'https://ppt.ru/currencies/kzt/01-12-2026', label: { ru: 'курс ЦБ РФ на 01.12.2026: 17,98 ₽ за 100 ₸', kk: 'РФ ОБ бағамы 01.12.2026: 100 ₸ = 17,98 ₽' } },
  mzp: { url: 'https://prg.kz/document/?doc_id=1026672', label: { ru: 'МЗП, МРП и прожиточный минимум на 2026 год', kk: '2026 жылғы ЕТЖ, АЕК және ең төмен күнкөріс деңгейі' } },
};

export const MEDIAN_KZ = 332_259;   // медиана зарплаты по стране, III кв. 2026
export const MZP_2026 = 85_000;     // минимальная зарплата
export const MRP_2026 = 4_325;
export const PM_2026 = 50_851;      // прожиточный минимум на 2026 год: еда и самое необходимое на одного человека
export const FARE_GUESS = 150;      // наша оценка цены одной поездки на автобусе; человек может поправить

// Россия: туда уезжает учиться молодёжь области (Новосибирск, Омск, Томск; Orda.kz, 19.12.2025).
// Рубли переводим в тенге по курсу ЦБ РФ на 01.12.2026: 100 ₸ = 17,9794 ₽, то есть 1 ₽ ≈ 5,56 ₸.
export const RUB_KZT = 5.56;
const rub = (v: number) => Math.round((v * RUB_KZT) / 1000) * 1000;

/** net: доля зарплаты на руки. Казахстан ≈0,8 (ОПВ 10% + ИПН), Россия 0,87 (НДФЛ 13%, для граждан ЕАЭС тоже). */
/** net: доля зарплаты на руки для России (НДФЛ 13%, для граждан ЕАЭС тоже). Для Казахстана считаем через netOf(). */
export type City = { id: string; name: L; wage: number; wageArea: L; rent: number; home?: boolean; abroad?: boolean; net?: number };

export const CITIES: City[] = [
  { id: 'pavlodar', name: { ru: 'Павлодар', kk: 'Павлодар' }, wage: 446_679, wageArea: { ru: 'Павлодарская область', kk: 'Павлодар облысы' }, rent: 160_000, home: true },
  { id: 'astana', name: { ru: 'Астана', kk: 'Астана' }, wage: 605_243, wageArea: { ru: 'г. Астана', kk: 'Астана қ.' }, rent: 230_000 },
  { id: 'almaty', name: { ru: 'Алматы', kk: 'Алматы' }, wage: 578_275, wageArea: { ru: 'г. Алматы', kk: 'Алматы қ.' }, rent: 220_000 },
  { id: 'karaganda', name: { ru: 'Караганда', kk: 'Қарағанды' }, wage: 440_057, wageArea: { ru: 'Карагандинская область', kk: 'Қарағанды облысы' }, rent: 150_000 },
  { id: 'shymkent', name: { ru: 'Шымкент', kk: 'Шымкент' }, wage: 365_455, wageArea: { ru: 'г. Шымкент', kk: 'Шымкент қ.' }, rent: 150_000 },
  { id: 'aktobe', name: { ru: 'Актобе', kk: 'Ақтөбе' }, wage: 442_010, wageArea: { ru: 'Актюбинская область', kk: 'Ақтөбе облысы' }, rent: 135_000 },
  { id: 'aktau', name: { ru: 'Актау', kk: 'Ақтау' }, wage: 645_840, wageArea: { ru: 'Мангистауская область', kk: 'Маңғыстау облысы' }, rent: 140_000 },
  { id: 'atyrau', name: { ru: 'Атырау', kk: 'Атырау' }, wage: 645_832, wageArea: { ru: 'Атырауская область', kk: 'Атырау облысы' }, rent: 180_000 },
  { id: 'kostanay', name: { ru: 'Костанай', kk: 'Қостанай' }, wage: 405_499, wageArea: { ru: 'Костанайская область', kk: 'Қостанай облысы' }, rent: 180_000 },
  { id: 'kokshetau', name: { ru: 'Кокшетау', kk: 'Көкшетау' }, wage: 397_288, wageArea: { ru: 'Акмолинская область', kk: 'Ақмола облысы' }, rent: 170_000 },
  { id: 'petropavl', name: { ru: 'Петропавловск', kk: 'Петропавл' }, wage: 351_992, wageArea: { ru: 'Северо-Казахстанская область', kk: 'Солтүстік Қазақстан облысы' }, rent: 140_000 },
  { id: 'semey', name: { ru: 'Семей', kk: 'Семей' }, wage: 408_840, wageArea: { ru: 'область Абай', kk: 'Абай облысы' }, rent: 150_000 },
  { id: 'zhezkazgan', name: { ru: 'Жезказган', kk: 'Жезқазған' }, wage: 586_596, wageArea: { ru: 'область Ұлытау', kk: 'Ұлытау облысы' }, rent: 150_000 },
  { id: 'uralsk', name: { ru: 'Уральск', kk: 'Орал' }, wage: 395_138, wageArea: { ru: 'Западно-Казахстанская область', kk: 'Батыс Қазақстан облысы' }, rent: 130_000 },
  { id: 'kyzylorda', name: { ru: 'Кызылорда', kk: 'Қызылорда' }, wage: 389_165, wageArea: { ru: 'Кызылординская область', kk: 'Қызылорда облысы' }, rent: 120_000 },
  { id: 'taldykorgan', name: { ru: 'Талдыкорган', kk: 'Талдықорған' }, wage: 342_137, wageArea: { ru: 'область Жетісу', kk: 'Жетісу облысы' }, rent: 120_000 },
  { id: 'konaev', name: { ru: 'Конаев', kk: 'Қонаев' }, wage: 369_061, wageArea: { ru: 'Алматинская область', kk: 'Алматы облысы' }, rent: 135_000 },
  { id: 'taraz', name: { ru: 'Тараз', kk: 'Тараз' }, wage: 325_282, wageArea: { ru: 'Жамбылская область', kk: 'Жамбыл облысы' }, rent: 90_000 },
  { id: 'turkestan', name: { ru: 'Туркестан', kk: 'Түркістан' }, wage: 332_651, wageArea: { ru: 'Туркестанская область', kk: 'Түркістан облысы' }, rent: 100_000 },
  { id: 'novosibirsk', name: { ru: 'Новосибирск', kk: 'Новосібір' }, wage: rub(88_357), wageArea: { ru: 'Новосибирская область, август 2026', kk: 'Новосібір облысы, тамыз 2026' }, rent: rub(32_800), abroad: true, net: 0.87 },
  { id: 'omsk', name: { ru: 'Омск', kk: 'Омбы' }, wage: rub(75_223), wageArea: { ru: 'Омская область, август 2026', kk: 'Омбы облысы, тамыз 2026' }, rent: rub(25_200), abroad: true, net: 0.87 },
  { id: 'tomsk', name: { ru: 'Томск', kk: 'Томск' }, wage: rub(86_788), wageArea: { ru: 'Томская область, август 2026', kk: 'Томск облысы, тамыз 2026' }, rent: rub(27_700), abroad: true, net: 0.87 },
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
