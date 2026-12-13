import { useEffect, useState } from 'preact/hooks';
import { x, lang } from '../i18n';
import { rpc, sessionId } from '../api';
import { say } from '../state';

// Анонимный опрос молодёжи области. Даёт исходное значение метрики:
// какая доля сама писала или приходила в организацию за год БЕЗ нашего приложения.
// Не спрашиваем имя, телефон, школу. Свободный ответ наружу не показывается.

type Opt = { id: string; ru: string; kk: string };
const o = (id: string, ru: string, kk: string): Opt => ({ id, ru, kk });

export const S_AGE = [o('u14', 'до 14', '14-ке дейін'), o('14-15', '14–15', '14–15'), o('16-17', '16–17', '16–17'), o('18-20', '18–20', '18–20'), o('21-24', '21–24', '21–24'), o('25+', '25+', '25+')];
export const S_PLACE = [o('pavlodar', 'Павлодар', 'Павлодар'), o('ekibastuz', 'Экибастуз', 'Екібастұз'), o('aksu', 'Аксу', 'Ақсу'), o('district', 'Район области (село, посёлок)', 'Облыстың ауданы (ауыл, кент)'), o('left', 'Уехал(а) учиться или работать', 'Оқуға не жұмысқа кеттім')];
export const S_REACHED = [o('once', 'Да, 1 раз', 'Иә, 1 рет'), o('many', 'Да, 2 раза и больше', 'Иә, 2 рет және көп'), o('no', 'Нет', 'Жоқ'), o('dontknow', 'Не помню', 'Есімде жоқ')];
export const S_SOURCES = [o('instagram', 'Instagram', 'Instagram'), o('tiktok', 'TikTok', 'TikTok'), o('messengers', 'Telegram, WhatsApp-группы', 'Telegram, WhatsApp топтары'), o('school', 'Школа, колледж, учителя', 'Мектеп, колледж, мұғалімдер'), o('friends', 'Друзья, родные', 'Достар, туыстар'), o('sites', 'Сайты (Enbek, колледжи)', 'Сайттар (Enbek, колледждер)'), o('nowhere', 'Нигде не узнаю', 'Ешқайдан')];
export const S_BARRIERS = [o('where', 'Не знаю, куда и к кому обращаться', 'Қайда, кімге хабарласу керегін білмеймін'), o('what', 'Не знаю, что написать', 'Не жазу керегін білмеймін'), o('far', 'Далеко ехать', 'Алыс'), o('money', 'Дорого', 'Қымбат'), o('parents', 'Родители не отпустят', 'Ата-анам жібермейді'), o('time', 'Нет времени', 'Уақыт жоқ'), o('boring', 'Неинтересно', 'Қызық емес'), o('alone', 'Стесняюсь идти один(одна)', 'Жалғыз баруға ұяламын')];
export const S_INTERESTS = [o('sport', 'Спорт, секции', 'Спорт, секциялар'), o('it', 'IT, ИИ, роботы', 'IT, ЖИ, роботтар'), o('industry', 'Заводы, техника', 'Зауыттар, техника'), o('health', 'Медицина', 'Медицина'), o('art', 'Музыка, танцы, рисование', 'Музыка, би, сурет'), o('business', 'Бизнес, деньги', 'Бизнес, ақша'), o('volunteer', 'Волонтёрство', 'Еріктілік'), o('job', 'Подработка', 'Жұмыс'), o('study', 'Поступление', 'Оқуға түсу')];
export const S_PLAN = [o('stay', 'Да, остаться', 'Иә, қаламын'), o('leave', 'Хочу уехать', 'Кеткім келеді'), o('back', 'Уеду учиться и, может, вернусь', 'Оқуға кетіп, мүмкін ораламын'), o('unsure', 'Не решил(а)', 'Әлі шешпедім')];

const DONE_KEY = 'survey_done';

export function Survey() {
  const [age, setAge] = useState('');
  const [place, setPlace] = useState('');
  const [reached, setReached] = useState('');
  const [sources, setSources] = useState<string[]>([]);
  const [barriers, setBarriers] = useState<string[]>([]);
  const [interests, setInterests] = useState<string[]>([]);
  const [plan, setPlan] = useState('');
  const [wish, setWish] = useState('');
  const [busy, setBusy] = useState(false);
  // «Спасибо» показываем только после настоящей отправки. Если с телефона уже отвечали, форма открыта:
  // в классе опрос часто проходят по очереди на одном телефоне.
  const [done, setDone] = useState(false);
  const [before, setBefore] = useState(() => { try { return !!localStorage.getItem(DONE_KEY); } catch { return false; } });
  const reset = () => { setAge(''); setPlace(''); setReached(''); setSources([]); setBarriers([]); setInterests([]); setPlan(''); setWish(''); setDone(false); setBefore(true); window.scrollTo(0, 0); };
  useEffect(() => { document.title = x('Опрос: куда ходит молодёжь', 'Сауалнама: жастар қайда барады'); }, []);
  const [total, setTotal] = useState<number | null>(null);
  const [devices, setDevices] = useState<number | null>(null);
  useEffect(() => { if (done) rpc<{ total: number; devices: number }>('get_survey_stats').then((s) => { setTotal(s.total); setDevices(s.devices); }).catch(() => {}); }, [done]);
  const teamPhone = sessionId().startsWith('team-');

  const one = (opts: Opt[], v: string, set: (s: string) => void, name: string) => (
    <div class="stack-sm" role="radiogroup" aria-label={name}>
      {opts.map((q) => <button class="choice" style={{ minHeight: '48px' }} role="radio" aria-checked={v === q.id} aria-pressed={v === q.id} onClick={() => set(q.id)}><b style={{ fontWeight: 500 }}>{x(q.ru, q.kk)}</b></button>)}
    </div>
  );
  const many = (opts: Opt[], v: string[], set: (s: string[]) => void, max = 99) => (
    <div class="row wrap">
      {opts.map((q) => {
        const on = v.includes(q.id);
        return <button class="pill" aria-pressed={on} onClick={() => set(on ? v.filter((k) => k !== q.id) : v.length >= max ? v : [...v, q.id])}>{x(q.ru, q.kk)}</button>;
      })}
    </div>
  );

  const ready = age && place && reached && plan;
  async function send() {
    if (!ready || busy) return;
    setBusy(true);
    try {
      const ok = await rpc<boolean>('submit_survey', {
        p_session: sessionId(), p_lang: lang.value, p_age: age, p_place: place, p_reached: reached,
        p_sources: sources, p_barriers: barriers, p_interests: interests, p_plan: plan, p_wish: wish.trim() || null,
      });
      if (ok) {
        try { localStorage.setItem(DONE_KEY, '1'); } catch { /* ок */ }
        setDone(true);
      } else say(x('Не принято: с этого телефона сегодня уже 3 ответа, или прошло меньше минуты с прошлого. Пусть следующий пройдёт со своего телефона.', 'Қабылданбады: бүгін осы телефоннан 3 жауап болды немесе алдыңғысынан бір минут өтпеді. Келесі адам өз телефонынан өтсін.'));
    } catch { say(x('Не отправилось. Проверь интернет и нажми ещё раз.', 'Жіберілмеді. Интернетті тексеріп, қайта бас.')); }
    setBusy(false);
  }

  if (done) {
    return (
      <div class="page stack-lg fade">
        <h1>{x('Спасибо! Ответ записан', 'Рақмет! Жауап жазылды')}</h1>
        {total !== null && <p class="card soft"><b class="big">{total}</b> {x('ответов в опросе сейчас', 'жауап қазір сауалнамада')}{devices !== null && <span class="small muted"> · {x(`с ${devices} телефонов`, `${devices} телефоннан`)}</span>}</p>}
        {teamPhone && <p class="small muted">{x('Этот телефон помечен как телефон команды (открывали ссылку с ?team=1): ответ сохранён, но в общие итоги не идёт, чтобы команда не накручивала цифры.', 'Бұл телефон команда телефоны деп белгіленген (?team=1 сілтемесі ашылған): жауап сақталды, бірақ команда сандарды көбейтпеуі үшін жалпы қорытындыға кірмейді.')}</p>}
        <p>{x('Перешли ссылку друзьям 12–24 лет из области: чем больше ответов, тем точнее мы поймём, что мешает.', 'Сілтемені облыстағы 12–24 жастағы достарыңа жібер: жауап көп болса, не кедергі екенін дәлірек түсінеміз.')}</p>
        <a class="btn primary block" href="#/start/0">{x('Теперь подбери, куда пойти тебе: 7 вопросов', 'Енді өзіңе қайда бару керегін таңда: 7 сұрақ')}</a>
        <a class="btn block" href={`https://wa.me/?text=${encodeURIComponent(x('Помоги школьникам с проектом: 8 вопросов, 2 минуты, анонимно ', 'Мектеп оқушыларының жобасына көмектес: 8 сұрақ, 2 минут, аноним ') + location.origin + '/app.html#/survey')}`} target="_blank" rel="noopener">{x('Переслать в WhatsApp', 'WhatsApp-қа жіберу')}</a>
        <button class="btn ghost block" onClick={reset}>{x('Рядом друг? Пусть ответит на этом телефоне', 'Қасыңда досың бар ма? Осы телефоннан жауап берсін')}</button>
        <a class="link small" href="#/metrics">{x('Посмотреть общие итоги опроса', 'Сауалнаманың жалпы қорытындысы')}</a>
      </div>
    );
  }

  return (
    <div class="page stack-lg fade">
      <section class="stack-sm">
        {before && <div class="card soft small">{x('С этого телефона уже отвечали. Если сейчас отвечает другой человек, заполни заново: ответ засчитается (до 3 человек с одного телефона в день).', 'Бұл телефоннан жауап берілген. Қазір басқа адам жауап берсе, қайта толтыр: жауап саналады (бір телефоннан күніне 3 адамға дейін).')}</div>}
        <div class="label">{x('Опрос · 8 вопросов · 2 минуты · анонимно', 'Сауалнама · 8 сұрақ · 2 минут · аноним')}</div>
        <h1>{x('Куда ходит молодёжь Павлодарской области', 'Павлодар облысының жастары қайда барады')}</h1>
        <p class="muted">{x('Мы школьники, делаем проект на хакатоне YouthEra. Имя, телефон и школу не спрашиваем.', 'Біз мектеп оқушыларымыз, YouthEra хакатонында жоба жасап жатырмыз. Атыңды, телефоныңды, мектебіңді сұрамаймыз.')}</p>
      </section>
      <section class="stack-sm"><h2>1. {x('Сколько тебе лет?', 'Жасың нешеде?')}</h2>
        <div class="row wrap">{S_AGE.map((q) => <button class="pill" aria-pressed={age === q.id} onClick={() => setAge(q.id)}>{x(q.ru, q.kk)}</button>)}</div></section>
      <section class="stack-sm"><h2>2. {x('Где живёшь?', 'Қайда тұрасың?')}</h2>{one(S_PLACE, place, setPlace, 'place')}</section>
      <section class="stack-sm"><h2>3. {x('За последний год ты САМ(А) писал(а), звонил(а) или приходил(а) в организацию области (колледж, университет, молодёжный центр, хаб, секцию, завод, центр занятости), чтобы узнать про кружок, экскурсию, поступление или работу?', 'Соңғы бір жылда үйірме, экскурсия, оқуға түсу не жұмыс туралы білу үшін облыстағы ұйымға (колледж, университет, жастар орталығы, хаб, секция, зауыт) ӨЗІҢ жаздың, қоңырау шалдың не бардың ба?')}</h2>{one(S_REACHED, reached, setReached, 'reached')}</section>
      <section class="stack-sm"><h2>4. {x('Где обычно узнаёшь о таких возможностях?', 'Мұндай мүмкіндіктер туралы әдетте қайдан білесің?')}</h2><p class="small muted">{x('Можно несколько', 'Бірнешеуін таңдауға болады')}</p>{many(S_SOURCES, sources, setSources)}</section>
      <section class="stack-sm"><h2>5. {x('Что мешает пойти?', 'Баруға не кедергі?')}</h2><p class="small muted">{x('Можно несколько', 'Бірнешеуін таңдауға болады')}</p>{many(S_BARRIERS, barriers, setBarriers)}</section>
      <section class="stack-sm"><h2>6. {x('Что тебе сейчас интереснее всего?', 'Қазір саған не қызық?')}</h2><p class="small muted">{x('До трёх', 'Үшке дейін')}</p>{many(S_INTERESTS, interests, setInterests, 3)}</section>
      <section class="stack-sm"><h2>7. {x('После учёбы хочешь остаться в Павлодарской области?', 'Оқудан кейін Павлодар облысында қалғың келе ме?')}</h2>{one(S_PLAN, plan, setPlan, 'plan')}</section>
      <section class="stack-sm"><h2>8. {x('Куда бы ты сходил(а), если бы знал(а), как туда попасть?', 'Қалай баруды білсең, қайда барар едің?')}</h2>
        <label class="field"><span class="small muted">{x('Одно-два слова. Например: на завод, в IT-кружок, на пробу в колледж, в секцию бокса. По желанию, имя и телефон не пиши.', 'Бір-екі сөз. Мысалы: зауытқа, IT үйірмесіне, колледжге сынаққа, бокс секциясына. Міндетті емес, атыңды, телефоныңды жазба.')}</span>
          <textarea rows={3} maxLength={400} value={wish} onInput={(e) => setWish((e.target as HTMLTextAreaElement).value)} /></label></section>
      <button class="btn primary block" disabled={!ready || busy} onClick={send}>{busy ? x('Отправляем…', 'Жіберіп жатырмыз…') : x('Отправить ответ', 'Жауапты жіберу')}</button>
      {!ready && <p class="small muted">{x('Нужны ответы на вопросы 1, 2, 3 и 7.', '1, 2, 3 және 7-сұрақтарға жауап керек.')}</p>}
    </div>
  );
}
