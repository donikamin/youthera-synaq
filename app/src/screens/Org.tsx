import { useEffect, useState } from 'preact/hooks';
import { x, tr, lang } from '../i18n';
import { ORGS, OPPS, TYPES, oppById, orgById, typeById, type OppType } from '../data/opps';
import { orgLogin, orgBookings, orgSetStatus, orgAddSlot, orgProposals, orgProposeOpp, ApiError, type OrgBooking, type Proposal } from '../api';
import { checkSlot, checkProposal, TYPE_MIN_AGE, type SlotIssue, type OppIssue } from '../logic/safety';
import { fmtDateTime } from '../logic/format';
import { loadSlots } from '../state';
import { ROLES } from '../profile';
import { inDemo } from '../demo';

// Кабинет организации: заявки, ответ человеку, отметка «пришёл» (после неё можно оставить отзыв)
// и новые даты. Код хранится только в этой вкладке: закрыл вкладку = вышел.

const BOOKABLE_ORGS = ORGS.filter((o) => OPPS.some((p) => p.org === o.id && p.bookable));
type Sess = { org: string; code: string };
const getSess = (): Sess | null => { try { return JSON.parse(sessionStorage.getItem('org') || 'null'); } catch { return null; } };

const ISSUE: Record<SlotIssue, [string, string]> = {
  min_age_low: ['Минимальный возраст ниже допустимого для этого формата.', 'Ең төменгі жас бұл форматқа рұқсат етілгеннен төмен.'],
  too_long_for_14: ['Для 14–15 лет встреча не дольше 4 часов (ТК РК, ст. 69).', '14–15 жасқа кездесу 4 сағаттан аспауы керек (ҚР ЕК, 69-бап).'],
  too_long: ['Встреча не дольше 8 часов.', 'Кездесу 8 сағаттан аспауы керек.'],
  single_person: ['Минимум 2 места: встреч один на один с подростком нет.', 'Кемінде 2 орын: жасөспіріммен жеке кездесу болмайды.'],
};
const ST: Record<string, [string, string]> = {
  new: ['новая', 'жаңа'], confirmed: ['подтверждена', 'расталды'], declined: ['отклонена', 'қабылданбады'],
  attended: ['пришёл(ла)', 'келді'], no_show: ['не пришёл(ла)', 'келмеді'], cancelled: ['отменена', 'тоқтатылды'],
};

function Login({ onIn }: { onIn: (s: Sess) => void }) {
  const [org, setOrg] = useState(BOOKABLE_ORGS[0].id);
  // в демо для жюри код тестовых организаций подставлен заранее
  const [code, setCode] = useState(inDemo() ? 'DEMO-2026' : '');
  const [err, setErr] = useState(false);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true); setErr(false);
    const ok = await orgLogin(org, code.trim()).catch(() => false);
    setBusy(false);
    if (ok) onIn({ org, code: code.trim() }); else setErr(true);
  };
  return (
    <div class="page stack fade">
      <h1>{x('Кабинет организации', 'Ұйым кабинеті')}</h1>
      <p class="muted">{x('Отвечайте на заявки молодёжи, отмечайте, кто пришёл, и добавляйте даты экскурсий и проб.', 'Жастардың өтінімдеріне жауап беріңіз, кім келгенін белгілеңіз, экскурсия мен сынақ күндерін қосыңыз.')}</p>
      <label class="field"><span>{x('Организация', 'Ұйым')}</span>
        <select value={org} onChange={(e) => setOrg((e.target as HTMLSelectElement).value)}>
          {BOOKABLE_ORGS.map((o) => <option value={o.id}>{tr(o.name)}</option>)}
        </select>
      </label>
      <label class="field"><span>{x('Код доступа', 'Кіру коды')}</span>
        <input type="text" autocomplete="off" value={code} onInput={(e) => setCode((e.target as HTMLInputElement).value)} onKeyDown={(e) => e.key === 'Enter' && submit()} />
      </label>
      {err && <div class="card bad">{x('Код не подошёл.', 'Код сәйкес келмеді.')}</div>}
      <button class="btn primary block" disabled={!code || busy} onClick={submit}>{x('Войти в кабинет', 'Кабинетке кіру')}</button>
      <p class="small muted">{x('Для проверки жюри: код DEMO-2026. Организации ещё не подключены, это тестовый доступ.', 'Қазылар тексеруі үшін: DEMO-2026 коды. Ұйымдар әлі қосылмаған, бұл сынақ қолжетімділігі.')}</p>
    </div>
  );
}

function Row({ b, s, onDone }: { b: OrgBooking; s: Sess; onDone: () => void }) {
  const [msg, setMsg] = useState(b.org_message ?? '');
  const o = oppById(b.probe_id);
  const set = async (status: string) => { await orgSetStatus(s.org, s.code, b.code, status, msg).catch(() => {}); onDone(); };
  const role = ROLES.find((r) => r.id === b.role);
  const st = ST[b.status];
  return (
    <div class="card stack-sm">
      <div class="row"><b>{b.first_name}</b><span class="small muted">{b.age_band}{role ? ` · ${tr(role.name)}` : ''}</span><span class="sp" />{st && <span class={`status st-${b.status}`}>{x(st[0], st[1])}</span>}</div>
      <span class="small">{o ? tr(o.title) : b.probe_id}</span>
      <span class="small muted">📅 {fmtDateTime(b.starts_at, lang.value)} · {b.code}</span>
      {b.note && <div class="card soft small">❓ {b.note}</div>}
      {(b.status === 'new' || b.status === 'confirmed') && (
        <>
          <textarea maxLength={300} value={msg} onInput={(e) => setMsg((e.target as HTMLTextAreaElement).value)}
            placeholder={x('Ответ: где встречаемся, что взять с собой', 'Жауап: қай жерде кездесеміз, не алып келу керек')} />
          <div class="row wrap">
            {b.status === 'new' && <button class="btn sm primary" onClick={() => set('confirmed')}>{x('Подтвердить', 'Растау')}</button>}
            {b.status === 'new' && <button class="btn sm ghost" onClick={() => set('declined')}>{x('Отклонить', 'Қабылдамау')}</button>}
            {b.status === 'confirmed' && <button class="btn sm primary" onClick={() => set('attended')}>{x('Пришёл(ла)', 'Келді')}</button>}
            {b.status === 'confirmed' && <button class="btn sm ghost" onClick={() => set('no_show')}>{x('Не пришёл(ла)', 'Келмеді')}</button>}
          </div>
        </>
      )}
    </div>
  );
}

function AddSlot({ s }: { s: Sess }) {
  const opps = OPPS.filter((o) => o.org === s.org);
  const [id, setId] = useState(opps[0]?.id ?? '');
  const o = oppById(id);
  const [when, setWhen] = useState('');
  const [duration, setDuration] = useState(90);
  const [capacity, setCapacity] = useState(8);
  const [minAge, setMinAge] = useState(o ? Math.max(o.minAge, TYPE_MIN_AGE[o.type]) : 14);
  const [place, setPlace] = useState(tr(orgById(s.org)!.address));
  const [state, setState] = useState<'idle' | 'ok' | 'err'>('idle');
  if (!o) return null;
  // та же функция, что прячет неподходящее молодёжи: правила одни для обеих сторон
  const issues = checkSlot({ type: o.type, minAge, durationMin: duration, capacity });
  const save = async () => {
    if (issues.length || !when) return;
    try {
      await orgAddSlot(s.org, s.code, { probe: id, startsAt: new Date(when).toISOString(), duration, capacity, minAge, place });
      setState('ok'); loadSlots();
    } catch { setState('err'); }
  };
  return (
    <div class="card stack">
      <label class="field"><span>{x('Что проводите', 'Не өткізесіз')}</span>
        <select value={id} onChange={(e) => setId((e.target as HTMLSelectElement).value)}>
          {opps.map((p) => <option value={p.id}>{tr(p.title)}</option>)}
        </select>
      </label>
      <label class="field"><span>{x('Дата и время', 'Күні мен уақыты')}</span>
        <input type="datetime-local" value={when} onInput={(e) => setWhen((e.target as HTMLInputElement).value)} />
      </label>
      <div class="row">
        <label class="field" style={{ flex: 1 }}><span>{x('Минут', 'Минут')}</span><input type="number" min={30} max={480} step={15} value={duration} onInput={(e) => setDuration(Number((e.target as HTMLInputElement).value))} /></label>
        <label class="field" style={{ flex: 1 }}><span>{x('Мест', 'Орын')}</span><input type="number" min={1} max={40} value={capacity} onInput={(e) => setCapacity(Number((e.target as HTMLInputElement).value))} /></label>
        <label class="field" style={{ flex: 1 }}><span>{x('С лет', 'Жастан')}</span><input type="number" min={10} max={30} value={minAge} onInput={(e) => setMinAge(Number((e.target as HTMLInputElement).value))} /></label>
      </div>
      <label class="field"><span>{x('Место встречи', 'Кездесу орны')}</span>
        <input type="text" maxLength={200} value={place} onInput={(e) => setPlace((e.target as HTMLInputElement).value)} />
      </label>
      {issues.map((i) => <div class="card warn small">⚠ {x(ISSUE[i][0], ISSUE[i][1])}</div>)}
      {state === 'ok' && <div class="card accent small">{x('Дата добавлена: она уже в ленте «Скоро».', 'Күн қосылды: ол «Жақында» лентасында.')}</div>}
      {state === 'err' && <div class="card bad small">{x('Не сохранилось. Проверьте дату.', 'Сақталмады. Күнді тексеріңіз.')}</div>}
      <button class="btn primary" disabled={!!issues.length || !when} onClick={save}>{x('Добавить дату', 'Күн қосу')}</button>
    </div>
  );
}

const OPP_ISSUE: Record<OppIssue, [string, string]> = {
  min_age_low: ['Для этого формата минимальный возраст выше.', 'Бұл форматқа ең төменгі жас жоғарырақ.'],
  max_below_min: ['Верхний возраст меньше нижнего.', 'Жоғарғы жас төменгісінен кіші.'],
  title_short: ['Название: хотя бы 5 символов.', 'Атауы: кемінде 5 таңба.'],
  summary_short: ['Опишите подробнее: хотя бы 20 символов.', 'Толығырақ жазыңыз: кемінде 20 таңба.'],
  no_source: ['Нужна ссылка на ваш сайт или пост, где это объявлено.', 'Бұл жарияланған сайтыңызға не постыңызға сілтеме керек.'],
};
const PST: Record<Proposal['status'], [string, string, string]> = {
  pending: ['на проверке', 'тексерілуде', 'st-new'],
  approved: ['в ленте', 'лентада', 'st-confirmed'],
  rejected: ['не принято', 'қабылданбады', 'st-declined'],
};

// Организация сама предлагает возможность. В ленту она попадает после проверки командой:
// источник, возраст, адрес. Так каталог растёт без нас, но остаётся проверенным.
function ProposeOpp({ s }: { s: Sess }) {
  const [list, setList] = useState<Proposal[] | null>(null);
  const [off, setOff] = useState(false);
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<OppType>('excursion');
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [minAge, setMinAge] = useState(14);
  const [maxAge, setMaxAge] = useState<number | null>(null);
  const [when, setWhen] = useState('');
  const [cost, setCost] = useState('');
  const [steps, setSteps] = useState('');
  const [source, setSource] = useState('');
  const [tried, setTried] = useState(false);
  const [state, setState] = useState<'idle' | 'busy' | 'ok' | 'err' | 'many'>('idle');

  const load = () => orgProposals(s.org, s.code).then((l) => { setList(l); setOff(false); })
    .catch((e) => { setList([]); if (e instanceof ApiError && !e.offline) setOff(true); });
  useEffect(() => { load(); }, [s.org]);

  const issues = checkProposal({ type, title, summary, minAge, maxAge, source });
  const send = async () => {
    setTried(true);
    if (issues.length) return;
    setState('busy');
    try {
      await orgProposeOpp(s.org, s.code, { type, title, summary, minAge, maxAge, when, cost, steps, source });
      setState('ok'); setTitle(''); setSummary(''); setWhen(''); setCost(''); setSteps(''); setSource(''); setTried(false);
      load();
    } catch (e) {
      setState(e instanceof ApiError && e.code.includes('too_many_pending') ? 'many' : 'err');
    }
  };
  const tval = (e: Event) => (e.target as HTMLInputElement).value;

  return (
    <section class="stack-sm">
      <h2>{x('Ваши возможности', 'Сіздің мүмкіндіктеріңіз')}</h2>
      <p class="small muted">{x('Предложите экскурсию, кружок, практику или день открытых дверей. Мы проверим источник и возраст и добавим в ленту, обычно за 1 день.',
        'Экскурсия, үйірме, практика не ашық есік күнін ұсыныңыз. Дереккөз бен жасты тексеріп, лентаға қосамыз, әдетте 1 күнде.')}</p>
      {list && list.length > 0 && (
        <div class="stack-sm">
          {list.map((pr) => (
            <div class="card row small">
              <span>{typeById(pr.type as OppType)?.icon} {pr.title}</span><span class="sp" />
              <span class={`status ${PST[pr.status][2]}`}>{x(PST[pr.status][0], PST[pr.status][1])}</span>
            </div>
          ))}
        </div>
      )}
      {off && <div class="card soft small">{x('Приём предложений скоро включится: здесь можно будет предложить свою возможность.', 'Ұсыныс қабылдау жақында қосылады: мұнда өз мүмкіндігіңізді ұсына аласыз.')}</div>}
      {off ? null : !open ? (
        <button class="btn block" onClick={() => { setOpen(true); setState('idle'); }}>＋ {x('Предложить новую возможность', 'Жаңа мүмкіндік ұсыну')}</button>
      ) : (
        <div class="card stack">
          <label class="field"><span>{x('Формат', 'Формат')}</span>
            <select value={type} onChange={(e) => { const t = tval(e) as OppType; setType(t); setMinAge(Math.max(minAge, TYPE_MIN_AGE[t])); }}>
              {TYPES.map((t) => <option value={t.id}>{t.icon} {tr(t.name)}</option>)}
            </select>
          </label>
          <label class="field"><span>{x('Название', 'Атауы')}</span>
            <input type="text" maxLength={120} value={title} onInput={(e) => setTitle(tval(e))} placeholder={x('Экскурсия в цех для 9–11 классов', '9–11 сыныптарға цехқа экскурсия')} />
          </label>
          <label class="field"><span>{x('Что будет и для кого', 'Не болады және кімге')}</span>
            <textarea maxLength={600} value={summary} onInput={(e) => setSummary(tval(e))} />
          </label>
          <div class="row">
            <label class="field" style={{ flex: 1 }}><span>{x('С лет', 'Жастан')}</span>
              <input type="number" min={10} max={30} value={minAge} onInput={(e) => setMinAge(Number(tval(e)))} /></label>
            <label class="field" style={{ flex: 1 }}><span>{x('До лет (необяз.)', 'Жасқа дейін (міндетті емес)')}</span>
              <input type="number" min={10} max={40} value={maxAge ?? ''} onInput={(e) => setMaxAge(tval(e) ? Number(tval(e)) : null)} /></label>
          </div>
          <label class="field"><span>{x('Когда', 'Қашан')}</span>
            <input type="text" maxLength={200} value={when} onInput={(e) => setWhen(tval(e))} placeholder={x('Каждую пятницу в 15:00 или «по заявке школы»', 'Әр жұма 15:00 не «мектеп өтінімі бойынша»')} /></label>
          <label class="field"><span>{x('Стоимость', 'Бағасы')}</span>
            <input type="text" maxLength={200} value={cost} onInput={(e) => setCost(tval(e))} placeholder={x('Бесплатно', 'Тегін')} /></label>
          <label class="field"><span>{x('Как попасть', 'Қалай қатысуға болады')}</span>
            <textarea maxLength={600} value={steps} onInput={(e) => setSteps(tval(e))} /></label>
          <label class="field"><span>{x('Ссылка на объявление (сайт, Instagram)', 'Хабарландыру сілтемесі (сайт, Instagram)')}</span>
            <input type="url" maxLength={300} value={source} onInput={(e) => setSource(tval(e))} placeholder="https://" /></label>
          {tried && issues.map((i) => <div class="card warn small">⚠ {x(OPP_ISSUE[i][0], OPP_ISSUE[i][1])}</div>)}
          {state === 'ok' && <div class="card accent small">{x('Отправлено на проверку. Статус появится выше.', 'Тексеруге жіберілді. Мәртебесі жоғарыда шығады.')}</div>}
          {state === 'many' && <div class="card bad small">{x('У вас уже 5 предложений на проверке. Дождитесь ответа.', 'Сізде тексерілетін 5 ұсыныс бар. Жауапты күтіңіз.')}</div>}
          {state === 'err' && <div class="card bad small">{x('Не отправилось. Проверьте поля и интернет.', 'Жіберілмеді. Өрістер мен интернетті тексеріңіз.')}</div>}
          <div class="row">
            <button class="btn ghost" onClick={() => setOpen(false)}>{x('Закрыть', 'Жабу')}</button>
            <button class="btn primary" style={{ flex: 1 }} disabled={state === 'busy'} onClick={send}>{x('Отправить на проверку', 'Тексеруге жіберу')}</button>
          </div>
        </div>
      )}
    </section>
  );
}

export function Org() {
  const [sess, setSess] = useState(getSess());
  const [list, setList] = useState<OrgBooking[] | null>(null);
  const load = () => { if (sess) orgBookings(sess.org, sess.code).then(setList).catch(() => setList([])); };
  useEffect(load, [sess?.org]);

  if (!sess) return <Login onIn={(s) => { sessionStorage.setItem('org', JSON.stringify(s)); setSess(s); }} />;
  const counts = (list ?? []).reduce<Record<string, number>>((a, b) => ((a[b.status] = (a[b.status] ?? 0) + 1), a), {});
  return (
    <div class="page stack-lg fade">
      <div class="row">
        <h1 style={{ fontSize: '24px' }}>{tr(orgById(sess.org)!.name)}</h1>
        <span class="sp" />
        <button class="btn sm ghost" onClick={() => { sessionStorage.removeItem('org'); setSess(null); setList(null); }}>{x('Выйти', 'Шығу')}</button>
      </div>
      <div class="facts">
        <div><span class="label">{x('Новые', 'Жаңа')}</span><b>{counts.new ?? 0}</b></div>
        <div><span class="label">{x('Подтверждены', 'Расталған')}</span><b>{counts.confirmed ?? 0}</b></div>
        <div><span class="label">{x('Пришли', 'Келді')}</span><b>{counts.attended ?? 0}</b></div>
        <div><span class="label">{x('Не пришли', 'Келмеді')}</span><b>{counts.no_show ?? 0}</b></div>
      </div>
      <section class="stack-sm">
        <h2>{x('Заявки', 'Өтінімдер')}</h2>
        {list === null ? <p class="muted">…</p> : list.length === 0 ? <p class="muted">{x('Заявок пока нет.', 'Әзірге өтінім жоқ.')}</p>
          : list.map((b) => <Row key={b.code + b.status} b={b} s={sess} onDone={load} />)}
      </section>
      <section class="stack-sm">
        <h2>{x('Новая дата', 'Жаңа күн')}</h2>
        <AddSlot s={sess} />
      </section>
      <ProposeOpp s={sess} />
    </div>
  );
}
