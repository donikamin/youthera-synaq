import { render } from 'preact';
import { useEffect } from 'preact/hooks';
import './styles.css';
import { lang, setLang, t } from './i18n';
import { route, online, loadSlots } from './state';
import { flushOutbox, logEvent } from './api';
import { Home } from './screens/Home';
import { Quiz } from './screens/Quiz';
import { Results, AllPaths } from './screens/Results';
import { PathView } from './screens/PathView';
import { Book, Done } from './screens/Book';
import { My } from './screens/My';
import { Org } from './screens/Org';
import { City, Safety, Metrics, Compare } from './screens/Info';

function Router() {
  const r = route.value;
  const [, a, b] = r.split('/');
  switch (a) {
    case '': case undefined: return <Home />;
    case 'quiz': return <Quiz />;
    case 'results': return <Results />;
    case 'paths': return <AllPaths />;
    case 'path': return <PathView id={b} />;
    case 'book': return <Book probeId={b} />;
    case 'done': return <Done code={b} />;
    case 'my': return <My />;
    case 'org': return <Org />;
    case 'city': return <City />;
    case 'safety': return <Safety />;
    case 'metrics': return <Metrics />;
    case 'compare': return <Compare />;
    default: return <Home />;
  }
}

function App() {
  useEffect(() => {
    document.documentElement.lang = lang.value;
    loadSlots();
    flushOutbox();
    const onOnline = () => { flushOutbox(); loadSlots(); };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, []);

  return (
    <>
      <header class="top">
        <a class="brand" href="#/"><i aria-hidden="true" />{t('appName')}</a>
        <span class="sp" />
        <div class="lang" role="group" aria-label="Тіл / Язык">
          <button aria-pressed={lang.value === 'kk'} onClick={() => setLang('kk')}>ҚАЗ</button>
          <button aria-pressed={lang.value === 'ru'} onClick={() => setLang('ru')}>РУС</button>
        </div>
      </header>
      {!online.value && <div class="net" role="status">{t('offline')}</div>}
      <main class="wrap fade" key={route.value}>
        <Router />
      </main>
    </>
  );
}

render(<App />, document.getElementById('app')!);

// Сервис-воркер: приложение открывается без интернета после первого визита
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}

// первый визит на устройстве: для воронки метрики
try {
  if (!sessionStorage.getItem('started')) { sessionStorage.setItem('started', '1'); logEvent('start'); }
} catch { /* ок */ }
