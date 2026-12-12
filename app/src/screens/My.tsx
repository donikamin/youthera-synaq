import { useEffect, useState } from 'preact/hooks';
import { t, tr, lang, type Key } from '../i18n';
import { ORGS, probeById } from '../data/catalog';
import {
  myBookings, getBooking, cancelBooking, sendFeedback, sendComplaint, addMyCode, removeMy,
  flushOutbox, logEvent, type BookingStatus, type MyBooking,
} from '../api';
import { fmtDate } from './PathView';

function Item({ b, onChange }: { b: MyBooking; onChange: () => void }) {
  const [st, setSt] = useState<BookingStatus | null | undefined>(undefined);
  const [rating, setRating] = useState(0);
  const [done, setDone] = useState<string | null>(null);

  const load = () => {
    if (b.queued || b.code.startsWith('ERR-')) return;
    getBooking(b.code).then(setSt).catch(() => setSt(undefined));
  };
  useEffect(load, [b.code]);

  const found = probeById(st?.probe_id || b.probeId);
  const status = b.queued ? 'queued' : st?.status ?? '…';

  const cancel = async () => { await cancelBooking(b.code).catch(() => {}); load(); };
  const complain = async () => {
    const body = prompt(t('complainPrompt'));
    if (!body || body.trim().length < 3) return;
    await sendComplaint(b.code, body).then(() => setDone(t('complainSent'))).catch(() => setDone(t('err_generic')));
  };
  const feedback = async (again: boolean) => {
    if (!rating) return;
    await sendFeedback(b.code, rating, again).then(() => { setDone(t('thanks')); load(); }).catch(() => setDone(t('err_generic')));
  };

  return (
    <div class="card">
      <div style="display:flex;justify-content:space-between;gap:8px;align-items:center">
        <b style="font-family:ui-monospace,monospace">{b.queued ? '⏳' : b.code}</b>
        <span class={`status s-${status}`}>{status in { new: 1, confirmed: 1, declined: 1, attended: 1, no_show: 1, cancelled: 1, queued: 1 } ? t(('st_' + status) as Key) : status}</span>
      </div>
      {found && <h3 style="margin-top:8px">{tr(found.probe.title)}</h3>}
      {found && <p class="tiny" style="margin:0">🏢 {tr(ORGS[found.probe.org].name)}</p>}
      {st && <p class="small" style="margin:6px 0 0">📅 {fmtDate(st.starts_at)} · {lang.value === 'kk' ? st.place_kk : st.place_ru}</p>}
      {st?.org_message && <p class="okbox small" style="margin-top:8px">💬 {t('orgSays')}: {st.org_message}</p>}
      {b.code.startsWith('ERR-') && <p class="errbox small">{t('err_generic')}</p>}

      {st && (st.status === 'confirmed' || st.status === 'attended') && !st.has_feedback && !done && (
        <div style="margin-top:12px">
          <p class="small" style="margin:0 0 4px"><b>{t('feedbackQ')}</b></p>
          <div class="stars">{[1, 2, 3, 4, 5].map((n) => <button aria-label={String(n)} aria-pressed={rating >= n} onClick={() => setRating(n)}>⭐</button>)}</div>
          <div class="row" style="margin-top:8px">
            <button class="btn sm ok" disabled={!rating} onClick={() => feedback(true)}>{t('again')}</button>
            <button class="btn sm ghost" disabled={!rating} onClick={() => feedback(false)}>{t('notAgain')}</button>
          </div>
        </div>
      )}
      {done && <p class="okbox small" style="margin-top:8px">{done}</p>}

      <div class="row" style="margin-top:12px">
        {st && (st.status === 'new' || st.status === 'confirmed') && <button class="btn sm ghost" onClick={cancel}>{t('cancel')}</button>}
        {st && <button class="btn sm bad" onClick={complain}>⚠️ {t('complain')}</button>}
        {(!st || st.status === 'cancelled' || st.status === 'declined') && !b.queued && (
          <button class="btn sm ghost" onClick={() => { removeMy(b.code); onChange(); }}>✕</button>
        )}
      </div>
    </div>
  );
}

export function My() {
  const [list, setList] = useState<MyBooking[]>(myBookings());
  const [code, setCode] = useState('');
  const refresh = () => setList([...myBookings()]);

  useEffect(() => {
    logEvent('status_viewed');
    flushOutbox().then((n) => { if (n) refresh(); });
  }, []);

  const add = () => {
    const c = code.trim().toUpperCase();
    if (!/^SH-[A-Z0-9]{5}$/.test(c)) return;
    addMyCode(c); setCode(''); refresh();
  };

  return (
    <>
      <h1>{t('myTitle')}</h1>
      <div class="row">
        <input class="in" style="flex:2" placeholder={t('enterCode')} value={code} maxLength={8}
          onInput={(e) => setCode((e.target as HTMLInputElement).value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
        <button class="btn sm" onClick={add}>{t('add')}</button>
      </div>
      <div class="stack" style="margin-top:14px" key={list.length}>
        {list.length === 0 ? <p class="muted">{t('none')}</p> : list.map((b) => <Item key={b.code} b={b} onChange={refresh} />)}
      </div>
      {list.length === 0 && <a class="btn" style="margin-top:12px" href="#/quiz">{t('start')}</a>}
      {list.length > 0 && <button class="btn ghost sm" style="margin-top:14px" onClick={() => location.reload()}>↻ {t('refresh')}</button>}
    </>
  );
}
