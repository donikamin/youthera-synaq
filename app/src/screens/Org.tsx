import { useEffect, useState } from 'preact/hooks';
import { t, tr, type Key } from '../i18n';
import { ORGS, PATHS, FORMATS, probeById, type OrgId } from '../data/catalog';
import { orgLogin, orgBookings, orgSetStatus, orgAddSlot, type OrgBooking } from '../api';
import { checkSlot } from '../logic/safety';
import { loadSlots } from '../state';
import { fmtDate } from './PathView';

// Код хранится только в sessionStorage вкладки: закрыл вкладку = вышел
const getSess = () => { try { return JSON.parse(sessionStorage.getItem('org') || 'null') as { org: OrgId; code: string } | null; } catch { return null; } };

function Login({ onIn }: { onIn: (org: OrgId, code: string) => void }) {
  const [org, setOrg] = useState<OrgId>('shtk');
  const [code, setCode] = useState('');
  const [err, setErr] = useState(false);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true); setErr(false);
    const ok = await orgLogin(org, code).catch(() => false);
    setBusy(false);
    if (ok) onIn(org, code); else setErr(true);
  };
  return (
    <>
      <h1>{t('orgTitle')}</h1>
      <label class="f" for="o">{t('orgPick')}</label>
      <select id="o" class="in" value={org} onChange={(e) => setOrg((e.target as HTMLSelectElement).value as OrgId)}>
        {Object.values(ORGS).map((o) => <option value={o.id}>{tr(o.name)}</option>)}
      </select>
      <label class="f" for="c">{t('orgCode')}</label>
      <input id="c" class="in" value={code} autoComplete="off" onInput={(e) => setCode((e.target as HTMLInputElement).value)} onKeyDown={(e) => e.key === 'Enter' && submit()} />
      {err && <p class="errbox" style="margin-top:10px">{t('wrongCode')}</p>}
      <button class="btn" style="margin-top:14px" disabled={!code || busy} onClick={submit}>{t('login')}</button>
      <p class="tiny" style="margin-top:12px">{t('testLogin')}</p>
    </>
  );
}

function BookingRow({ b, org, code, onDone }: { b: OrgBooking; org: OrgId; code: string; onDone: () => void }) {
  const [msg, setMsg] = useState(b.org_message ?? '');
  const p = probeById(b.probe_id);
  const set = async (status: string) => { await orgSetStatus(org, code, b.code, status, msg).catch(() => {}); onDone(); };
  return (
    <div class="card">
      <div style="display:flex;justify-content:space-between;gap:8px">
        <b>{b.first_name}, {t('grade')} {b.grade}, {b.age_band}</b>
        <span class={`status s-${b.status}`}>{t(('st_' + b.status) as Key)}</span>
      </div>
      <p class="small" style="margin:6px 0 0">{p ? tr(p.probe.title) : b.probe_id}</p>
      <p class="tiny" style="margin:0">📅 {fmtDate(b.starts_at)} · {b.code}</p>
      {b.note && <p class="small" style="margin:6px 0 0">❓ {b.note}</p>}
      {(b.status === 'new' || b.status === 'confirmed') && (
        <>
          <textarea class="in" style="margin-top:10px;min-height:60px" maxLength={300} placeholder={t('msgPlaceholder')} value={msg} onInput={(e) => setMsg((e.target as HTMLTextAreaElement).value)} />
          <div class="row" style="margin-top:8px">
            {b.status === 'new' && <button class="btn sm ok" onClick={() => set('confirmed')}>{t('confirm')}</button>}
            {b.status === 'new' && <button class="btn sm bad" onClick={() => set('declined')}>{t('decline')}</button>}
            {b.status === 'confirmed' && <button class="btn sm ok" onClick={() => set('attended')}>{t('attended')}</button>}
            {b.status === 'confirmed' && <button class="btn sm ghost" onClick={() => set('no_show')}>{t('noShow')}</button>}
          </div>
        </>
      )}
    </div>
  );
}

function AddSlot({ org, code }: { org: OrgId; code: string }) {
  const probes = PATHS.flatMap((p) => p.probes).filter((p) => p.org === org);
  const [probe, setProbe] = useState(probes[0]?.id ?? '');
  const [when, setWhen] = useState('');
  const [duration, setDuration] = useState(90);
  const [capacity, setCapacity] = useState(6);
  const [minAge, setMinAge] = useState(14);
  const [place, setPlace] = useState(tr(ORGS[org].address));
  const [state, setState] = useState<'idle' | 'ok' | 'err'>('idle');
  if (!probes.length) return null;
  const pr = probes.find((p) => p.id === probe)!;
  // Собственная проверка безопасности: та же функция, что фильтрует пробы для школьника
  const issues = checkSlot({ format: pr.format, minAge, durationMin: duration, capacity, hazard: pr.hazard });
  const save = async () => {
    if (issues.length || !when) return;
    try {
      await orgAddSlot(org, code, { probe, startsAt: new Date(when).toISOString(), duration, capacity, minAge, place });
      setState('ok'); loadSlots();
    } catch { setState('err'); }
  };
  return (
    <div class="card">
      <h3>➕ {t('addSlot')}</h3>
      <label class="f">{t('probe')}</label>
      <select class="in" value={probe} onChange={(e) => setProbe((e.target as HTMLSelectElement).value)}>
        {probes.map((p) => <option value={p.id}>{tr(p.title)} · {tr(FORMATS[p.format].label)}</option>)}
      </select>
      <label class="f">{t('when')}</label>
      <input class="in" type="datetime-local" value={when} onInput={(e) => setWhen((e.target as HTMLInputElement).value)} />
      <div class="row">
        <div><label class="f">{t('duration')}</label><input class="in" type="number" min={30} max={480} step={15} value={duration} onInput={(e) => setDuration(Number((e.target as HTMLInputElement).value))} /></div>
        <div><label class="f">{t('capacity')}</label><input class="in" type="number" min={1} max={30} value={capacity} onInput={(e) => setCapacity(Number((e.target as HTMLInputElement).value))} /></div>
        <div><label class="f">{t('minAge')}</label><input class="in" type="number" min={12} max={17} value={minAge} onInput={(e) => setMinAge(Number((e.target as HTMLInputElement).value))} /></div>
      </div>
      <label class="f">{t('place')}</label>
      <input class="in" value={place} maxLength={200} onInput={(e) => setPlace((e.target as HTMLInputElement).value)} />
      {issues.map((i) => <p class="errbox small" style="margin-top:8px">⚠️ {t(('iss_' + i) as Key)}</p>)}
      {state === 'ok' && <p class="okbox small" style="margin-top:8px">{t('saved')}</p>}
      {state === 'err' && <p class="errbox small" style="margin-top:8px">{t('err_generic')}</p>}
      <button class="btn" style="margin-top:12px" disabled={!!issues.length || !when} onClick={save}>{t('save')}</button>
    </div>
  );
}

export function Org() {
  const [sess, setSess] = useState(getSess());
  const [list, setList] = useState<OrgBooking[] | null>(null);
  const load = () => { if (sess) orgBookings(sess.org, sess.code).then(setList).catch(() => setList([])); };
  useEffect(load, [sess?.org]);

  if (!sess) return <Login onIn={(org, code) => { sessionStorage.setItem('org', JSON.stringify({ org, code })); setSess({ org, code }); }} />;

  const counts = (list ?? []).reduce<Record<string, number>>((a, b) => ((a[b.status] = (a[b.status] ?? 0) + 1), a), {});
  return (
    <>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
        <h1 style="margin-bottom:0">{tr(ORGS[sess.org].name)}</h1>
        <button class="btn sm ghost" onClick={() => { sessionStorage.removeItem('org'); setSess(null); setList(null); }}>{t('logout')}</button>
      </div>
      <div class="chips" style="margin:12px 0">
        {['new', 'confirmed', 'attended'].map((s) => <span class={`status s-${s}`}>{t(('st_' + s) as Key)}: {counts[s] ?? 0}</span>)}
      </div>
      <div class="stack">
        {list === null ? <p>…</p> : list.length === 0 ? <p class="muted">{t('orgEmpty')}</p>
          : list.map((b) => <BookingRow key={b.code + b.status} b={b} org={sess.org} code={sess.code} onDone={load} />)}
      </div>
      <h2>{t('addSlot')}</h2>
      <AddSlot org={sess.org} code={sess.code} />
    </>
  );
}
