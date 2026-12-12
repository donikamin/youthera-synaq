import { useState } from 'preact/hooks';
import { t, tr, lang, type Key } from '../i18n';
import { ORGS, probeById } from '../data/catalog';
import { answers, slots, go, loadSlots } from '../state';
import { ageMin, type AgeBand } from '../logic/match';
import { allowedForAge } from '../logic/safety';
import { createBooking, myBookings, ApiError } from '../api';
import { fmtDate } from './PathView';

export function Book({ probeId }: { probeId: string }) {
  const found = probeById(probeId);
  const [slotId, setSlotId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [grade, setGrade] = useState<number | ''>('');
  const [age, setAge] = useState<AgeBand | ''>(answers.value?.age ?? '');
  const [parentOk, setParentOk] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (!found) return <p>404</p>;
  const { probe, path } = found;
  const org = ORGS[probe.org];
  const list = slots.value.filter((s) => s.probe_id === probeId && (!age || ageMin(age) >= s.min_age));
  const ageOk = !age || allowedForAge(probe, ageMin(age)).ok;
  const ready = slotId && name.trim().length > 0 && grade && age && parentOk && ageOk && !busy;

  const submit = async () => {
    if (!ready) return;
    setBusy(true); setErr(null);
    try {
      const r = await createBooking({ slotId: slotId!, probeId, name: name.trim(), grade: Number(grade), ageBand: age as string, parentOk, note });
      go('/done/' + r.code);
    } catch (e) {
      const code = e instanceof ApiError ? e.code : 'generic';
      const key = ('err_' + code) as Key;
      setErr(t(['err_slot_full', 'err_too_young', 'err_already_booked', 'err_too_many_active', 'err_parent_consent_required'].includes(key) ? key : 'err_generic'));
      if (code === 'slot_full') loadSlots();
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <a class="small" href={`#/path/${path.id}`}>{t('back')}</a>
      <h1>{t('bookTitle')}</h1>
      <div class="card">
        <h3>{tr(probe.title)}</h3>
        <p class="tiny" style="margin:0">🏢 {tr(org.name)} · {tr(org.address)}</p>
      </div>

      <label class="f">{t('when')}</label>
      {list.length === 0 ? <p class="muted">{t('noSlots')}</p> : (
        <div class="slots" role="radiogroup">
          {list.map((s) => (
            <button class="slot" role="radio" aria-label={fmtDate(s.starts_at)} aria-pressed={slotId === s.id} aria-checked={slotId === s.id} onClick={() => setSlotId(s.id)}>
              <span><b>{fmtDate(s.starts_at)}</b><br /><span class="tiny">{lang.value === 'kk' ? s.place_kk : s.place_ru}</span></span>
              <span class="tiny">{s.duration_min} {lang.value === 'kk' ? 'мин' : 'мин'}</span>
            </button>
          ))}
        </div>
      )}

      <label class="f" for="nm">{t('yourName')}</label>
      <input id="nm" class="in" maxLength={30} autoComplete="given-name" value={name} onInput={(e) => setName((e.target as HTMLInputElement).value)} />

      <div class="row">
        <div>
          <label class="f" for="gr">{t('grade')}</label>
          <select id="gr" class="in" value={grade} onChange={(e) => setGrade(Number((e.target as HTMLSelectElement).value) || '')}>
            <option value="">—</option>
            {[7, 8, 9, 10, 11, 12].map((g) => <option value={g}>{g}</option>)}
          </select>
        </div>
        <div>
          <label class="f" for="ag">{t('qAge')}</label>
          <select id="ag" class="in" value={age} onChange={(e) => { setAge((e.target as HTMLSelectElement).value as AgeBand); setSlotId(null); }}>
            <option value="">—</option>
            <option value="12-13">12–13</option>
            <option value="14-15">14–15</option>
            <option value="16-17">16–17</option>
          </select>
        </div>
      </div>
      {!ageOk && <p class="errbox small" style="margin-top:10px">{t('err_too_young')}</p>}

      <label class="f" for="nt">{t('note')}</label>
      <textarea id="nt" class="in" maxLength={200} value={note} onInput={(e) => setNote((e.target as HTMLTextAreaElement).value)} />

      <label class="check">
        <input type="checkbox" checked={parentOk} onChange={(e) => setParentOk((e.target as HTMLInputElement).checked)} />
        <span>{t('parentOk')}</span>
      </label>

      <p class="note">🛡️ {t('safetyBox')}</p>

      {err && <p class="errbox" role="alert">{err}</p>}
      <button class="btn" style="margin-top:14px" disabled={!ready} onClick={submit}>{busy ? t('sending') : t('send')}</button>
    </>
  );
}

export function Done({ code }: { code: string }) {
  const b = myBookings().find((x) => x.code === code);
  const queued = !!b?.queued;
  const found = b ? probeById(b.probeId) : undefined;
  const slot = b ? slots.value.find((s) => s.id === b.slotId) : undefined;

  // Сообщение для семейного чата: родитель видит, куда и когда идёт ребёнок, и как это проверено
  const msg = [
    lang.value === 'kk' ? 'Сынақ: мамандықты сынап көруге жазылдым' : 'Сынақ: я записался на пробу профессии',
    found ? `📌 ${tr(found.probe.title)}` : '',
    found ? `🏢 ${tr(ORGS[found.probe.org].name)}` : '',
    slot ? `📅 ${fmtDate(slot.starts_at)}, ${lang.value === 'kk' ? slot.place_kk : slot.place_ru}` : '',
    `🔑 ${code}`,
    lang.value === 'kk'
      ? 'Топпен, қоғамдық орында, жауапты ересекпен. Еңбек шарты жоқ.'
      : 'В группе, в публичном месте, с ответственным взрослым. Без трудового договора.',
    location.origin + '/#/my',
  ].filter(Boolean).join('\n');

  return (
    <>
      <h1>{queued ? '⏳' : '✅'} {t('doneTitle')}</h1>
      {queued && <p class="note">{t('queued')}</p>}
      <p>{t('yourCode')}:</p>
      <div class="code">{queued ? '…' : code}</div>
      <p class="small muted" style="margin-top:10px">{t('codeHint')}</p>
      <div class="stack" style="margin-top:16px">
        <a class="btn dark" href={`https://wa.me/?text=${encodeURIComponent(msg)}`} target="_blank" rel="noopener">💬 {t('shareParents')}</a>
        <a class="btn ghost" href="#/my">{t('toMy')}</a>
      </div>
    </>
  );
}
