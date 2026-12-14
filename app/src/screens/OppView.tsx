import { useEffect, useState } from 'preact/hooks';
import { x, tr, lang } from '../i18n';
import { oppById, orgById, typeById, type Contact } from '../data/opps';
import { placeById } from '../data/region';
import { profile, saved, toggleSaved, ageMin } from '../profile';
import { slotsFor, slotsLoaded, say } from '../state';
import { getReviews, logEvent, type Review } from '../api';
import { buildMessage, igDirect, waShare, waTo, tgShare, mailto, yandexPanorama, twoGisRoute } from '../logic/template';
import { LeafMap } from '../LeafMap';
import { scoreOpp } from '../logic/rank';
import { eligible } from '../logic/safety';
import { fmtDateTime } from '../logic/format';
import { icsFor, downloadIcs } from '../logic/share';
import { reasonText, blockText, Stars, distLine, dateLabel, whyText } from '../ui';

const APP_URL = 'https://mumkindik-pavlodar.vercel.app';

export function OppView({ id }: { id: string }) {
  const o = oppById(id);
  // Сначала «Айналаны көру»: как место выглядит с улицы. Карта вторая и без рекламы.
  const [view, setView] = useState<'map' | 'pano' | 'sat'>('pano');
  const [panoReady, setPanoReady] = useState(false);
  const [msg, setMsg] = useState('');
  const [reviews, setReviews] = useState<Review[] | null>(null);

  useEffect(() => {
    if (!o) return;
    logEvent('opp_opened', o.id);
    setMsg(buildMessage(o, profile.value, lang.value));
    getReviews(o.id).then(setReviews);
  }, [id, lang.value]);
  useEffect(() => { setView('pano'); }, [id]);

  if (!o) return <div class="page"><p>{x('Не нашли такую возможность.', 'Мұндай мүмкіндік табылмады.')}</p><a class="link" href="#/feed">{x('В ленту', 'Лентаға')}</a></div>;

  const org = orgById(o.org)!;
  const t = typeById(o.type);
  const place = placeById(org.place);
  const p = profile.value;
  const s = scoreOpp(o, p);
  const block = p.done ? eligible(o, p) : null;
  const mySlots = slotsFor(o.id).filter((sl) => sl.min_age <= ageMin(p.age));
  const isSaved = saved.value.includes(o.id);
  const dl = dateLabel(o);
  const igCode = (o.post ?? (o.source.url.includes('instagram.com') ? o.source.url : '')).match(/instagram\.com\/((?:p|reel)\/[A-Za-z0-9_-]+)/)?.[1] ?? null;

  const contact = (kind: string) => {
    logEvent('contact_opened', o.id);
    // В Instagram нельзя передать текст ссылкой: копируем его заранее, чтобы осталось нажать «Вставить»
    if (kind === 'instagram') navigator.clipboard?.writeText(msg).then(() => say(x('Текст скопирован: вставь его в Instagram', 'Мәтін көшірілді: Instagram-ға қой'))).catch(() => {});
  };
  // Мобильный номер (+7 7xx) почти всегда есть в WhatsApp: открываем чат сразу с организацией
  const phone = org.contacts.find((c): c is Extract<Contact, { kind: 'phone' }> => c.kind === 'phone')?.tel ?? null;
  const waPhone = org.contacts.find((c): c is Extract<Contact, { kind: 'phone' }> => c.kind === 'phone' && /^\+77\d{9}$/.test(c.tel) && !/^\+771/.test(c.tel))?.tel ?? null;
  const copy = async () => {
    try { await navigator.clipboard.writeText(msg); say(x('Текст скопирован', 'Мәтін көшірілді')); }
    catch { say(x('Выдели текст и скопируй вручную', 'Мәтінді белгілеп, қолмен көшір')); }
    logEvent('template_copied', o.id);
  };
  const share = async () => {
    if (navigator.share) {
      try { await navigator.share({ text: msg }); logEvent('contact_opened', o.id); } catch { /* закрыли */ }
    } else copy();
  };

  const link = `${location.origin}/app.html#/o/${o.id}`;
  const friendMsg = x(
    `Пойдём вместе? «${tr(o.title)}», ${tr(org.name)}. ${dl ?? tr(o.when)}. ${tr(o.cost)}. Подробно: ${link}`,
    `Бірге барамыз ба? «${tr(o.title)}», ${tr(org.name)}. ${dl ?? tr(o.when)}. ${tr(o.cost)}. Толығырақ: ${link}`);
  const ics = icsFor(o, tr(o.title), `${tr(org.name)}, ${tr(org.address)}`, tr(o.when), link);
  const invite = async () => {
    logEvent('friend_invite', o.id);
    if (navigator.share) { try { await navigator.share({ text: friendMsg }); } catch { /* закрыли */ } }
    else window.open(waShare(friendMsg), '_blank', 'noopener');
  };

  return (
    <div class="page stack-lg fade">
      <a class="link small" href="#/feed">← {x('Лента', 'Лента')}</a>

      <section class="hero-o stack">
        <div class={`cover c-${o.type}`} aria-hidden="true">
          <span class="cover-ic">{t.icon}</span>
          <span class="cover-org">{tr(org.name)}</span>
          <span class="cover-place">📍 {place ? tr(place.name) : tr(org.address)}</span>
        </div>
        <div class="row wrap">
          <span class="chip">{t.icon} {tr(t.name)}</span>
          {s.reasons.filter((r) => r.k === 'interest' || r.k === 'goal').slice(0, 2).map((r) => <span class="chip green">{reasonText(r)}</span>)}
        </div>
        <h1 style={{ fontSize: '26px' }}>{tr(o.title)}</h1>
        <p>{tr(o.summary)}</p>
        <p class="small muted">{tr(org.name)}</p>
        {p.done && s.reasons.length > 0 && <p class="why-line">{whyText(s, p)}</p>}
        <div class="row">
          <button class="btn primary sm" onClick={() => document.getElementById('write')?.scrollIntoView({ behavior: 'smooth' })}>{x('Написать им', 'Оларға жазу')}</button>
          <button class="btn sm ghost" aria-pressed={isSaved} onClick={() => { toggleSaved(o.id); say(isSaved ? x('Убрано из сохранённых', 'Сақталғаннан алынды') : x('Сохранено', 'Сақталды')); }}>
            {isSaved ? '★ ' + x('Сохранено', 'Сақталған') : '☆ ' + x('Сохранить', 'Сақтау')}
          </button>
        </div>
      </section>

      {block && <div class="card warn">{x('Тебе это пока не подходит: ', 'Бұл саған әзірге сай емес: ')}{blockText(block)}.</div>}

      <section class="key stack-sm" aria-label={x('Главное', 'Ең бастысы')}>
        <div class="key-row"><span class="label">🗓 {x('Когда', 'Қашан')}</span>
          <span>{dl && <b class="big">{dl}</b>}<span class={dl ? 'small' : ''}>{dl ? tr(o.when) : <b class="big">{tr(o.when)}</b>}</span></span></div>
        <div class="key-row"><span class="label">📍 {x('Где', 'Қайда')}</span>
          <span><b>{tr(org.address)}</b>{place ? <span class="small muted"> · {tr(place.name)}</span> : null}
            {s.km !== null && s.exact && <span class="small" style={{ display: 'block' }}>{distLine(s.km, true)}</span>}
            {org.everywhere && <span class="small" style={{ display: 'block' }}>{x('Иди в отделение в своём городе или районе. На карте показан центр Павлодара.', 'Өз қалаңдағы не ауданыңдағы бөлімшеге бар. Картада Павлодар орталығы көрсетілген.')}</span>}
            {org.approx && <span class="small muted" style={{ display: 'block' }}>{x('Точка на карте примерная: точный вход уточни по телефону или в 2ГИС.', 'Картадағы нүкте шамамен: нақты кіре берісті телефон не 2ГИС арқылы нақтыла.')}</span>}</span></div>
        <div class="key-row"><span class="label">⏱ {x('Сколько длится', 'Ұзақтығы')}</span><span>{tr(o.duration)}</span></div>
        <div class="key-row"><span class="label">₸ {x('Стоимость', 'Бағасы')}</span><span>{tr(o.cost)}{o.money && <b style={{ display: 'block' }}>{tr(o.money)}</b>}</span></div>
        <div class="key-row"><span class="label">👤 {x('Возраст', 'Жасы')}</span><span>{o.maxAge ? `${o.minAge}–${o.maxAge}` : `${o.minAge}+`}</span></div>
        <div class="row wrap">
          <button class="btn sm" onClick={invite}>👋 {x('Позвать друга', 'Досыңды шақыру')}</button>
          {ics && <button class="btn sm" onClick={() => { downloadIcs(ics, o.id); logEvent('calendar_added', o.id); say(x('Файл календаря скачан: открой его', 'Күнтізбе файлы жүктелді: оны аш')); }}>🗓 {x('В календарь', 'Күнтізбеге')}</button>}
        </div>
        <p class="small muted">{x('Одному идти неловко? Позови друга: ему придёт ссылка с датой и адресом.', 'Жалғыз бару ыңғайсыз ба? Досыңды шақыр: оған күні мен мекенжайы бар сілтеме барады.')}</p>
      </section>

      <section class="stack-sm">
        <h2>{x('Как выглядит место', 'Қалай көрінеді')}</h2>
        <div class="seg" role="group" aria-label={x('Панорама и карта', 'Панорама және карта')}>
          <button aria-pressed={view === 'pano'} onClick={() => { setView('pano'); logEvent('panorama_opened', o.id); }}>👀 {x('Айналаны көру', 'Айналаны көру')}</button>
          <button aria-pressed={view === 'sat'} onClick={() => { setView('sat'); logEvent('map_opened', o.id); }}>🛰 {x('Сверху', 'Жоғарыдан')}</button>
          <button aria-pressed={view === 'map'} onClick={() => { setView('map'); logEvent('map_opened', o.id); }}>🗺 {x('Карта', 'Карта')}</button>
        </div>
        <div class="mapbox">
          {view === 'pano' && (
            <>
              <iframe title={x('Панорама улицы', 'Көше панорамасы')} src={yandexPanorama(org.lat, org.lon)} allowFullScreen referrerpolicy="no-referrer-when-downgrade" onLoad={() => setTimeout(() => setPanoReady(true), 2500)} />
              {!panoReady && <div class="pano-wait"><span class="spin" aria-hidden="true" />{x('Загружаем панораму улицы… обычно 5–10 секунд', 'Көше панорамасы жүктелуде… әдетте 5–10 секунд')}</div>}
            </>
          )}
          {view === 'sat' && <LeafMap sat pins={[{ lat: org.lat, lon: org.lon, label: tr(org.name), sub: tr(org.address), icon: typeById(o.type).icon }]} zoom={18} height={300} />}
          {view === 'map' && <LeafMap pins={[{ lat: org.lat, lon: org.lon, label: tr(org.name), sub: tr(org.address), icon: typeById(o.type).icon }]} me={p.geo} zoom={16} height={320} />}
        </div>
        {view === 'pano' && <p class="small muted">{x('Тяни картинку пальцем, чтобы осмотреться; стрелки ведут по улице. Не грузится? ', 'Айналаны көру үшін суретті саусақпен тарт; көрсеткілер көшемен апарады. Жүктелмей ме? ')}
          <a class="link" href={`https://yandex.kz/maps/?l=stv%2Csta&ll=${org.lon}%2C${org.lat}&z=17&panorama%5Bpoint%5D=${org.lon}%2C${org.lat}`} target="_blank" rel="noopener">{x('Открыть в Яндекс Картах', 'Яндекс Картада ашу')}</a></p>}
        {view === 'sat' && <p class="small muted">{x('Снимок со спутника: видно здание, двор и вход с улицы.', 'Жер серігінен түсірілген сурет: ғимарат, аула және кіреберіс көрінеді.')}</p>}
        <a class="link small" href={twoGisRoute(org.lat, org.lon)} target="_blank" rel="noopener" onClick={() => contact('2gis')}>{x('Построить маршрут в 2ГИС', '2ГИС-те бағыт құру')}</a>
      </section>

      {igCode && (
        <section class="stack-sm">
          <h2>{x('Как это выглядит: пост организации', 'Қалай көрінеді: ұйымның жазбасы')}</h2>
          <div class="igpost"><iframe title={x('Пост в Instagram', 'Instagram жазбасы')} src={`https://www.instagram.com/${igCode}/embed/captioned/`} loading="lazy" scrolling="no" /></div>
        </section>
      )}

      <section class="stack-sm">
        <h2>{x('Что будешь делать', 'Не істейсің')}</h2>
        <ul class="list">{o.doWhat.map((d) => <li>{tr(d)}</li>)}</ul>
      </section>

      {o.gain && o.gain.length > 0 && (
        <section class="stack-sm">
          <h2>{x('Что получишь', 'Не аласың')}</h2>
          <ul class="list gain">{o.gain.map((d) => <li>{tr(d)}</li>)}</ul>
        </section>
      )}

      <section class="stack-sm">
        <h2>{x('Как попасть: по шагам', 'Қалай бару: қадамдап')}</h2>
        <ol class="steps">{o.steps.map((d) => <li>{tr(d)}</li>)}</ol>
      </section>

      <section class="stack-sm">
        <h2>{x('Что взять и что нужно', 'Не алу және не керек')}</h2>
        <ul class="list">{o.needs.map((d) => <li>{tr(d)}</li>)}</ul>
      </section>

      <section class="stack-sm" id="write">
        <h2>{x('Написать организации', 'Ұйымға жазу')}</h2>
        <p class="small muted">{x('Мы собрали сообщение из твоего профиля. Поправь, если нужно, и отправь удобным способом.', 'Хабарламаны профиліңнен құрастырдық. Қажет болса түзетіп, ыңғайлы жолмен жібер.')}</p>
        <textarea class="msg" value={msg} onInput={(e) => setMsg((e.target as HTMLTextAreaElement).value)} aria-label={x('Текст сообщения', 'Хабарлама мәтіні')} />
        <div class="contacts">
          <button class="btn dark" onClick={copy}>📋 {x('Скопировать', 'Көшіру')}</button>
          {waPhone
            ? <a class="btn wa" href={waTo(waPhone, msg)} target="_blank" rel="noopener" onClick={() => contact('wa')}>WhatsApp {x('организации', 'ұйымға')}</a>
            : <a class="btn wa" href={waShare(msg)} target="_blank" rel="noopener" onClick={() => contact('wa')}>WhatsApp</a>}
          {org.contacts.map((c) => <ContactBtn c={c} msg={msg} title={tr(o.title)} onOpen={() => contact(c.kind)} />)}
          <a class="btn" href={tgShare(msg, APP_URL)} target="_blank" rel="noopener" onClick={() => contact('tg')}>Telegram</a>
          {'share' in navigator && <button class="btn" onClick={share}>↗ {x('Ещё', 'Тағы')}</button>}
        </div>
        <p class="small muted">{!org.contacts.some((c) => c.kind === 'instagram')
          ? x('WhatsApp откроется с готовым текстом. Можно и позвонить: номер выше.', 'WhatsApp дайын мәтінмен ашылады. Қоңырау шалуға да болады: нөмір жоғарыда.')
          : waPhone
          ? x('WhatsApp откроет чат с номером организации, текст уже вставлен. Instagram откроет страницу организации: нажми «Сообщение» и вставь текст, мы его уже скопировали.', 'WhatsApp ұйым нөмірімен чатты ашады, мәтін дайын. Instagram ұйым парақшасын ашады: «Хабарлама» басып, мәтінді қой, біз оны көшірдік.')
          : x('WhatsApp и Telegram откроются с готовым текстом: выбери чат. Instagram откроет страницу организации: нажми «Сообщение» и вставь текст, мы его уже скопировали.', 'WhatsApp пен Telegram дайын мәтінмен ашылады: чатты таңда. Instagram ұйым парақшасын ашады: «Хабарлама» басып, мәтінді қой, біз оны көшірдік.')}</p>
        {/* Из интервью №1 (docs/interviews.md): «писал, но не ответили». Говорим заранее, что делать дальше. */}
        <div class="card soft stack-sm noreply">
          <b>{x('Не ответили за 2 рабочих дня?', '2 жұмыс күнінде жауап бермеді ме?')}</b>
          <p class="small">{x('Так бывает: сообщения в Instagram и WhatsApp теряются. Это не значит, что тебя не ждут.', 'Бұл болады: Instagram мен WhatsApp хабарламалары жоғалады. Бұл сені күтпейді деген сөз емес.')}</p>
          <ol class="small list">
            {phone ? <li>{x('Позвони в рабочее время: ', 'Жұмыс уақытында қоңырау шал: ')}<a class="link" href={`tel:${phone}`}>{phone}</a></li> : null}
            <li>{x('Напиши ещё раз другим способом: если писал(а) в Instagram, теперь в WhatsApp, и наоборот.', 'Басқа жолмен тағы жаз: Instagram-ға жазсаң, енді WhatsApp-қа, және керісінше.')}</li>
            <li>{x('Приходи сам(а) в часы работы по адресу выше, лучше с другом.', 'Жоғарыдағы мекенжайға жұмыс уақытында өзің бар, досыңмен барған жақсы.')}</li>
            <li><a class="link" href="#/feed">{x('Посмотри похожие места в ленте', 'Лентадан ұқсас орындарды қара')}</a></li>
          </ol>
        </div>
      </section>

      {o.bookable && (
        <section class="stack-sm">
          <h2>{x('Записаться через Мүмкіндік', 'Мүмкіндік арқылы жазылу')}</h2>
          {!slotsLoaded.value && <p class="muted small">{x('Загружаем даты…', 'Күндер жүктелуде…')}</p>}
          {slotsLoaded.value && !mySlots.length && <p class="muted small">{x('Свободных дат сейчас нет. Сохрани: появятся в ленте «Скоро».', 'Қазір бос күн жоқ. Сақтап қой: «Жақында» лентасында шығады.')}</p>}
          {mySlots.length > 0 && (
            <div class="card">
              {mySlots.map((sl) => (
                <div class="slot">
                  <div class="stack-sm" style={{ flex: 1 }}>
                    <b>{fmtDateTime(sl.starts_at, lang.value)}</b>
                    <span class="small muted">{lang.value === 'ru' ? sl.place_ru : sl.place_kk}</span>
                    {sl.is_demo && <span class="chip warn" style={{ alignSelf: 'flex-start' }}>{x('тестовая дата: организация ещё не подключена', 'сынақ күні: ұйым әлі қосылмаған')}</span>}
                  </div>
                  <a class="btn primary sm" href={`#/book/${sl.id}`}>{x('Записаться', 'Жазылу')}</a>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <section class="stack-sm">
        <h2>{x('Отзывы', 'Пікірлер')}</h2>
        {reviews === null && <p class="muted small">…</p>}
        {reviews && !reviews.length && <p class="muted small">{x('Отзывов пока нет. Оставить отзыв может только тот, кого организация отметила как пришедшего: так отзывы нельзя накрутить.', 'Әзірге пікір жоқ. Пікірді тек ұйым «келді» деп белгілеген адам қалдыра алады: солай пікірді жасанды көбейту мүмкін емес.')}</p>}
        {reviews && reviews.map((r) => (
          <div class="card stack-sm">
            <div class="row"><Stars n={r.rating} /><span class="sp" /><span class="label">{r.age_band}</span></div>
            {r.comment && <p>{r.comment}</p>}
            <span class="small muted">{r.again ? x('Пошёл бы ещё раз', 'Тағы барар еді') : x('Второй раз не пошёл бы', 'Екінші рет бармас еді')}</span>
          </div>
        ))}
      </section>

      <p class="small muted">
        {x('Откуда данные: ', 'Дерек көзі: ')}
        <a class="link" href={o.source.url} target="_blank" rel="noopener">{tr(o.source.label)}</a>.
        {x(' Даты и условия могут меняться: уточняй у организации.', ' Күндер мен шарттар өзгеруі мүмкін: ұйымнан нақтыла.')}
      </p>
    </div>
  );
}

function ContactBtn({ c, msg, title, onOpen }: { c: Contact; msg: string; title: string; onOpen: () => void }) {
  switch (c.kind) {
    case 'instagram':
      return <a class="btn" href={igDirect(c.handle)} target="_blank" rel="noopener" onClick={onOpen}>Instagram</a>;
    case 'site':
      return <a class="btn" href={c.url} target="_blank" rel="noopener" onClick={onOpen}>🌐 {x('Сайт', 'Сайт')}</a>;
    case 'phone':
      return <a class="btn" href={`tel:${c.tel}`} onClick={onOpen}>📞 {c.label}</a>;
    case 'email':
      return <a class="btn" href={mailto(c.email, title, msg)} onClick={onOpen}>✉️ {x('Почта', 'Пошта')}</a>;
    case '2gis':
      return <a class="btn" href={c.url} target="_blank" rel="noopener" onClick={onOpen}>2ГИС</a>;
  }
}
