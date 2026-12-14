import './account';
import { render } from 'preact';
import { useEffect } from 'preact/hooks';
import { effect } from '@preact/signals';
import './styles.css';
import { lang, setLang, x } from './i18n';
import { route, online, loadSlots, toast, slots } from './state';
import { flushOutbox, logEvent } from './api';
import { profile, saved } from './profile';
import { checkGoogle, consumeAuthHash, session, pushProfile } from './auth';
import { Welcome } from './screens/Welcome';
import { Onboarding } from './screens/Onboarding';
import { Feed } from './screens/Feed';
import { OppView } from './screens/OppView';
import { Book, Done } from './screens/Book';
import { Money } from './screens/Money';
import { MapTab } from './screens/MapTab';
import { Me } from './screens/Me';
import { Org } from './screens/Org';
import { Safety, Metrics } from './screens/Info';
import { Survey } from './screens/Survey';
import { Path } from './screens/Path';
import { DemoBar, demoStep, startDemo } from './demo';

function Router() {
  const [, a, b] = route.value.split('/');
  switch (a) {
    case '': case undefined: return profile.value.done ? <Feed /> : <Welcome />;
    case 'start': return <Onboarding step={b} />;
    case 'feed': return <Feed />;
    case 'o': return <OppView id={b} />;
    case 'book': return <Book slotId={b} />;
    case 'done': return <Done code={b} />;
    case 'money': return <Money />;
    case 'map': return <MapTab />;
    case 'me': return <Me />;
    case 'org': return <Org />;
    case 'safety': return <Safety />;
    case 'metrics': return <Metrics />;
    case 'survey': return <Survey />;
    case 'path': return <Path />;
    default: return <Feed />;
  }
}

const TABS = [
  ['/feed', '◎', 'Лента', 'Лента'],
  ['/map', '⌖', 'Карта', 'Карта'],
  ['/money', '₸', 'Деньги', 'Ақша'],
  ['/me', '☺', 'Аккаунт', 'Аккаунт'],
] as const;

function App() {
  useEffect(() => {
    loadSlots();
    flushOutbox();
    checkGoogle();
    const onOnline = () => { flushOutbox(); loadSlots(); };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, []);
  useEffect(() => { document.documentElement.lang = lang.value; }, [lang.value]);
  useEffect(() => { document.documentElement.classList.toggle('has-demo', demoStep.value !== null); }, [demoStep.value]);

  const [, a] = route.value.split('/');
  const bare = a === 'start' || a === 'survey' || (!a && !profile.value.done);
  const cur = '/' + (a || 'feed');
  // сохранённые, у которых появились даты: точка на вкладке «Я»
  const dated = saved.value.filter((id) => slots.value.some((s) => s.probe_id === id)).length;

  return (
    <>
      <header class="top">
        <div class="top-in">
          <a class="brand" href="#/"><span class="mark" aria-hidden="true">М</span>Мүмкіндік</a>
          <span class="sp" />
          {profile.value.name && <a class="avatar" href="#/me" aria-label={x('Мой аккаунт', 'Менің аккаунтым')}>{profile.value.name.slice(0, 1).toUpperCase()}</a>}
          <div class="langsw" role="group" aria-label="Тіл / Язык">
            <button aria-pressed={lang.value === 'kk'} onClick={() => setLang('kk')}>ҚАЗ</button>
            <button aria-pressed={lang.value === 'ru'} onClick={() => setLang('ru')}>РУС</button>
          </div>
        </div>
      </header>
      {!online.value && <div class="net" role="status">{x('Нет интернета: показываем сохранённое, заявки уйдут позже.', 'Интернет жоқ: сақталғанын көрсетеміз, өтінімдер кейін кетеді.')}</div>}
      <main key={route.value}><Router /></main>
      {!bare && (
        <nav class="tabs" aria-label={x('Разделы', 'Бөлімдер')}>
          <div class="tabs-in">
            {TABS.map(([href, ic, ru, kk]) => (
              <a href={`#${href}`} aria-current={cur === href ? 'page' : undefined} style={{ position: 'relative' }}>
                <span aria-hidden="true">{ic}</span><span>{x(ru, kk)}</span>
                {href === '/me' && dated > 0 && <span class="dot" style={{ top: '4px', right: '28%' }}>{dated}</span>}
              </a>
            ))}
          </div>
        </nav>
      )}
      <DemoBar />
      {toast.value && <div class="toast" role="status">{toast.value}</div>}
    </>
  );
}

// ссылка для жюри: /app.html?demo=1 сразу запускает демо (до первого события, чтобы метрика его не видела)
if (/[?&]demo=1/.test(location.search) && demoStep.value === null) startDemo();

async function boot() {
  await consumeAuthHash();
  render(<App />, document.getElementById('app')!);
}
boot();

// если человек вошёл через Google, профиль сохраняется и на сервер
let t: ReturnType<typeof setTimeout> | undefined;
effect(() => {
  const p = profile.value;
  if (!session.value || !p.done) return;
  clearTimeout(t);
  t = setTimeout(() => { pushProfile(); }, 1500);
});

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}

// Вкладка, открытая до нового деплоя, держит старый код. Когда человек возвращается во вкладку,
// проверяем, не вышла ли новая сборка, и тихо перезагружаем (но не посреди анкеты, опроса или записи).
if (import.meta.env.PROD) {
  const mine = document.querySelector('script[type="module"][src*="/static/app-"]')?.getAttribute('src');
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState !== 'visible' || !mine) return;
    const a = route.value.split('/')[1];
    if (a === 'start' || a === 'survey' || a === 'book') return;
    try {
      const html = await (await fetch('/app.html', { cache: 'no-store' })).text();
      if (html.includes('/static/app-') && !html.includes(mine)) location.reload();
    } catch { /* без сети: остаёмся на текущей версии */ }
  });
}

// Старая вкладка просит файл карты от прошлой сборки, а его уже нет: один раз перезагружаемся на новую версию.
window.addEventListener('vite:preloadError', () => {
  try { if (sessionStorage.getItem('chunk-reload')) return; sessionStorage.setItem('chunk-reload', '1'); } catch { return; }
  location.reload();
});

try {
  if (!sessionStorage.getItem('started')) { sessionStorage.setItem('started', '1'); logEvent('start'); }
} catch { /* ок */ }
