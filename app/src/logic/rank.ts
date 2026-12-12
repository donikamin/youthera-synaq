// Своя логика подбора: почему эта возможность стоит выше другой.
// Никакой «магии»: каждое слагаемое видно человеку в строке «почему тебе».
//
//  + 30 за каждый общий интерес (максимум 60)
//  + 15 за слово из «своими словами», хобби или навыков, которое мы узнали (максимум 30)
//  + 20 если возможность ведёт к выбранной цели
//  + 15 если ближе 15 км, + 8 если ближе 80 км, − 10 если дальше 200 км
//  +  8 новичку за лёгкий первый шаг (экскурсия, курс, встреча, проба);
//       опытному за стажировку и работу
//  +  5 тем, кто думает уехать: за практику и работу с понятными деньгами
//  +  3 если можно сразу оставить заявку в приложении
// Недоступное по возрасту или роли не показываем в ленте, но объясняем почему (logic/safety).

import { OPPS, orgById, type Opp } from '../data/opps';
import { placeById, distanceKm } from '../data/region';
import type { Interest, Profile } from '../profile';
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
  media: ['рис', 'фото', 'видео', 'монтаж', 'музык', 'дизайн', 'блог', 'тикток', 'сурет', 'бейне', 'ән'],
  business: ['бизнес', 'продаж', 'торгов', 'деньг', 'магазин', 'кәсіп', 'сауда', 'ақша'],
  tourism: ['поход', 'туризм', 'природ', 'гор', 'спорт', 'футбол', 'волейбол', 'табиғат', 'тау', 'саяхат'],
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
  | { k: 'goal' }
  | { k: 'near'; km: number }
  | { k: 'far'; km: number }
  | { k: 'first_step' }
  | { k: 'experience' }
  | { k: 'money' }
  | { k: 'bookable' };

export type Scored = { opp: Opp; score: number; reasons: Reason[]; km: number | null };

const EASY = new Set(['excursion', 'course', 'event', 'trial', 'tour', 'admission']);
const WORK = new Set(['internship', 'job']);

export function scoreOpp(o: Opp, p: Profile, extraText = ''): Scored {
  const reasons: Reason[] = [];
  let score = 0;

  const common = o.tags.filter((t) => p.interests.includes(t));
  score += Math.min(60, common.length * 30);
  common.slice(0, 2).forEach((v) => reasons.push({ k: 'interest', v }));

  const fromText = interestsFromText(`${p.interestsOther} ${p.hobbies} ${p.skills} ${extraText}`)
    .filter((t) => o.tags.includes(t) && !common.includes(t));
  score += Math.min(30, fromText.length * 15);
  fromText.slice(0, 1).forEach((v) => reasons.push({ k: 'text', v }));

  if (o.goals.some((g) => p.goals.includes(g))) { score += 20; reasons.push({ k: 'goal' }); }

  const home = placeById(p.place);
  const org = orgById(o.org);
  let km: number | null = null;
  if (home && org) {
    km = Math.round(distanceKm(home, org));
    if (km < 15) { score += 15; reasons.push({ k: 'near', km }); }
    else if (km < 80) { score += 8; reasons.push({ k: 'near', km }); }
    else if (km > 200) { score -= 10; reasons.push({ k: 'far', km }); }
  }

  const novice = p.experience === 'none' || p.experience === 'clubs';
  if (novice && EASY.has(o.type)) { score += 8; reasons.push({ k: 'first_step' }); }
  if (!novice && WORK.has(o.type)) { score += 8; reasons.push({ k: 'experience' }); }

  if ((p.plan === 'leave' || p.plan === 'unsure') && WORK.has(o.type) && o.money) { score += 5; reasons.push({ k: 'money' }); }
  if (o.bookable) { score += 3; reasons.push({ k: 'bookable' }); }

  return { opp: o, score, reasons, km };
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
