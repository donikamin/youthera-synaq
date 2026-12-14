import { useEffect, useMemo, useState } from 'preact/hooks';
import { x, tr, lang } from '../i18n';
import { profile, RANGES, markSeen, seenAt } from '../profile';
import { oppById, orgById, typeById, type OppType, type Opp } from '../data/opps';
import { searchScore } from '../logic/search';
import { placeById, nearestPlace, inRegion } from '../data/region';
import { rankOpps, pickPlan } from '../logic/rank';
import { slots, slotsLoaded, slotsOffline } from '../state';
import { fmtDateTime } from '../logic/format';
import { OppCard, blockText, isNew, whyText, distLine, dateLabel } from '../ui';
import { useMyLocation, forgetLocation } from '../geo';

// Короткие названия для плиток «Что ищешь?»: видно сразу, без прокрутки вниз
const SHORT: Record<OppType, [string, string]> = {
  event: ['Хакатоны и встречи', 'Хакатон, кездесу'],
  trial: ['Пробы профессии', 'Мамандық сынау'],
  excursion: ['Экскурсии', 'Экскурсия'],
  course: ['Кружки и курсы', 'Үйірме, курс'],
  volunteer: ['Волонтёрство', 'Еріктілік'],
  internship: ['Стажировки', 'Тағылымдама'],
  admission: ['Поступление', 'Оқуға түсу'],
  job: ['Работа', 'Жұмыс'],
  tour: ['Туры', 'Тур'],
};
const ORDER: OppType[] = ['event', 'trial', 'excursion', 'course', 'volunteer', 'internship', 'admission', 'job', 'tour'];

export function Feed() {
  const p = profile.value;
  const [type, setType] = useState<OppType | 'all'>('all');
  const [q, setQ] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [showHidden, setShowHidden] = useState(false);
  const ranked = useMemo(() => rankOpps(p), [p]);
  const plan = useMemo(() => pickPlan(ranked.shown), [ranked]);

  useEffect(() => { const t = setTimeout(() => { seenAt.value = markSeen(); }, 4000); return () => clearTimeout(t); }, []);

  const needle = q.trim().toLowerCase();
  const searching = !!needle || type !== 'all';
  const match = (o: Opp) => (type === 'all' || o.type === type) && (!needle || searchScore(o, needle) > 0);
  // При поиске сначала то, что точнее совпало со словами, потом по баллам ленты
  const found = ranked.shown.filter((s) => match(s.opp))
    .sort((a, b) => (needle ? searchScore(b.opp, needle) - searchScore(a.opp, needle) : 0) || b.score - a.score);
  const foundHidden = ranked.hidden.filter((h) => match(h.opp));
  const count = (t: OppType) => ranked.shown.filter((s) => s.opp.type === t).length;
  const fresh = ranked.shown.filter((s) => isNew(s.opp)).length;

  const okIds = new Set(ranked.shown.map((s) => s.opp.id));
  const horizon = Date.now() + 21 * 864e5;
  const upcoming = slots.value.filter((s) => okIds.has(s.probe_id) && new Date(s.starts_at).getTime() < horizon).slice(0, 8);

  const place = placeById(p.place);
  const range = RANGES.find((v) => v.id === p.range);
  const best = plan.best;
  const bOrg = best ? orgById(best.opp.org)! : null;
  const more = showAll ? plan.more : plan.more.slice(0, 4);
  const pick = (t: OppType) => { setType(type === t ? 'all' : t); setTimeout(() => document.getElementById('found')?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 30); };

  return (
    <div class="page stack-lg fade">
      <section class="hello stack-sm">
        <div class="label" style={{ color: 'rgba(255,255,255,.7)' }}>{x(`${ranked.shown.length} возможностей подходят тебе`, `Саған ${ranked.shown.length} мүмкіндік сай келеді`)}</div>
        <h1 style={{ fontSize: '26px' }}>
          {p.name ? x(`${p.name}, вот куда стоит пойти`, `${p.name}, міне, баратын жер`) : x('Вот куда стоит пойти', 'Міне, баратын жер')}
        </h1>
        <div class="row wrap">
          <span class="chip">📍 {p.geo ? x(`рядом: ${tr(nearestPlace(p.geo).name)}`, `жақын: ${tr(nearestPlace(p.geo).name)}`) : (p.placeOther || (place ? tr(place.name) : ''))}</span>
          {range && <span class="chip">🚌 {tr(range.name).toLowerCase()}</span>}
          <a class="chip" href="#/start/0" style={{ textDecoration: 'none' }}>✎ {x('изменить', 'өзгерту')}</a>
        </div>
      </section>

      <section class="stack-sm" id="finder">
        <h2>{x('Что ищешь?', 'Не іздейсің?')}</h2>
        <div class="kinds" role="group" aria-label={x('Тип', 'Түрі')}>
          {ORDER.filter((t) => count(t) > 0 || type === t).map((t) => {
            const n = count(t);
            return (
              <button class={n ? 'kind' : 'kind zero'} aria-pressed={type === t} onClick={() => pick(t)}>
                <span class="e" aria-hidden="true">{typeById(t).icon}</span>
                <span class="kn">{x(SHORT[t][0], SHORT[t][1])}</span>
                <span class="kc">{n}</span>
              </button>
            );
          })}
        </div>
        <input type="search" value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} placeholder={x('Поиск: тегін, бокс, Экибастуз, ИИ, лето…', 'Іздеу: тегін, бокс, Екібастұз, ЖИ, жаз…')} aria-label={x('Поиск', 'Іздеу')} />
      </section>

      {searching ? (
        <section class="stack-sm" id="found">
          <div class="row">
            <h2 style={{ fontSize: '19px' }}>{type !== 'all' ? x(SHORT[type][0], SHORT[type][1]) : x('Нашли', 'Табылды')}: {found.length}</h2>
            <span class="sp" />
            <button class="btn sm ghost" onClick={() => { setType('all'); setQ(''); }}>✕ {x('Сбросить', 'Тазалау')}</button>
          </div>
          {found.map((s) => <OppCard s={s} />)}
          {!found.length && !foundHidden.length && <p class="muted">{x('Ничего не нашли. Попробуй другое слово.', 'Ештеңе табылмады. Басқа сөзбен көр.')}</p>}
          {foundHidden.length > 0 && (
            <div class="card soft stack-sm">
              <b class="small">{x('Есть, но тебе пока не подходит:', 'Бар, бірақ саған әзірге сай емес:')}</b>
              {foundHidden.map((h) => <a class="small" href={`#/o/${h.opp.id}`}><b>{tr(h.opp.title)}</b>: {blockText(h.block)}</a>)}
            </div>
          )}
        </section>
      ) : (
        <>
          {best && bOrg && (
            <section class="stack-sm">
              <h2>{x('Лучше всего тебе', 'Саған ең жақсысы')}</h2>
              <a class="card best stack-sm" href={`#/o/${best.opp.id}`}>
                <span class="opp-type">{typeById(best.opp.type).icon} {tr(typeById(best.opp.type).name)}</span>
                <h3 style={{ fontSize: '22px' }}>{tr(best.opp.title)}</h3>
                <p class="small">{tr(bOrg.name)}</p>
                <div class="best-facts">
                  <span>🗓 <b>{dateLabel(best.opp) ?? tr(best.opp.when)}</b></span>
                  <span>📍 {tr(bOrg.address)}{best.km !== null && best.exact ? ` · ${distLine(best.km, true)}` : ''}</span>
                  <span>₸ {best.opp.money ? tr(best.opp.money) : tr(best.opp.cost)}</span>
                </div>
                <p class="why-line">{whyText(best, p)}</p>
                <span class="btn primary" style={{ alignSelf: 'flex-start' }}>{x('Открыть и написать', 'Ашу және жазу')} →</span>
              </a>
            </section>
          )}

          {upcoming.length > 0 && (
            <section class="stack-sm">
              <div class="row">
                <h2>{x('Скоро, запись здесь', 'Жақында, осында жазылу')}</h2>
                {fresh > 0 && <span class="chip new">{x(`новых: ${fresh}`, `жаңа: ${fresh}`)}</span>}
              </div>
              <div class="soon">
                {upcoming.map((s) => {
                  const o = oppById(s.probe_id)!;
                  return (
                    <a class="card stack-sm" href={`#/o/${o.id}`} style={{ textDecoration: 'none' }}>
                      <span class="label">{fmtDateTime(s.starts_at, lang.value)}</span>
                      <b>{tr(o.title)}</b>
                      {s.is_demo && <span class="chip warn">{x('тестовая дата', 'сынақ күні')}</span>}
                    </a>
                  );
                })}
              </div>
              {slotsLoaded.value && slotsOffline.value && <p class="small muted">{x('Нет связи: даты из памяти телефона.', 'Байланыс жоқ: күндер телефон жадынан.')}</p>}
            </section>
          )}

          {plan.good.length > 0 && (
            <section class="stack-sm">
              <h2>{x('Ещё подойдёт', 'Тағы сай келеді')}</h2>
              {plan.good.map((s) => <OppCard s={s} />)}
            </section>
          )}

          <div class="tools">
            <a class="card tool" href="#/money">
              <span class="ti" aria-hidden="true">₸</span>
              <b>{x('Хватит ли денег', 'Ақша жете ме')}</b>
              <span class="small muted">{x('Павлодар или другой город', 'Павлодар әлде басқа қала')}</span>
            </a>
            <a class="card tool" href="#/path">
              <span class="ti" aria-hidden="true">🪜</span>
              <b>{x('Путь дома', 'Үйдегі жол')}</b>
              <span class="small muted">{x('От экскурсии до работы', 'Экскурсиядан жұмысқа дейін')}</span>
            </a>
          </div>

          {!p.geo ? (
            <div class="card soft row">
              <span style={{ fontSize: '22px' }} aria-hidden="true">📍</span>
              <span class="small" style={{ flex: 1 }}>{x('Покажи, где ты, и увидишь километры до каждого места. Точка остаётся в телефоне.', 'Қайда екеніңді көрсетсең, әр жерге дейінгі километр шығады. Нүкте телефонда қалады.')}</span>
              <button class="btn sm dark" onClick={() => useMyLocation()}>{x('Показать', 'Көрсету')}</button>
            </div>
          ) : (
            <p class="small muted">{x('Километры по прямой от твоей точки (она только в телефоне). ', 'Километр сенің нүктеңнен түзу сызықпен (ол тек телефонда). ')}<button class="link small" onClick={forgetLocation}>{x('Убрать точку', 'Нүктені өшіру')}</button></p>
          )}

          {place && !inRegion(place) && !p.geo && (
            <div class="card accent stack-sm">
              <b>{x(`Ты сейчас в городе ${tr(place.name)}`, `Сен қазір ${tr(place.name)} қаласындасың`)}</b>
              <span class="small">{x('Ниже то, что ждёт дома, в Павлодарской области: на каникулы, практику или если решишь вернуться.', 'Төменде үйде, Павлодар облысында не күтіп тұрғаны: демалысқа, практикаға не оралсаң.')}</span>
            </div>
          )}

          {plan.more.length > 0 && (
            <section class="stack-sm">
              <h2>{x('Куда ещё можно', 'Тағы қайда баруға болады')}</h2>
              {more.map((s) => <OppCard s={s} />)}
              {!showAll && plan.more.length > 4 && (
                <button class="btn block ghost" onClick={() => setShowAll(true)}>{x(`Показать ещё ${plan.more.length - 4}`, `Тағы ${plan.more.length - 4} көрсету`)}</button>
              )}
            </section>
          )}

          <details class="small muted">
            <summary style={{ cursor: 'pointer', minHeight: '44px', display: 'flex', alignItems: 'center' }}>{x('Как мы выбираем', 'Қалай таңдаймыз')}</summary>
            <p>{x('Баллы: +30 за каждый общий интерес (до 60), +15 за слово из твоего текста, +20 под твою цель, +15 если близко и +8 если в пределах того, куда ты готов ездить (−12 если дальше), +8 за лёгкий первый шаг новичку или за работу опытному, +5 за понятные деньги, +4 если дата скоро, +3 если можно записаться здесь. «Лучше всего» — первое место; в «Ещё подойдёт» разные форматы: не больше двух одного типа и одна возможность от организации.',
              'Балл: әр ортақ қызығушылыққа +30 (60-қа дейін), мәтініңдегі сөзге +15, мақсатыңа сай болса +20, жақын болса +15, баратын шегіңде болса +8 (алыс болса −12), жаңадан бастаушыға жеңіл қадам не тәжірибеліге жұмыс үшін +8, ақшасы түсінікті болса +5, күні жақын болса +4, осында жазылуға болса +3. «Ең жақсысы» — бірінші орын; «Тағы сай келеді» бөліміне түрлі форматтар: бір түрден екіден көп емес, бір ұйымнан біреу.')}</p>
          </details>
          {ranked.hidden.length > 0 && (
            <div class="card soft stack-sm">
              <button class="link" onClick={() => setShowHidden(!showHidden)}>
                {x(`Ещё ${ranked.hidden.length} скрыто: почему?`, `Тағы ${ranked.hidden.length} жасырылған: неге?`)}
              </button>
              {showHidden && ranked.hidden.map((h) => (
                <div class="small"><b>{tr(h.opp.title)}</b>: {blockText(h.block)}</div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
