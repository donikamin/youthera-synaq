import { useEffect, useMemo, useState } from 'preact/hooks';
import { x, tr, lang } from '../i18n';
import { profile, PLANS, RANGES, markSeen, seenAt } from '../profile';
import { TYPES, oppById, orgById, typeById, type OppType } from '../data/opps';
import { placeById, nearestPlace, inRegion } from '../data/region';
import { rankOpps, pickPlan } from '../logic/rank';
import { slots, slotsLoaded, slotsOffline } from '../state';
import { fmtDateTime } from '../logic/format';
import { OppCard, blockText, isNew, whyText, distLine, dateLabel } from '../ui';
import { useMyLocation, forgetLocation } from '../geo';

export function Feed() {
  const p = profile.value;
  const [type, setType] = useState<OppType | 'all'>('all');
  const [q, setQ] = useState('');
  const [showHidden, setShowHidden] = useState(false);
  const ranked = useMemo(() => rankOpps(p), [p]);
  const plan = useMemo(() => pickPlan(ranked.shown), [ranked]);

  useEffect(() => { const t = setTimeout(() => { seenAt.value = markSeen(); }, 4000); return () => clearTimeout(t); }, []);

  const needle = q.trim().toLowerCase();
  const searching = !!needle || type !== 'all';
  // «Куда ещё можно»: остальное; при поиске или фильтре ищем по всему доступному
  const pool = searching ? ranked.shown : plan.more;
  const list = pool.filter((s) =>
    (type === 'all' || s.opp.type === type) &&
    (!needle || `${s.opp.title.ru} ${s.opp.title.kk} ${s.opp.summary.ru} ${s.opp.summary.kk} ${orgById(s.opp.org)?.name.ru ?? ''}`.toLowerCase().includes(needle)));
  const typesPresent = TYPES.filter((t) => ranked.shown.some((s) => s.opp.type === t.id));
  const fresh = ranked.shown.filter((s) => isNew(s.opp)).length;

  const okIds = new Set(ranked.shown.map((s) => s.opp.id));
  const horizon = Date.now() + 21 * 864e5;
  const upcoming = slots.value.filter((s) => okIds.has(s.probe_id) && new Date(s.starts_at).getTime() < horizon).slice(0, 8);

  const place = placeById(p.place);
  const planName = PLANS.find((v) => v.id === p.plan);
  const range = RANGES.find((v) => v.id === p.range);
  const best = plan.best;
  const bOrg = best ? orgById(best.opp.org)! : null;

  return (
    <div class="page stack-lg fade">
      <section class="hello stack-sm">
        <div class="label" style={{ color: 'rgba(255,255,255,.7)' }}>{x('Твой план', 'Сенің жоспарың')}</div>
        <h1 style={{ fontSize: '26px' }}>
          {p.name ? x(`${p.name}, вот куда тебе стоит пойти`, `${p.name}, міне, саған баратын жер`) : x('Вот куда тебе стоит пойти', 'Міне, саған баратын жер')}
        </h1>
        <div class="row wrap">
          <span class="chip">📍 {p.geo ? x(`по геолокации, рядом: ${tr(nearestPlace(p.geo).name)}`, `геолокация бойынша, жақын: ${tr(nearestPlace(p.geo).name)}`) : (p.placeOther || (place ? tr(place.name) : ''))}</span>
          {range && <span class="chip">🚌 {tr(range.name).toLowerCase()}</span>}
          {planName && p.plan !== 'unsure' && <span class="chip">{tr(planName.short)}</span>}
          <a class="chip" href="#/start/0" style={{ textDecoration: 'none' }}>✎ {x('изменить', 'өзгерту')}</a>
        </div>
      </section>

      {place && !inRegion(place) && !p.geo && (
        <div class="card accent stack-sm">
          <b>{x(`Ты сейчас в городе ${tr(place.name)}`, `Сен қазір ${tr(place.name)} қаласындасың`)}</b>
          <span class="small">{x('Ниже то, что ждёт дома, в Павлодарской области: на каникулы, на практику или если решишь вернуться. Расстояние считаем от твоего города, чтобы было видно, сколько ехать.', 'Төменде үйде, Павлодар облысында не күтіп тұрғаны: демалысқа, практикаға не оралсаң. Қанша жүру керегі көрінсін деп қашықтықты сенің қалаңнан есептейміз.')}</span>
          <a class="link small" href="#/money">{x('Сравнить деньги: здесь и дома', 'Ақшаны салыстыру: мұнда және үйде')}</a>
        </div>
      )}

      {!p.geo ? (
        <div class="card soft row">
          <span style={{ fontSize: '24px' }} aria-hidden="true">📍</span>
          <span class="stack-sm" style={{ flex: 1 }}>
            <span class="small">{x('Расстояния не показываем: мы не знаем, где ты. Хочешь видеть, что ближе к тебе?', 'Қашықтықты көрсетпейміз: сенің қайда екеніңді білмейміз. Саған жақынын көргің келе ме?')}</span>
            <span class="small muted">{x('Точка остаётся только в твоём телефоне и никуда не отправляется.', 'Нүкте тек телефоныңда қалады, ешқайда жіберілмейді.')}</span>
          </span>
          <button class="btn sm dark" onClick={() => useMyLocation()}>{x('Показать', 'Көрсету')}</button>
        </div>
      ) : (
        <p class="small muted">{x('Расстояния по прямой от твоей точки (она только в телефоне). ', 'Қашықтық сенің нүктеңнен түзу сызықпен (ол тек телефонда). ')}<button class="link small" onClick={forgetLocation}>{x('Убрать точку', 'Нүктені өшіру')}</button></p>
      )}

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
            <span class="btn primary" style={{ alignSelf: 'flex-start' }}>{x('Открыть: где, когда, как попасть', 'Ашу: қайда, қашан, қалай бару')}</span>
          </a>
        </section>
      )}

      {plan.good.length > 0 && (
        <section class="stack-sm">
          <h2>{x('Ещё подойдёт', 'Тағы сай келеді')}</h2>
          <p class="small muted">{x('Разные форматы, чтобы было из чего выбрать.', 'Таңдау болу үшін түрлі форматтар.')}</p>
          <div class="stack-sm">{plan.good.map((s) => <OppCard s={s} />)}</div>
        </section>
      )}

      {(p.plan === 'leave' || p.plan === 'unsure' || p.plan === 'back') && (
        <a class="card accent row" href="#/money" style={{ textDecoration: 'none' }}>
          <span style={{ fontSize: '28px' }} aria-hidden="true">₸</span>
          <span class="stack-sm">
            <b>{x('Сравни честно: Павлодар, Астана или Новосибирск', 'Адал салыстыр: Павлодар, Астана әлде Новосібір')}</b>
            <span class="small muted">{x('Зарплата новичка, аренда, еда и проезд: что остаётся в месяц', 'Жаңадан бастаушы жалақысы, жалдау, тамақ және жол: айына не қалады')}</span>
          </span>
        </a>
      )}

      <a class="card row" href="#/path" style={{ textDecoration: 'none' }}>
        <span style={{ fontSize: '28px' }} aria-hidden="true">🪜</span>
        <span class="stack-sm">
          <b>{x('Путь дома: от экскурсии до работы', 'Үйдегі жол: экскурсиядан жұмысқа дейін')}</b>
          <span class="small muted">{x('Пошагово, с зарплатой отрасли в конце, не уезжая из области', 'Қадам-қадаммен, соңында сала жалақысы, облыстан кетпей')}</span>
        </span>
      </a>

      {upcoming.length > 0 && (
        <section class="stack-sm">
          <div class="row">
            <h2>{x('Скоро, с записью здесь', 'Жақында, осында жазылу')}</h2>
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
        </section>
      )}
      {slotsLoaded.value && slotsOffline.value && <p class="small muted">{x('Нет связи: даты показаны из памяти телефона.', 'Байланыс жоқ: күндер телефон жадынан көрсетілді.')}</p>}

      <section class="stack">
        <h2>{x('Куда ещё можно', 'Тағы қайда баруға болады')}</h2>
        <input type="search" value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} placeholder={x('Поиск: бокс, колледж, волонтёр, ИИ…', 'Іздеу: бокс, колледж, ерікті, ЖИ…')} aria-label={x('Поиск', 'Іздеу')} />
        <div class="scroller" role="group" aria-label={x('Тип', 'Түрі')}>
          <button class="pill" aria-pressed={type === 'all'} onClick={() => setType('all')}>{x('Все', 'Барлығы')}</button>
          {typesPresent.map((t) => (
            <button class="pill" aria-pressed={type === t.id} onClick={() => setType(t.id)}>{t.icon} {tr(t.name)}</button>
          ))}
        </div>
        <div class="stack-sm">
          {list.map((s) => <OppCard s={s} />)}
          {!list.length && <p class="muted">{x('Ничего не нашли. Сними фильтр или измени запрос.', 'Ештеңе табылмады. Сүзгіні алып таста не сұрауды өзгерт.')}</p>}
        </div>
        <details class="small muted" style={{ marginTop: '12px' }}>
          <summary style={{ cursor: 'pointer', minHeight: '44px', display: 'flex', alignItems: 'center' }}>{x('Как мы выбираем', 'Қалай таңдаймыз')}</summary>
          <p>{x('Баллы: +30 за каждый общий интерес (до 60), +15 за слово из твоего текста, +20 под твою цель, +15 если близко и +8 если в пределах того, куда ты готов ездить (−12 если дальше), +8 за лёгкий первый шаг новичку или за работу опытному, +5 за понятные деньги, +4 если дата скоро, +3 если можно записаться здесь. «Лучше всего» — первое место; в «Ещё подойдёт» берём разные форматы: не больше двух одного типа и одну возможность от организации.',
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
      </section>
    </div>
  );
}
