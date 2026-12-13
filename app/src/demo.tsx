import { signal } from '@preact/signals';
import { x } from './i18n';
import { profile, saveProfile, EMPTY, type Profile } from './profile';
import { go, route } from './state';

// Демо для жюри: одна кнопка заполняет профиль выдуманной школьницы и ведёт по продукту
// за 60 секунд. Устройство помечается префиксом team-, поэтому демо не попадает в метрику.
// При выходе возвращаем профиль, который был до демо.

export const DEMO_PROFILE: Profile = {
  ...EMPTY,
  role: 'school', age: '16-17', place: 'ekibastuz', plan: 'unsure',
  goals: ['understand', 'study'], interests: ['energy', 'it', 'media'],
  interestsOther: '', experience: 'clubs', name: 'Айгерим', done: true,
};

type Step = { to: string; ru: string; kk: string };

export const STEPS: Step[] = [
  { to: '/feed',
    ru: 'Это лента Айгерим: 16 лет, Экибастуз, любит энергетику и IT, не решила, уезжать ли. Зелёные метки объясняют, почему возможность выше. Формула баллов открыта внизу ленты.',
    kk: 'Бұл Айгерімнің лентасы: 16 жас, Екібастұз, энергетика мен IT ұнайды, кету-кетпеуді шешпеген. Жасыл белгілер мүмкіндіктің неге жоғары екенін түсіндіреді. Балл формуласы лента соңында ашық.' },
  { to: '/o/crmi-free',
    ru: 'Карточка: что делать, что нужно, как попасть, где это. Ниже готовое письмо организации на казахском или русском и кнопки WhatsApp и Telegram. Запишитесь на любую дату.',
    kk: 'Карточка: не істейсің, не керек, қалай барасың, қай жерде. Төменде ұйымға дайын хат және WhatsApp пен Telegram батырмалары. Кез келген күнге жазылыңыз.' },
  { to: '/org',
    ru: 'Теперь вы организация. Код DEMO-2026 уже подставлен. Подтвердите заявку Айгерим и напишите ей сообщение.',
    kk: 'Енді сіз ұйымсыз. DEMO-2026 коды қойылған. Айгерімнің өтінімін растап, оған хабарлама жазыңыз.' },
  { to: '/me',
    ru: 'Айгерим видит статус и ваше сообщение. До 18 лет запись невозможна без согласия родителей, встречи только группой.',
    kk: 'Айгерім мәртебе мен хабарламаңызды көреді. 18 жасқа дейін ата-ана келісімінсіз жазылу мүмкін емес, кездесу тек топпен.' },
  { to: '/path',
    ru: '«Путь дома»: как от экскурсии дойти до работы в своей области, с реальной зарплатой отрасли на каждом шаге.',
    kk: '«Үйдегі жол»: экскурсиядан өз облысыңдағы жұмысқа дейін, әр қадамда саланың нақты жалақысымен.' },
  { to: '/money',
    ru: 'Честный ответ на вопрос «уехать или остаться»: Павлодар против Астаны, Новосибирска и Омска, куда уезжает молодёжь области.',
    kk: '«Кету ме, қалу ма» сұрағына адал жауап: Павлодар мен Астана, Новосібір және Омбы, облыс жастары кететін қалалар.' },
];

const read = (): number | null => {
  try { const v = sessionStorage.getItem('demo_step'); return v === null ? null : Number(v); } catch { return null; }
};
export const demoStep = signal<number | null>(typeof sessionStorage === 'undefined' ? null : read());
const setStep = (n: number | null) => {
  demoStep.value = n;
  try { n === null ? sessionStorage.removeItem('demo_step') : sessionStorage.setItem('demo_step', String(n)); } catch { /* ок */ }
};

export const inDemo = () => demoStep.value !== null;

export function startDemo() {
  try {
    if (!localStorage.getItem('profile_before_demo')) {
      localStorage.setItem('profile_before_demo', JSON.stringify(profile.value));
    }
    // демо не должно попасть в метрику: помечаем устройство как командное
    const sid = localStorage.getItem('sid');
    if (!sid || !sid.includes('team-')) {
      const id = crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2);
      localStorage.setItem('sid', JSON.stringify('team-jury-' + id));
    }
  } catch { /* приватный режим */ }
  saveProfile(DEMO_PROFILE);
  setStep(0);
  go(STEPS[0].to);
}

export function demoGo(n: number) {
  if (n < 0) return;
  if (n >= STEPS.length) { stopDemo(); return; }
  setStep(n);
  go(STEPS[n].to);
}

export function stopDemo() {
  setStep(null);
  try {
    const prev = localStorage.getItem('profile_before_demo');
    localStorage.removeItem('profile_before_demo');
    const p = prev ? (JSON.parse(prev) as Profile) : { ...EMPTY };
    saveProfile(p);
  } catch { saveProfile({ ...EMPTY }); }
  go('/');
}

/** Панель подсказок поверх приложения. */
const folded = signal(false);

export function DemoBar() {
  const n = demoStep.value;
  if (n === null) return null;
  if (folded.value) {
    return (
      <aside class="demo" role="region" aria-label={x('Демо для жюри', 'Әділқазыға демо')}>
        <button class="btn sm demo-pill" onClick={() => { folded.value = false; }}>
          ▶ {x('Демо', 'Демо')} {n + 1}/{STEPS.length}
        </button>
      </aside>
    );
  }
  const s = STEPS[n];
  const here = route.value.startsWith(s.to);
  return (
    <aside class="demo" role="region" aria-label={x('Демо для жюри', 'Әділқазыға демо')}>
      <div class="demo-in stack-sm">
        <div class="row">
          <span class="label" style={{ color: 'rgba(255,255,255,.75)' }}>{x('Демо для жюри', 'Әділқазыға демо')} · {n + 1}/{STEPS.length}</span>
          <span class="sp" />
          <button class="link demo-x" onClick={() => { folded.value = true; }}>{x('Свернуть', 'Жию')}</button>
          <button class="link demo-x" onClick={stopDemo}>{x('Выйти', 'Шығу')}</button>
        </div>
        <p class="small">{x(s.ru, s.kk)}</p>
        <div class="row">
          {n > 0 && <button class="btn sm ghost demo-btn" onClick={() => demoGo(n - 1)}>←</button>}
          {!here && <button class="btn sm ghost demo-btn" onClick={() => go(s.to)}>{x('Вернуться к шагу', 'Қадамға оралу')}</button>}
          <span class="sp" />
          <button class="btn sm primary demo-next" onClick={() => demoGo(n + 1)}>
            {n + 1 < STEPS.length ? x('Дальше →', 'Әрі қарай →') : x('Готово', 'Дайын')}
          </button>
        </div>
      </div>
    </aside>
  );
}
