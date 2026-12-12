import { useState } from 'preact/hooks';
import { x, tr, lang } from '../i18n';
import { oppById, orgById } from '../data/opps';
import { profile, saveProfile, AGES, isMinor, ageMin } from '../profile';
import { slots, go, loadSlots } from '../state';
import { createBooking, myBookings, ApiError } from '../api';
import { fmtDateTime } from '../logic/format';

const ERR: Record<string, [string, string]> = {
  slot_full: ['Мест больше нет. Выбери другую дату.', 'Орын қалмады. Басқа күнді таңда.'],
  too_young: ['На эту дату принимают с более старшего возраста.', 'Бұл күнге үлкенірек жастан қабылдайды.'],
  already_booked: ['Ты уже записан(а) на эту дату.', 'Сен бұл күнге жазылып қойғансың.'],
  too_many_active: ['У тебя уже 3 активные заявки. Дождись ответа или отмени одну.', 'Сенде 3 белсенді өтінім бар. Жауапты күт не біреуін тоқтат.'],
  parent_consent_required: ['До 18 лет нужно согласие родителя.', '18 жасқа дейін ата-ана келісімі керек.'],
  slot_in_past: ['Эта дата уже прошла.', 'Бұл күн өтіп кетті.'],
  name_required: ['Напиши имя, чтобы организация знала, кого ждать.', 'Ұйым кімді күтетінін білуі үшін атыңды жаз.'],
};

export function Book({ slotId }: { slotId: string }) {
  const slot = slots.value.find((s) => s.id === slotId);
  const p = profile.value;
  const [name, setName] = useState(p.name);
  const [parentOk, setParentOk] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (!slot) return <div class="page"><p class="muted">{x('Дата не найдена или уже прошла.', 'Күн табылмады не өтіп кетті.')}</p><a class="link" href="#/feed">{x('В ленту', 'Лентаға')}</a></div>;
  const o = oppById(slot.probe_id)!;
  const org = orgById(o.org)!;
  const minor = isMinor(p.age);
  const ageOk = ageMin(p.age) >= slot.min_age;
  const ready = name.trim().length > 0 && ageOk && (!minor || parentOk) && !busy;

  const submit = async () => {
    if (!ready) return;
    setBusy(true); setErr(null);
    try {
      saveProfile({ name: name.trim() });
      const r = await createBooking({
        slotId, probeId: o.id, name: name.trim(), ageBand: p.age,
        role: p.role === 'employer' ? 'adult' : p.role, parentOk: minor ? parentOk : true, note,
      });
      go('/done/' + r.code);
    } catch (e) {
      const code = e instanceof ApiError ? e.code : 'generic';
      const m = ERR[code];
      setErr(m ? x(m[0], m[1]) : x('Не получилось отправить. Попробуй ещё раз.', 'Жіберу мүмкін болмады. Қайта көр.'));
      if (code === 'slot_full') loadSlots();
    } finally { setBusy(false); }
  };

  return (
    <div class="page stack fade">
      <a class="link small" href={`#/o/${o.id}`}>← {x('Назад', 'Артқа')}</a>
      <h1>{x('Заявка', 'Өтінім')}</h1>
      <div class="card stack-sm">
        <b>{tr(o.title)}</b>
        <span class="small muted">{tr(org.name)}</span>
        <span>📅 {fmtDateTime(slot.starts_at, lang.value)} · {slot.duration_min} {x('мин', 'мин')}</span>
        <span class="small">📍 {lang.value === 'ru' ? slot.place_ru : slot.place_kk}</span>
        {slot.is_demo && <span class="chip warn" style={{ alignSelf: 'flex-start' }}>{x('тестовая дата: организация ещё не подключена', 'сынақ күні: ұйым әлі қосылмаған')}</span>}
      </div>

      <label class="field">
        <span>{x('Имя', 'Атың')}</span>
        <input type="text" maxLength={30} autocomplete="given-name" value={name} onInput={(e) => setName((e.target as HTMLInputElement).value)} />
      </label>
      <p class="small muted">{x('Возраст из профиля: ', 'Профильдегі жас: ')}{tr(AGES.find((a) => a.id === p.age)!.name)}. <a class="link" href="#/start/1">{x('изменить', 'өзгерту')}</a></p>
      {!ageOk && <div class="card bad small">{x(`На эту дату принимают с ${slot.min_age} лет.`, `Бұл күнге ${slot.min_age} жастан қабылдайды.`)}</div>}

      <label class="field">
        <span>{x('Вопрос или комментарий (необязательно)', 'Сұрақ не пікір (міндетті емес)')}</span>
        <textarea maxLength={200} value={note} onInput={(e) => setNote((e.target as HTMLTextAreaElement).value)} />
      </label>

      {minor && (
        <label class="check">
          <input type="checkbox" checked={parentOk} onChange={(e) => setParentOk((e.target as HTMLInputElement).checked)} />
          <span>{x('Родитель знает и согласен, что я пойду', 'Ата-анам біледі және баруыма келісім берді')}</span>
        </label>
      )}
      <p class="small muted">🛡 {x('Для младше 18 только встречи в группе, в публичном месте и без трудового договора. Организация видит только имя, возрастную группу и комментарий.', '18-ге толмағандарға тек топпен, қоғамдық орында және еңбек шартынсыз кездесулер. Ұйым тек атыңды, жас тобыңды және пікіріңді көреді.')}</p>
      {err && <div class="card bad" role="alert">{err}</div>}
      <button class="btn primary block" disabled={!ready} onClick={submit}>{busy ? x('Отправляем…', 'Жіберілуде…') : x('Отправить заявку', 'Өтінімді жіберу')}</button>
    </div>
  );
}

export function Done({ code }: { code: string }) {
  const b = myBookings().find((v) => v.code === code);
  const queued = !!b?.queued;
  const o = b ? oppById(b.probeId) : undefined;
  const slot = b ? slots.value.find((s) => s.id === b.slotId) : undefined;
  const msg = [
    x('Мүмкіндік: я записался(ась)', 'Мүмкіндік: мен жазылдым'),
    o ? `📌 ${tr(o.title)}` : '',
    o ? `🏢 ${tr(orgById(o.org)!.name)}` : '',
    slot ? `📅 ${fmtDateTime(slot.starts_at, lang.value)}, ${lang.value === 'ru' ? slot.place_ru : slot.place_kk}` : '',
    `🔑 ${code}`,
  ].filter(Boolean).join('\n');

  return (
    <div class="page stack fade">
      <div style={{ fontSize: '40px' }} aria-hidden="true">{queued ? '⏳' : '✅'}</div>
      <h1>{queued ? x('Заявка ждёт интернета', 'Өтінім интернетті күтуде') : x('Заявка отправлена', 'Өтінім жіберілді')}</h1>
      <p class="muted">{queued
        ? x('Как только появится связь, она уйдёт сама. Можно закрыть приложение.', 'Байланыс пайда болғанда өзі кетеді. Қосымшаны жабуға болады.')
        : x('Организация подтвердит или ответит сообщением. Статус и ответ увидишь в разделе «Я».', 'Ұйым растайды не хабарламамен жауап береді. Мәртебе мен жауапты «Мен» бөлімінен көресің.')}</p>
      {!queued && <div class="card"><span class="label">{x('Код заявки', 'Өтінім коды')}</span><div class="big" style={{ fontFamily: 'ui-monospace, monospace' }}>{code}</div></div>}
      <a class="btn dark block" href={`https://wa.me/?text=${encodeURIComponent(msg)}`} target="_blank" rel="noopener">💬 {x('Отправить родным в WhatsApp', 'Туыстарға WhatsApp-та жіберу')}</a>
      <a class="btn block" href="#/me">{x('Мои заявки', 'Менің өтінімдерім')}</a>
    </div>
  );
}
