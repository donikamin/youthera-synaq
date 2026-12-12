import { useEffect, useMemo, useState } from 'preact/hooks';
import { x, tr, lang } from '../i18n';
import { profile, PLANS, markSeen, seenAt } from '../profile';
import { TYPES, oppById, type OppType } from '../data/opps';
import { placeById } from '../data/region';
import { rankOpps } from '../logic/rank';
import { slots, slotsLoaded, slotsOffline } from '../state';
import { fmtDateTime } from '../logic/format';
import { OppCard, blockText, isNew } from '../ui';

export function Feed() {
  const p = profile.value;
  const [type, setType] = useState<OppType | 'all'>('all');
  const [q, setQ] = useState('');
  const [showHidden, setShowHidden] = useState(false);
  const ranked = useMemo(() => rankOpps(p), [p]);

  // запоминаем визит, чтобы в следующий раз отметить новое
  useEffect(() => { const t = setTimeout(() => { seenAt.value = markSeen(); }, 4000); return () => clearTimeout(t); }, []);

  const needle = q.trim().toLowerCase();
  const list = ranked.shown.filter((s) =>
    (type === 'all' || s.opp.type === type) &&
    (!needle || `${s.opp.title.ru} ${s.opp.title.kk} ${s.opp.summary.ru} ${s.opp.summary.kk}`.toLowerCase().includes(needle)));

  const typesPresent = TYPES.filter((t) => ranked.shown.some((s) => s.opp.type === t.id));
  const fresh = ranked.shown.filter((s) => isNew(s.opp)).length;

  // «Скоро»: ближайшие даты из базы на 3 недели вперёд, только то, что подходит человеку
  const okIds = new Set(ranked.shown.map((s) => s.opp.id));
  const horizon = Date.now() + 21 * 864e5;
  const upcoming = slots.value.filter((s) => okIds.has(s.probe_id) && new Date(s.starts_at).getTime() < horizon).slice(0, 8);

  const place = placeById(p.place);
  const plan = PLANS.find((v) => v.id === p.plan);

  return (
    <div class="page stack-lg fade">
      <section class="hello stack-sm">
        <div class="label" style={{ color: 'rgba(255,255,255,.7)' }}>{x('Твоя лента', 'Сенің лентаң')}</div>
        <h1 style={{ fontSize: '26px' }}>
          {p.name ? x(`${p.name}, здесь ${ranked.shown.length} возможностей для тебя`, `${p.name}, мұнда саған ${ranked.shown.length} мүмкіндік бар`)
            : x(`${ranked.shown.length} возможностей в Павлодарской области для тебя`, `Павлодар облысында саған ${ranked.shown.length} мүмкіндік`)}
        </h1>
        <div class="row wrap">
          {place && <span class="chip">📍 {p.placeOther || tr(place.name)}</span>}
          {plan && <span class="chip">{tr(plan.name)}</span>}
          <a class="chip" href="#/start/0" style={{ textDecoration: 'none' }}>✎ {x('изменить', 'өзгерту')}</a>
        </div>
      </section>

      {(p.plan === 'leave' || p.plan === 'unsure' || p.plan === 'back') && (
        <a class="card accent row" href="#/money" style={{ textDecoration: 'none' }}>
          <span style={{ fontSize: '28px' }} aria-hidden="true">₸</span>
          <span class="stack-sm">
            <b>{x('Сравни честно: Павлодар, Астана или Новосибирск', 'Адал салыстыр: Павлодар, Астана әлде Новосібір')}</b>
            <span class="small muted">{x('Зарплата, аренда и что остаётся на руках, по официальным данным', 'Жалақы, жалдау ақысы және қолда не қалатыны, ресми дерек бойынша')}</span>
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
            <h2>{x('Скоро', 'Жақында')}</h2>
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
        <div class="row"><h2>{x('Подходит тебе', 'Саған сай')}</h2><span class="sp" /><span class="small muted">{x('по баллам', 'балл бойынша')}</span></div>
        <input type="search" value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} placeholder={x('Поиск: ИИ, арбузы, завод…', 'Іздеу: ЖИ, қарбыз, зауыт…')} aria-label={x('Поиск', 'Іздеу')} />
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
          <summary style={{ cursor: 'pointer', minHeight: '44px', display: 'flex', alignItems: 'center' }}>{x('Как мы считаем баллы', 'Балды қалай есептейміз')}</summary>
          <p>{x('+30 за каждый общий интерес (до 60), +15 за слово из твоего текста, +20 под твою цель, +15 если ближе 15 км (+8 до 80 км, −10 дальше 200 км), +8 за лёгкий первый шаг новичку или за работу опытному, +5 за понятные деньги тем, кто думает уехать, +3 если можно записаться прямо здесь.',
            '+30 әр ортақ қызығушылыққа (60-қа дейін), +15 мәтініңдегі сөзге, +20 мақсатыңа сай болса, +15 егер 15 км-ден жақын (80 км-ге дейін +8, 200 км-ден алыс −10), +8 жаңадан бастаушыға жеңіл қадам не тәжірибеліге жұмыс үшін, +5 кетуді ойлайтындарға ақшасы түсінікті болса, +3 осында жазылуға болса.')}</p>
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
