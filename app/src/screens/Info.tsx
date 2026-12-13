import { rpc } from '../api';
import { S_BARRIERS, S_SOURCES } from './Survey';
import { useEffect, useState } from 'preact/hooks';
import { x } from '../i18n';
import { getMetrics, type Metrics as M } from '../api';

export function Safety() {
  const items: [string, string, string, string, string][] = [
    ['🔍', 'Только реальные организации', 'Нақты ұйымдар ғана', 'В каталоге организации с официальным адресом и открытым источником; ссылка на источник есть в каждой карточке. Тестовые даты помечены.', 'Каталогта ресми мекенжайы мен ашық дереккөзі бар ұйымдар; әр карточкада дереккөз сілтемесі бар. Сынақ күндері белгіленген.'],
    ['👥', 'Группа и публичное место', 'Топ және қоғамдық орын', 'Нельзя создать встречу меньше чем на 2 места: один на один со взрослым подросток не остаётся. Место встречи публичное.', '2 орыннан аз кездесу жасауға болмайды: жасөспірім ересекпен жеке қалмайды. Кездесу орны қоғамдық.'],
    ['⏱', 'Закон о труде', 'Еңбек туралы заң', 'Работу показываем только с возраста, который назвала сама организация: летняя занятость школьников с 14 лет, договор подписывают родители; остальная работа с 16–18 лет. Для 14–15 лет встреча не дольше 4 часов (ТК РК, ст. 69).', 'Жұмысты ұйымның өзі көрсеткен жастан ғана көрсетеміз: оқушылардың жазғы жұмысы 14 жастан, шартқа ата-ана қол қояды; басқа жұмыс 16–18 жастан. 14–15 жасқа кездесу 4 сағаттан аспайды (ҚР ЕК, 69-бап).'],
    ['👪', 'Родители знают', 'Ата-ана біледі', 'До 18 лет заявку не отправить без отметки «родитель согласен». После записи одной кнопкой можно отправить родным, куда и когда идёшь.', '18 жасқа дейін «ата-ана келісті» белгісінсіз өтінім жіберілмейді. Жазылған соң бір батырмамен туыстарға қайда, қашан баратыныңды жіберуге болады.'],
    ['🔒', 'Минимум данных', 'Деректер аз', 'Профиль хранится только в телефоне. На сервер уходит заявка: имя без фамилии, возрастная группа, роль, комментарий. Не берём телефон, фамилию, школу, геолокацию и дату рождения. Регистрация не нужна.', 'Профиль тек телефонда сақталады. Серверге өтінім кетеді: тегінсіз есім, жас тобы, рөл, пікір. Телефон, тег, мектеп, геолокация және туған күн алынбайды. Тіркелу қажет емес.'],
    ['⭐', 'Честные отзывы', 'Адал пікірлер', 'Отзыв может оставить только тот, кого организация отметила как пришедшего. Имена в отзывах не показываются.', 'Пікірді тек ұйым «келді» деп белгілеген адам қалдыра алады. Пікірлерде есім көрсетілмейді.'],
    ['⚠', 'Жалобы', 'Шағымдар', 'В каждой заявке есть кнопка «Пожаловаться». Жалобы видит команда проекта.', 'Әр өтінімде «Шағымдану» батырмасы бар. Шағымдарды жоба командасы көреді.'],
  ];
  return (
    <div class="page stack fade">
      <h1>{x('Безопасность и данные', 'Қауіпсіздік және деректер')}</h1>
      {items.map(([ic, hr, hk, pr, pk]) => (
        <div class="card stack-sm"><h3>{ic} {x(hr, hk)}</h3><p class="small">{x(pr, pk)}</p></div>
      ))}
    </div>
  );
}

export function Metrics() {
  const [m, setM] = useState<M | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => { getMetrics().then(setM).catch(() => setErr(true)); }, []);
  const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
  const rows: [string, number][] = m ? [
    [x('Открыли Мүмкіндік', 'Мүмкіндікті ашты'), m.sessions_started],
    [x('Заполнили профиль', 'Профиль толтырды'), m.sessions_matched],
    [x('Связались с организацией или записались', 'Ұйыммен байланысты не жазылды'), m.sessions_acted ?? 0],
    [x('Записались через приложение', 'Қосымша арқылы жазылды'), m.sessions_booked],
    [x('Заявок подтверждено', 'Расталған өтінім'), m.bookings_confirmed],
    [x('Встреч состоялось', 'Өткен кездесу'), m.bookings_attended],
  ] : [];
  return (
    <div class="page stack fade">
      <h1>{x('Метрика проекта', 'Жоба метрикасы')}</h1>
      <p>{x('Главная метрика: доля тех, кто заполнил профиль и сделал реальный шаг к местной организации: написал ей по шаблону, открыл контакт или записался.',
        'Басты метрика: профиль толтырып, жергілікті ұйымға нақты қадам жасағандар үлесі: үлгімен жазды, байланысты ашты не жазылды.')}</p>
      <p class="small muted">{x('Считаем случайные id устройств, а не людей. Устройства команды и тестовые запуски исключены. Отсчёт с 13 декабря 2026.', 'Адамдарды емес, құрылғылардың кездейсоқ id-ін санаймыз. Команда құрылғылары мен сынақ іске қосулары алынып тасталған. Есеп 2026 жылғы 13 желтоқсаннан.')}</p>
      <SurveyStats />
      <OnboardingFunnel />
      {err && <div class="card bad">{x('Не загрузилось. Проверь интернет.', 'Жүктелмеді. Интернетті тексер.')}</div>}
      {m && (
        <>
          <div class="card accent">
            <span class="label">{x('Сделали шаг к организации', 'Ұйымға қадам жасады')}</span>
            <div class="big">{pct(m.sessions_acted ?? 0, m.sessions_matched)}%</div>
            <span class="small">{m.sessions_acted ?? 0} {x('из', '/')} {m.sessions_matched} · {x('цель пилота: 30%', 'пилот мақсаты: 30%')}</span>
          </div>
          <div class="card bars">
            {rows.map(([label, v]) => (
              <div class="bar-row">
                <div class="row"><span class="small">{label}</span><span class="sp" /><b>{v}</b></div>
                <div class="bar-track"><i class="left" style={{ width: `${Math.max(1, pct(v, rows[0][1] || 1))}%` }} /></div>
              </div>
            ))}
          </div>
          <p class="small">{x('Пошли бы ещё раз', 'Тағы барар еді')}: <b>{m.feedback_again}/{m.feedback_total}</b>{m.avg_rating ? ` · ★ ${m.avg_rating}` : ''}</p>
        </>
      )}
    </div>
  );
}

type SS = { total: number; reached: number; barriers: Record<string, number>; sources: Record<string, number>; by_plan: Record<string, number>; interests: Record<string, number> };
const OB_STEPS: [string, string][] = [['Кто ты', 'Сен кімсің'], ['Возраст', 'Жасың'], ['Где живёшь', 'Қайда тұрасың'], ['Интересы', 'Қызығушылықтар'], ['Цели, время, расстояние', 'Мақсат, уақыт, қашықтық'], ['О себе', 'Өзің туралы']];

/** Где бросают анкету: сколько устройств прошло каждый шаг. Опрос и анкета — разные вещи. */
function OnboardingFunnel() {
  const [f, setF] = useState<{ steps: Record<string, number>; done: number } | null>(null);
  useEffect(() => { rpc<{ steps: Record<string, number>; done: number }>('get_onboarding_funnel').then(setF).catch(() => {}); }, []);
  if (!f) return null;
  const rows: [string, number][] = [...OB_STEPS.map(([ru, kk], i): [string, number] => [`${i + 1}. ${x(ru, kk)}`, f.steps[String(i)] ?? 0]), [x('Анкета готова', 'Сауалнама дайын'), f.done]];
  const top = Math.max(1, ...rows.map((r) => r[1]));
  return (
    <section class="card stack-sm">
      <span class="label">{x('Анкета подбора: на каком шаге бросают', 'Таңдау сауалнамасы: қай қадамда тастайды')}</span>
      <p class="small muted">{x('Опрос (8 вопросов) и анкета подбора (7 шагов) — разные вещи: прошедший опрос не обязательно заполняет профиль. Счёт шагов с 13.12.2026 18:50.', 'Сауалнама (8 сұрақ) пен таңдау сауалнамасы (7 қадам) бөлек: сауалнамадан өткен адам профиль толтырмауы мүмкін. Қадамдар 13.12.2026 18:50-ден бастап саналады.')}</p>
      <div class="bars">
        {rows.map(([label, v]) => (
          <div class="bar-row">
            <div class="row"><span class="small">{label}</span><span class="sp" /><b>{v}</b></div>
            <div class="bar-track"><i class="left" style={{ width: `${Math.max(1, Math.round((v / top) * 100))}%` }} /></div>
          </div>
        ))}
      </div>
    </section>
  );
}

function SurveyStats() {
  const [s, setS] = useState<SS | null>(null);
  useEffect(() => { rpc<SS>('get_survey_stats').then(setS).catch(() => {}); }, []);
  if (!s) return null;
  const pct = (a: number) => (s.total ? Math.round((a / s.total) * 100) : 0);
  const top = (r: Record<string, number>, opts: { id: string; ru: string; kk: string }[]) =>
    Object.entries(r).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => { const q = opts.find((v) => v.id === k); return `${q ? x(q.ru, q.kk) : k}: ${n}`; }).join(' · ');
  return (
    <section class="card stack-sm">
      <span class="label">{x('Исходное значение: опрос без приложения', 'Бастапқы мән: қосымшасыз сауалнама')}</span>
      {s.total === 0
        ? <p class="small">{x('Ответов пока нет. Ссылка на опрос: ', 'Әзірге жауап жоқ. Сауалнама сілтемесі: ')}<a class="link" href="#/survey">{location.origin}/app.html#/survey</a></p>
        : <>
          <div class="big">{pct(s.reached)}%</div>
          <span class="small">{x(`сами писали или приходили в организацию за год: ${s.reached} из ${s.total} ответивших`, `бір жылда ұйымға өздері жазған не барған: ${s.total} жауаптың ${s.reached}`)}</span>
          {s.total < 15 && <span class="small muted">{x('Меньше 15 ответов: цифра пока ненадёжная.', '15-тен аз жауап: сан әзірге сенімсіз.')}</span>}
          <p class="small"><b>{x('Что мешает', 'Не кедергі')}:</b> {top(s.barriers, S_BARRIERS) || '—'}</p>
          <p class="small"><b>{x('Где узнают', 'Қайдан біледі')}:</b> {top(s.sources, S_SOURCES) || '—'}</p>
          <p class="small"><b>{x('Хотят остаться', 'Қалғысы келеді')}:</b> {pct(s.by_plan.stay ?? 0)}%</p>
        </>}
    </section>
  );
}
