import { describe, it, expect } from 'vitest';
import { EMPTY, type Profile } from '../profile';
import { OPPS, ORGS, oppById } from '../data/opps';
import { rankOpps, scoreOpp, interestsFromText, pickPlan, homePoint, nextDate } from './rank';
import { eligible, checkSlot } from './safety';
import { compareCities, frameFor, gap, sectorsFor, netOf, budget } from './money';
import { buildMessage, waShare, yandexPanorama } from './template';
import { MZP_2026, MEDIAN_KZ, CITIES } from '../data/money';

const P = (patch: Partial<Profile>): Profile => ({ ...EMPTY, done: true, ...patch });

describe('данные', () => {
  it('у каждой возможности есть организация, источник и шаги', () => {
    for (const o of OPPS) {
      expect(ORGS.some((g) => g.id === o.org), o.id).toBe(true);
      expect(o.source.url.startsWith('http'), o.id).toBe(true);
      expect(o.steps.length, o.id).toBeGreaterThan(0);
      expect(o.needs.length, o.id).toBeGreaterThan(0);
    }
  });
  it('id не повторяются', () => {
    expect(new Set(OPPS.map((o) => o.id)).size).toBe(OPPS.length);
  });
});

describe('подбор (rank)', () => {
  it('интерес из анкеты поднимает возможность наверх', () => {
    const r = rankOpps(P({ age: '16-17', interests: ['it'], goals: ['understand'] }));
    const top = r.shown.slice(0, 3).map((s) => s.opp);
    expect(top.some((o) => o.tags.includes('it'))).toBe(true);
  });
  it('свободный текст превращается в интересы', () => {
    expect(interestsFromText('люблю лошадей и коров')).toContain('animals');
    expect(interestsFromText('программирую на python')).toContain('it');
  });
  it('близость: из Павлодара павлодарская организация ближе, чем Баянаул', () => {
    const p = P({ age: '16-17', place: 'pavlodar' });
    const near = scoreOpp(oppById('crmi-free')!, p);
    const far = scoreOpp(oppById('bayan-tour')!, p);
    expect(near.km!).toBeLessThan(far.km!);
  });
  it('геолокация точнее центра: от точки у ПНХЗ завод ближе, чем от центра Павлодара', () => {
    const pnhz = oppById('pnhz-exc') ?? OPPS.find((o) => o.org === 'pnhz')!;
    const fromCentre = scoreOpp(pnhz, P({ age: '16-17', place: 'pavlodar' }));
    const fromHome = scoreOpp(pnhz, P({ age: '16-17', place: 'pavlodar', geo: { lat: 52.36, lon: 76.93 } }));
    expect(fromHome.km!).toBeLessThan(fromCentre.km!);
    expect(fromHome.exact).toBe(true);
    expect(fromCentre.exact).toBe(false);
    expect(homePoint({ geo: null, place: 'pavlodar' })!.exact).toBe(false);
  });
  it('«ещё подойдёт» разнообразно: не больше двух одного типа и одна возможность от организации', () => {
    const r = rankOpps(P({ age: '16-17', interests: ['it'], goals: ['understand', 'hobby'], place: 'pavlodar' }));
    const plan = pickPlan(r.shown);
    expect(plan.best).not.toBeNull();
    const orgs = [plan.best!, ...plan.good].map((s) => s.opp.org);
    expect(new Set(orgs).size).toBe(orgs.length);
    const types: Record<string, number> = {};
    for (const s of [plan.best!, ...plan.good]) types[s.opp.type] = (types[s.opp.type] ?? 0) + 1;
    for (const n of Object.values(types)) expect(n).toBeLessThanOrEqual(2);
    expect(plan.best!.opp.id).toBe(r.shown[0].opp.id);
  });
  it('спорт из своих слов: «хожу на бокс» → секции', () => {
    expect(interestsFromText('хожу на бокс и футбол')).toContain('sport');
    expect(interestsFromText('люблю рисовать и петь')).toContain('art');
  });
  it('прошедшая дата не считается «скоро»', () => {
    const o = { ...OPPS[0], date: '2026-01-10', dateEnd: undefined };
    expect(nextDate(o, new Date('2026-12-13'))).toBeNull();
    expect(nextDate({ ...o, date: '2027-06-25' }, new Date('2026-12-13'))).toBe('2027-06-25');
  });
  it('у каждой новой возможности указано, когда', () => {
    for (const o of OPPS) expect(o.when.ru.length, o.id).toBeGreaterThan(3);
  });
  it('каждое «почему тебе» объясняет реальные баллы', () => {
    const s = scoreOpp(oppById('hub-ai')!, P({ age: '16-17', interests: ['it'], goals: ['study'] }));
    expect(s.score).toBeGreaterThan(0);
    expect(s.reasons.some((r) => r.k === 'interest')).toBe(true);
  });
});

describe('места', () => {
  it('все 87 городов Казахстана плюс область, id не повторяются, точки внутри страны', async () => {
    const { PLACES } = await import('../data/region');
    expect(PLACES.filter((p) => p.kind === 'kz').length).toBe(87);
    expect(new Set(PLACES.map((p) => p.id)).size).toBe(PLACES.length);
    for (const p of PLACES.filter((v) => v.kind !== 'abroad')) {
      expect(p.lat, p.id).toBeGreaterThan(40); expect(p.lat, p.id).toBeLessThan(56);
      expect(p.lon, p.id).toBeGreaterThan(46); expect(p.lon, p.id).toBeLessThan(88);
    }
  });
});

describe('безопасность', () => {
  it('работу не показываем 14-летнему', () => {
    expect(eligible(oppById('bakhcha-job')!, { age: '14-15', role: 'school' })).toBe('too_young');
  });
  it('молодёжная практика только до 29 лет', () => {
    expect(eligible(oppById('enbek-practice')!, { age: '30+', role: 'adult' })).toBe('too_old');
    expect(eligible(oppById('enbek-practice')!, { age: '22-29', role: 'graduate' })).toBeNull();
  });
  it('работодателю лента молодёжи не нужна', () => {
    expect(eligible(oppById('crmi-free')!, { age: '30+', role: 'employer' })).toBe('employer');
  });
  it('слот: встреча один на один запрещена', () => {
    expect(checkSlot({ type: 'excursion', minAge: 14, durationMin: 90, capacity: 1 })).toContain('single_person');
  });
  it('слот: 14–15 лет не больше 4 часов (ТК РК ст. 69)', () => {
    expect(checkSlot({ type: 'trial', minAge: 14, durationMin: 300, capacity: 6 })).toContain('too_long_for_14');
    expect(checkSlot({ type: 'trial', minAge: 14, durationMin: 240, capacity: 6 })).toEqual([]);
  });
  it('слот: работа не раньше 16', () => {
    expect(checkSlot({ type: 'job', minAge: 14, durationMin: 120, capacity: 6 })).toContain('min_age_low');
  });
});

describe('деньги', () => {
  it('с родителями в Павлодаре аренда 0', () => {
    const rows = compareCities({ withParents: true, cityIds: ['pavlodar', 'astana'] });
    const home = rows.find((r) => r.city.id === 'pavlodar')!;
    expect(home.rent).toBe(0);
    expect(home.leftNet).toBe(netOf(home.wage));
  });
  it('без родителей Павлодар платит аренду', () => {
    const rows = compareCities({ withParents: false, cityIds: ['pavlodar'] });
    expect(rows[0].rent).toBe(CITIES.find((c) => c.id === 'pavlodar')!.rent);
  });
  it('gap = Астана минус Павлодар на руках', () => {
    const rows = compareCities({ withParents: true });
    const a = rows.find((r) => r.city.id === 'astana')!;
    const p = rows.find((r) => r.city.id === 'pavlodar')!;
    expect(gap(rows)).toBe(a.leftNet - p.leftNet);
  });
  it('новичку не показываем среднюю: рамка от МЗП до медианы', () => {
    expect(frameFor('none', 446_679)).toEqual({ from: MZP_2026, to: MEDIAN_KZ, note: 'start' });
    expect(frameFor('years3', 446_679).from).toBe(446_679);
  });
  it('на руки: с МЗП 85 000 налога почти нет, только взносы 12%', () => {
    expect(netOf(85_000)).toBe(74_800);
    expect(netOf(446_679)).toBeLessThan(446_679 * 0.85);
  });
  it('бюджет новичка в Астане на минималке уходит в минус, и мы это показываем', () => {
    const astana = CITIES.find((c) => c.id === 'astana')!;
    const b = budget({ gross: MZP_2026, city: astana, withParents: true, share: true, trips: 44, fare: 150 });
    expect(b.left).toBeLessThan(0);
    const home = CITIES.find((c) => c.id === 'pavlodar')!;
    expect(budget({ gross: MZP_2026, city: home, withParents: true, share: true, trips: 44, fare: 150 }).rent).toBe(0);
  });
  it('отрасли под интересы отсортированы по зарплате', () => {
    const s = sectorsFor(['it', 'agro']);
    for (let i = 1; i < s.length; i++) expect(s[i - 1].wage).toBeGreaterThanOrEqual(s[i].wage);
  });
});

describe('шаблон сообщения', () => {
  it('подросток пишет, что придёт с согласия родителей', () => {
    const m = buildMessage(oppById('pnhz-exc')!, P({ name: 'Айгерим', age: '14-15', interests: ['industry'] }), 'ru');
    expect(m).toContain('Айгерим');
    expect(m).toContain('согласия родителей');
    expect(m).toContain('экскурсию');
  });
  it('казахская версия', () => {
    const m = buildMessage(oppById('crmi-free')!, P({ age: '18-21', role: 'graduate' }), 'kk');
    expect(m.startsWith('Сәлеметсіз бе!')).toBe(true);
    expect(m).not.toContain('Ата-анамның келісімімен');
  });
  it('ссылки собираются без сырых пробелов', () => {
    expect(waShare('Привет мир')).not.toContain(' ');
    expect(yandexPanorama(52.28, 76.94)).toContain('panorama%5Bpoint%5D=76.94%2C52.28');
  });
});

import { icsFor } from './share';
describe('календарь', () => {
  it('событие на весь период, конец следующим днём, без даты нет файла', () => {
    const o = { id: 'x', date: '2027-06-25', dateEnd: '2027-08-22' } as any;
    const t = icsFor(o, 'Приём, колледж', 'Павлодар; центр', 'когда', 'https://a/b', new Date('2026-12-13T00:00:00Z'))!;
    expect(t).toContain('DTSTART;VALUE=DATE:20270625');
    expect(t).toContain('DTEND;VALUE=DATE:20270823');
    expect(t).toContain('SUMMARY:Приём\\, колледж');
    expect(t).toContain('LOCATION:Павлодар\\; центр');
    expect(icsFor({ id: 'y' } as any, 'a', 'b', 'c', 'd')).toBeNull();
  });
});

describe('организации «в каждом районе»', () => {
  it('центру занятости не приписываем «рядом»', () => {
    const o = OPPS.find((v) => v.org === 'enbek')!;
    const s = scoreOpp(o, P({ age: '16-17', role: 'school', place: 'pavlodar' }));
    expect(s.km).toBeNull();
    expect(s.reasons.some((r) => r.k === 'near' || r.k === 'far')).toBe(false);
  });
});

describe('путь дома', () => {
  it('каждый шаг ведёт на реальную возможность, финиш на реальную отрасль', async () => {
    const { PATHS } = await import('../data/paths');
    const { SECTORS } = await import('../data/money');
    for (const p of PATHS) {
      expect(SECTORS.some((s) => s.id === p.sector), p.id).toBe(true);
      for (const s of p.steps) expect(oppById(s.opp), `${p.id}/${s.opp}`).toBeTruthy();
    }
  });
  it('интерес к IT ставит IT-путь первым', async () => {
    const { pathsFor } = await import('../data/paths');
    expect(pathsFor(['it'])[0].path.id).toBe('it');
  });
});

describe('Россия в сравнении', () => {
  it('для российских городов налог 13%, не 20%', () => {
    const [r] = compareCities({ withParents: false, cityIds: ['omsk'] });
    expect(r.leftNet).toBe(Math.round(r.wage * 0.87 - r.rent));
  });
  it('с родителями дома в Павлодаре остаётся больше, чем в Новосибирске с арендой', () => {
    const rows = compareCities({ withParents: true, cityIds: ['pavlodar', 'novosibirsk'] });
    expect(gap(rows, 'pavlodar', 'novosibirsk')).toBeGreaterThan(0);
  });
});

describe('предложение возможности от организации', () => {
  it('нормальное предложение проходит', async () => {
    const { checkProposal } = await import('./safety');
    expect(checkProposal({ type: 'excursion', title: 'Экскурсия в цех', summary: 'Покажем цех и расскажем о профессиях', minAge: 14, maxAge: null, source: 'https://example.kz/news/1' })).toEqual([]);
  });
  it('работу для 14 лет и предложение без ссылки не пропускает', async () => {
    const { checkProposal } = await import('./safety');
    const issues = checkProposal({ type: 'job', title: 'Работа', summary: 'коротко', minAge: 14, maxAge: 12, source: 'нет' });
    expect(issues).toEqual(expect.arrayContaining(['min_age_low', 'max_below_min', 'summary_short', 'no_source']));
  });
});

import { searchScore } from './search';
describe('поиск', () => {
  const hits = (q: string) => OPPS.filter((o) => searchScore(o, q) > 0).length;
  it('находит по-казахски и с опечаткой', () => {
    expect(hits('тегін')).toBeGreaterThan(5);
    expect(hits('теган')).toBeGreaterThan(5);
  });
  it('находит хакатон и город', () => {
    expect(hits('хакатон')).toBeGreaterThan(0);
    expect(hits('экибастуз')).toBeGreaterThan(0);
  });
  it('не находит бессмыслицу', () => { expect(hits('жжжжжж')).toBe(0); });
});
