import { useEffect, useState } from 'preact/hooks';
import { x, tr, lang } from '../i18n';
import { profile, saved, clearProfile, ROLES, AGES, PLANS, INTERESTS, EXPERIENCE } from '../profile';
import { oppById, orgById } from '../data/opps';
import { placeById } from '../data/region';
import { scoreOpp } from '../logic/rank';
import { fmtDateTime } from '../logic/format';
import {
  myBookings, getBooking, cancelBooking, sendFeedback, sendComplaint, removeMy, flushOutbox, logEvent,
  type BookingStatus, type MyBooking,
} from '../api';
import { OppCard } from '../ui';
import { go, say } from '../state';
import { acct, register, logout, deleteAccount } from '../account';
import { useMyLocation, forgetLocation } from '../geo';

const STATUS: Record<string, [string, string]> = {
  new: ['ждёт ответа', 'жауап күтуде'],
  confirmed: ['подтверждено', 'расталды'],
  declined: ['отклонено', 'қабылданбады'],
  attended: ['был(а) на встрече', 'кездесуде болды'],
  no_show: ['не пришёл(ла)', 'келмеді'],
  cancelled: ['отменено', 'тоқтатылды'],
  queued: ['ждёт интернета', 'интернетті күтуде'],
};

export function Me() {
  const p = profile.value;
  const [list, setList] = useState<MyBooking[]>(myBookings());
  const refresh = () => setList([...myBookings()]);
  useEffect(() => { logEvent('status_viewed'); flushOutbox().then((n) => { if (n) refresh(); }); }, []);

  const place = placeById(p.place);
  const savedOpps = saved.value.map((id) => oppById(id)).filter(Boolean);

  return (
    <div class="page stack-lg fade">
      <section class="stack">
        <h1>{x('Мой аккаунт', 'Менің аккаунтым')}</h1>
        {p.done ? (
          <div class="card stack-sm">
            <div class="row"><b>{p.name || x('Без имени', 'Атсыз')}</b><span class="sp" /><a class="link small" href="#/start/0">{x('Изменить', 'Өзгерту')}</a></div>
            <span class="small">{tr(ROLES.find((r) => r.id === p.role)!.name)} · {tr(AGES.find((a) => a.id === p.age)!.name)} · {p.placeOther || (place ? tr(place.name) : '')}</span>
            <span class="small muted">{tr(PLANS.find((v) => v.id === p.plan)!.name)} · {tr(EXPERIENCE.find((e) => e.id === p.experience)!.name)}</span>
            <div class="row wrap">{INTERESTS.filter((i) => p.interests.includes(i.id)).map((i) => <span class="chip">{i.icon} {tr(i.name)}</span>)}</div>
            {(p.interestsOther || p.hobbies || p.skills) && <p class="small muted">{[p.interestsOther, p.hobbies, p.skills].filter(Boolean).join(' · ')}</p>}
          </div>
        ) : (
          <div class="card stack-sm">
            <p>{x('Профиль не заполнен. Он нужен, чтобы подобрать возможности под тебя.', 'Профиль толтырылмаған. Ол саған лайық мүмкіндіктерді таңдау үшін керек.')}</p>
            <a class="btn primary" href="#/start/0">{x('Заполнить за 2 минуты', '2 минутта толтыру')}</a>
          </div>
        )}
      </section>

      <section class="card acct stack">
        <div class="row">
          <span class="avatar big" aria-hidden="true">{(p.name || '?').slice(0, 1).toUpperCase()}</span>
          <span class="stack-sm" style={{ flex: 1, gap: '2px' }}>
            <b style={{ fontSize: '18px' }}>{p.name || x('Без имени', 'Атсыз')}</b>
            <span class="small muted">{acct.value ? x('Аккаунт создан', 'Аккаунт ашылды') : x('Аккаунта пока нет', 'Аккаунт әлі жоқ')}</span>
          </span>
        </div>
        {acct.value ? (
          <>
            <div class="codebox">
              <span class="label">{x('Твой код входа', 'Кіру кодың')}</span>
              <b class="code">{acct.value}</b>
              <button class="btn sm dark" onClick={() => navigator.clipboard?.writeText(acct.value).then(() => say(x('Код скопирован', 'Код көшірілді')))}>📋 {x('Скопировать', 'Көшіру')}</button>
            </div>
            <span class="small muted">{x('Запиши или сфотографируй код. С ним войдёшь с любого телефона: вернутся профиль и сохранённое. Почту и телефон мы не храним.', 'Кодты жазып ал не суретке түсір. Онымен кез келген телефоннан кіресің: профиль мен сақталғандар қайтады. Пошта мен телефонды сақтамаймыз.')}</span>
            <div class="row wrap">
              <button class="btn sm ghost" onClick={() => { logout(); say(x('Вышли из аккаунта', 'Аккаунттан шықтың')); }}>{x('Выйти', 'Шығу')}</button>
              <button class="btn sm ghost" onClick={async () => { if (confirm(x('Удалить аккаунт с сервера? Код перестанет работать.', 'Аккаунтты серверден өшіру керек пе? Код жұмыс істемей қалады.'))) { await deleteAccount(); say(x('Аккаунт удалён', 'Аккаунт өшірілді')); } }}>{x('Удалить аккаунт', 'Аккаунтты өшіру')}</button>
            </div>
          </>
        ) : (
          <>
            <span class="small muted">{x('Создай аккаунт: получишь код и сможешь войти с другого телефона. Нужны только имя и ответы на вопросы.', 'Аккаунт аш: код аласың және басқа телефоннан кіре аласың. Тек атың мен жауаптарың керек.')}</span>
            <div class="row wrap">
              <button class="btn primary" onClick={async () => { const c = await register(); say(c ? x('Аккаунт создан', 'Аккаунт ашылды') : x('Нет связи, попробуй позже', 'Байланыс жоқ, кейінірек көр')); }}>{x('Создать аккаунт', 'Аккаунт ашу')}</button>
              <a class="btn ghost" href="#/">{x('Войти по коду', 'Кодпен кіру')}</a>
            </div>
          </>
        )}
        <div class="row wrap">
          {p.geo
            ? <button class="btn sm ghost" onClick={forgetLocation}>📍 {x('Убрать мою точку', 'Нүктемді өшіру')}</button>
            : <button class="btn sm ghost" onClick={() => useMyLocation()}>📍 {x('Считать расстояния от меня', 'Қашықтықты менен есептеу')}</button>}
        </div>
      </section>

      <section class="stack-sm">
        <h2>{x('Мои заявки', 'Менің өтінімдерім')}</h2>
        {list.length === 0 && <p class="muted small">{x('Пока нет заявок. Записаться можно в карточке возможности.', 'Әзірге өтінім жоқ. Мүмкіндік карточкасында жазылуға болады.')}</p>}
        {list.map((b) => <Item key={b.code} b={b} onChange={refresh} />)}
      </section>

      <section class="stack-sm">
        <h2>{x('Сохранённое', 'Сақталғандар')}</h2>
        {savedOpps.length === 0 && <p class="muted small">{x('Нажми ☆ в карточке, чтобы не потерять.', 'Жоғалтпау үшін карточкадағы ☆ бас.')}</p>}
        {savedOpps.map((o) => <OppCard s={scoreOpp(o!, p)} compact />)}
      </section>

      <section class="card soft stack-sm">
        <h3>{x('Мои данные', 'Менің деректерім')}</h3>
        <p class="small">{x('Профиль, интересы и сохранённое лежат только в этом телефоне. На сервер уходит лишь заявка: имя, возрастная группа и комментарий. Через 60 дней после встречи имя и комментарий стираются.', 'Профиль, қызығушылықтар мен сақталғандар тек осы телефонда. Серверге тек өтінім кетеді: атың, жас тобың және пікірің. Кездесуден 60 күн өткен соң аты мен пікірі өшіріледі.')}</p>
        <button class="btn sm ghost" onClick={() => { if (confirm(x('Удалить профиль и сохранённое с этого телефона?', 'Профиль мен сақталғандарды осы телефоннан өшіру керек пе?'))) { clearProfile(); say(x('Удалено', 'Өшірілді')); go('/'); } }}>
          {x('Удалить мои данные с телефона', 'Деректерімді телефоннан өшіру')}
        </button>
      </section>

      <section class="card stack-sm">
        <h3>{x('Помоги проекту: 8 вопросов', 'Жобаға көмектес: 8 сұрақ')}</h3>
        <p class="small">{x('Анонимно, 2 минуты. Из ответов видно, что мешает молодёжи области находить возможности.', 'Аноним, 2 минут. Жауаптардан облыс жастарына мүмкіндік табуға не кедергі екені көрінеді.')}</p>
        <a class="btn sm primary" href="#/survey">{x('Пройти опрос', 'Сауалнамадан өту')}</a>
      </section>

      <section class="row wrap">
        <a class="link small" href="#/org">{x('Кабинет организации', 'Ұйым кабинеті')}</a>
        <a class="link small" href="#/safety">{x('Безопасность', 'Қауіпсіздік')}</a>
        <a class="link small" href="#/metrics">{x('Метрика проекта', 'Жоба метрикасы')}</a>
      </section>
    </div>
  );
}

function Item({ b, onChange }: { b: MyBooking; onChange: () => void }) {
  const [st, setSt] = useState<BookingStatus | null | undefined>(undefined);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [done, setDone] = useState<string | null>(null);
  const load = () => { if (!b.queued && !b.code.startsWith('ERR-')) getBooking(b.code).then(setSt).catch(() => setSt(undefined)); };
  useEffect(load, [b.code]);

  const o = oppById(st?.probe_id || b.probeId);
  const status = b.queued ? 'queued' : st?.status ?? '';
  const label = STATUS[status];

  const feedback = async (again: boolean) => {
    if (!rating) return;
    await sendFeedback(b.code, rating, again, comment)
      .then(() => { setDone(x('Спасибо! Отзыв появится в карточке.', 'Рақмет! Пікір карточкада шығады.')); load(); })
      .catch(() => setDone(x('Не получилось отправить.', 'Жіберу мүмкін болмады.')));
  };
  const complain = async () => {
    const body = prompt(x('Что случилось? Мы передадим жалобу команде проекта.', 'Не болды? Шағымды жоба командасына жеткіземіз.'));
    if (!body || body.trim().length < 3) return;
    await sendComplaint(b.code, body).then(() => say(x('Жалоба отправлена', 'Шағым жіберілді'))).catch(() => say(x('Не отправилось', 'Жіберілмеді')));
  };

  return (
    <div class="card stack-sm">
      <div class="row">
        <b style={{ fontFamily: 'ui-monospace, monospace' }}>{b.queued ? '⏳' : b.code}</b>
        <span class="sp" />
        {label && <span class={`status st-${status}`}>{x(label[0], label[1])}</span>}
      </div>
      {o && <a class="link" href={`#/o/${o.id}`}>{tr(o.title)}</a>}
      {o && <span class="small muted">{tr(orgById(o.org)!.name)}</span>}
      {st && <span class="small">📅 {fmtDateTime(st.starts_at, lang.value)} · {lang.value === 'ru' ? st.place_ru : st.place_kk}</span>}
      {st?.org_message && <div class="card accent small">💬 {x('Ответ организации: ', 'Ұйым жауабы: ')}{st.org_message}</div>}
      {b.code.startsWith('ERR-') && <div class="card bad small">{x('Сервер не принял заявку: ', 'Сервер өтінімді қабылдамады: ')}{b.code.slice(4)}</div>}

      {st && st.status === 'attended' && !st.has_feedback && !done && (
        <div class="stack-sm">
          <b class="small">{x('Как всё прошло?', 'Қалай өтті?')}</b>
          <div class="row">{[1, 2, 3, 4, 5].map((n) => (
            <button class="iconbtn" aria-label={`${n}`} aria-pressed={rating >= n} onClick={() => setRating(n)} style={{ color: rating >= n ? '#b98200' : '#bbb' }}>★</button>
          ))}</div>
          <textarea maxLength={300} value={comment} onInput={(e) => setComment((e.target as HTMLTextAreaElement).value)} placeholder={x('Пара слов для тех, кто пойдёт после тебя', 'Сенен кейін баратындарға бірер сөз')} />
          <div class="row">
            <button class="btn sm primary" disabled={!rating} onClick={() => feedback(true)}>{x('Пошёл бы ещё', 'Тағы барар едім')}</button>
            <button class="btn sm ghost" disabled={!rating} onClick={() => feedback(false)}>{x('Больше не пойду', 'Енді бармаймын')}</button>
          </div>
        </div>
      )}
      {done && <div class="card accent small">{done}</div>}

      <div class="row wrap">
        {st && (st.status === 'new' || st.status === 'confirmed') && <button class="btn sm ghost" onClick={async () => { await cancelBooking(b.code).catch(() => {}); load(); }}>{x('Отменить', 'Тоқтату')}</button>}
        {st && <button class="btn sm ghost" onClick={complain}>⚠ {x('Пожаловаться', 'Шағымдану')}</button>}
        {(!st || st.status === 'cancelled' || st.status === 'declined') && !b.queued && <button class="btn sm ghost" onClick={() => { removeMy(b.code); onChange(); }}>✕ {x('Убрать', 'Алып тастау')}</button>}
      </div>
    </div>
  );
}
