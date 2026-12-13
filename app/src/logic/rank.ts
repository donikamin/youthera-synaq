// Своя логика подбора: почему эта возможность стоит выше другой.
// Никакой «магии»: каждое слагаемое видно человеку в строке «почему тебе».
//
//  + 30 за каждый общий интерес (максимум 60)
//  + 15 за слово из «своими словами», хобби или навыков, которое мы узнали (максимум 30)
//  + 20 если возможность ведёт к выбранной цели
//  + 15 если близко, + 8 если в пределах того, куда человек готов ездить, − 12 если дальше
//       (считаем от точки геолокации, если её дали, иначе от центра своего места)
//  +  8 новичку за лёгкий первый шаг (экскурсия, курс, встреча, проба);
//       опытному за стажировку и работу
//  +  5 тем, кто думает уехать: за практику и работу с понятными деньгами
//  +  3 если можно сразу оставить заявку в приложении
// Недоступное по возрасту или роли не показываем в ленте, но объясняем почему (logic/safety).

import { OPPS, orgById, type Opp } from '../data/opps';
import { placeById, distanceKm, type Place } from '../data/region';
import type { Goal, Interest, Profile, Range } from '../profile';
import { eligible, type Block } from './safety';

// Слова из свободного текста → интерес. Русский и казахский, по началу слова.
export const KEYWORDS: Record<Interest, string[]> = {
  agro: ['арбуз', 'дын', 'бахч', 'ферм', 'поле', 'урож', 'трактор', 'егін', 'қарбыз', 'қауын', 'бақша', 'дала', 'теплиц', 'огород'],
  animals: ['живот', 'скот', 'корова', 'лошад', 'конь', 'овц', 'собак', 'кош', 'ветерин', 'мал', 'жылқ', 'қой', 'сиыр', 'ит', 'мысық'],
  it: ['програм', 'код', 'сайт', 'игр', 'компьют', 'нейросет', 'ии', 'python', 'робот', 'бағдарлам', 'ойын', 'компьютер', 'жасанды'],
  tech: ['машин', 'мотор', 'механ', 'ремонт', 'техник', 'авто', 'сварк', 'жөнде', 'көлік'],
  industry: ['завод', 'металл', 'хими', 'нефт', 'алюмин', 'зауыт', 'мұнай'],
  energy: ['энерг', 'уголь', 'угол', 'электр', 'көмір', 'тэц'],
  build: ['строй', 'стройк', 'дом', 'дизайн интерьер', 'құрылыс', 'үй салу'],
  health: ['врач', 'медиц', 'больниц', 'здоров', 'дәрігер', 'медицин', 'аурухана'],
  edu: ['дет', 'учит', 'препод', 'вожат', 'бала', 'мұғалім', 'оқыт'],
  media: ['фото', 'видео', 'монтаж', 'дизайн', 'блог', 'тикток', 'бейне', 'ютуб', 'youtube'],
  business: ['бизнес', 'продаж', 'торгов', 'деньг', 'магазин', 'кәсіп', 'сауда', 'ақша'],
  tourism: ['поход', 'туризм', 'природ', 'гор', 'табиғат', 'тау', 'саяхат', 'путешеств'],
  sport: ['спорт', 'футбол', 'волейбол', 'бокс', 'борьб', 'хоккей', 'каратэ', 'дзюдо', 'теннис', 'шахмат', 'баскет', 'бег', 'качал', 'трениров', 'күрес', 'жаттығу'],
  art: ['музык', 'танц', 'вокал', 'пою', 'петь', 'гитар', 'рису', 'рисов', 'сурет', 'би ', 'ән', 'домбыр', 'театр'],
  service: ['готов', 'повар', 'кафе', 'кондит', 'бариста', 'тамақ', 'аспаз'],
  science: ['наук', 'хими', 'биолог', 'физик', 'эколог', 'ғылым', 'тәжірибе'],
  social: ['волонт', 'помога', 'людям', 'ерікті', 'көмек'],
};

export function interestsFromText(text: string): Interest[] {
  const words = text.toLowerCase().split(/[^a-zа-яёәғқңөұүһі0-9]+/i).filter(Boolean);
  const hits: Interest[] = [];
  for (const [interest, stems] of Object.entries(KEYWORDS) as [Interest, string[]][]) {
    if (stems.some((s) => (s.includes(' ') ? text.toLowerCase().includes(s) : words.some((w) => w.startsWith(s))))) hits.push(interest);
  }
  return hits;
}

export type Reason =
  | { k: 'interest'; v: Interest }
  | { k: 'text'; v: Interest }
  | { k: 'goal'; v: Goal }
  | { k: 'near'; km: number; exact: boolean }
  | { k: 'far'; km: number; exact: boolean }
  | { k: 'soon'; date: string }
  | { k: 'first_step' }
  | { k: 'experience' }
  | { k: 'money' }
  | { k: 'bookable' };

export type Scored = { opp: Opp; score: number; reasons: Reason[]; km: number | null; exact: boolean };

/** Откуда считаем расстояние: точка геолокации (точно) или центр выбранного места (примерно). */
export function homePoint(p: Pick<Profile, 'geo' | 'place'>): { pt: { lat: number; lon: number }; exact: boolean; place?: Place } | null {
  if (p.geo) return { pt: p.geo, exact: true };
  const pl = placeById(p.place);
  return pl ? { pt: pl, exact: false, place: pl } : null;
}

// до скольки км человек готов ездить: близко / предел
const RANGE_KM: Record<Range, [number, number]> = { near: [4, 8], city: [12, 35], region: [15, 260], any: [15, 1e6] };

const EASY = new Set(['excursion', 'course', 'event', 'trial', 'tour', 'admission']);
const WORK = new Set(['internship', 'job']);

export function scoreOpp(o: Opp, p: Profile, extraText = '', now = new Date()): Scored {
  const reasons: Reason[] = [];
  let score = 0;

  const common = o.tags.filter((t) => p.interests.includes(t));
  score += Math.min(60, common.length * 30);
  common.slice(0, 2).forEach((v) => reasons.push({ k: 'interest', v }));

  const fromText = interestsFromText(`${p.interestsOther} ${p.hobbies} ${p.skills} ${extraText}`)
    .filter((t) => o.tags.includes(t) && !common.includes(t));
  score += Math.min(30, fromText.length * 15);
  fromText.slice(0, 1).forEach((v) => reasons.push({ k: 'text', v }));

  const g = o.goals.find((v) => p.goals.includes(v));
  if (g) { score += 20; reasons.push({ k: 'goal', v: g }); }

  const home = homePoint(p);
  const org = orgById(o.org);
  let km: number | null = null;
  const exact = !!home?.exact;
  if (home && org && !org.everywhere) {
    km = Math.round(distanceKm(home.pt, org) * 10) / 10;
    const [close, limit] = RANGE_KM[p.range ?? 'city'];
    if (km <= close) { score += 15; reasons.push({ k: 'near', km, exact }); }
    else if (km <= limit) { score += 8; reasons.push({ k: 'near', km, exact }); }
    else { score -= 12; reasons.push({ k: 'far', km, exact }); }
  }

  const novice = p.experience === 'none' || p.experience === 'clubs';
  if (novice && EASY.has(o.type)) { score += 8; reasons.push({ k: 'first_step' }); }
  if (!novice && WORK.has(o.type)) { score += 8; reasons.push({ k: 'experience' }); }

  if ((p.plan === 'leave' || p.plan === 'unsure') && WORK.has(o.type) && o.money) { score += 5; reasons.push({ k: 'money' }); }
  if (o.bookable) { score += 3; reasons.push({ k: 'bookable' }); }

  // ближайшая дата в пределах двух месяцев: +4 и строчка «скоро»
  const d = nextDate(o, now);
  if (d && Date.parse(d) - now.getTime() < 62 * 864e5) { score += 4; reasons.push({ k: 'soon', date: d }); }

  return { opp: o, score, reasons, km, exact };
}

export type Ranked = { shown: Scored[]; hidden: { opp: Opp; block: Block }[] };

export function rankOpps(p: Profile, list: Opp[] = OPPS): Ranked {
  const shown: Scored[] = [];
  const hidden: Ranked['hidden'] = [];
  for (const o of list) {
    const block = eligible(o, p);
    if (block) hidden.push({ opp: o, block });
    else shown.push(scoreOpp(o, p));
  }
  shown.sort((a, b) => b.score - a.score || a.opp.title.ru.localeCompare(b.opp.title.ru));
  return { shown, hidden };
}

/** Ближайший день возможности, если он ещё впереди (или окно ещё открыто). */
export function nextDate(o: Opp, now = new Date()): string | null {
  if (!o.date) return null;
  const end = Date.parse(o.dateEnd ?? o.date) + 864e5;
  if (end < now.getTime()) return null;
  return o.date;
}

/**
 * Лента в три части, как совет друга:
 *  best: одно лучшее место с объяснением;
 *  good: ещё до 6 подходящих, но разных (не больше 2 одного типа и 1 от одной организации);
 *  more: всё остальное, что тебе доступно, по баллам.
 * Так в «подходит» не попадают пять одинаковых IT-встреч подряд.
 */
export function pickPlan(shown: Scored[]): { best: Scored | null; good: Scored[]; more: Scored[] } {
  if (!shown.length) return { best: null, good: [], more: [] };
  const [best, ...rest] = shown;
  const good: Scored[] = [];
  const perType: Record<string, number> = { [best.opp.type]: 1 };
  const orgs = new Set([best.opp.org]);
  const threshold = Math.max(20, best.score * 0.45);
  for (const s of rest) {
    if (good.length >= 6) break;
    if (s.score < threshold) continue;
    if ((perType[s.opp.type] ?? 0) >= 2 || orgs.has(s.opp.org)) continue;
    good.push(s);
    perType[s.opp.type] = (perType[s.opp.type] ?? 0) + 1;
    orgs.add(s.opp.org);
  }
  const used = new Set([best, ...good]);
  return { best, good, more: rest.filter((s) => !used.has(s)) };
}
