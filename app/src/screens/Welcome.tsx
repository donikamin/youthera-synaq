import { useState } from 'preact/hooks';
import { x } from '../i18n';
import { profile, saveProfile } from '../profile';
import { register, loginByCode, acct } from '../account';
import { startDemo } from '../demo';

// Первый экран: знакомимся. Спрашиваем только имя (можно ник), оно остаётся в телефоне.
// Аккаунт Google по желанию: чтобы профиль не потерялся при смене телефона.
export function Welcome() {
  const [name, setName] = useState(profile.value.name);
  const [err, setErr] = useState('');
  const [login, setLogin] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const go = (e?: Event) => {
    e?.preventDefault();
    const n = name.trim().slice(0, 30);
    if (!n) { setErr(x('Напиши имя или ник: так мы создадим твой аккаунт', 'Атыңды не ник жаз: солай аккаунтыңды ашамыз')); return; }
    saveProfile({ name: n });
    register(); // аккаунт создаётся в фоне; без интернета создастся позже из раздела «Аккаунт»
    location.hash = '#/start/0';
  };
  const enter = async (e: Event) => {
    e.preventDefault();
    setBusy(true); setErr('');
    const ok = await loginByCode(code);
    setBusy(false);
    if (ok) location.hash = profile.value.done ? '#/feed' : '#/start/0';
    else setErr(x('Такого кода нет. Проверь буквы и цифры.', 'Мұндай код жоқ. Әріптер мен сандарды тексер.'));
  };
  return (
    <div class="page bare stack-lg fade">
      <section class="stack" style={{ paddingTop: '24px' }}>
        <span class="chip green" style={{ alignSelf: 'flex-start' }}>📍 {x('Павлодарская область', 'Павлодар облысы')}</span>
        <h1>{x('Куда пойти после школы: рядом с домом', 'Мектептен кейін қайда бару: үйдің жанында')}</h1>
        <p class="muted">{x('Секции, кружки, экскурсии на заводы, колледжи и летняя работа. Ответь на 7 вопросов, и мы скажем, куда тебе пойти, когда и как.',
          'Секциялар, үйірмелер, зауытқа экскурсия, колледж және жазғы жұмыс. 7 сұраққа жауап бер, қайда, қашан және қалай бару керегін айтамыз.')}</p>
      </section>

      <form class="card stack" onSubmit={go}>
        <label class="field">
          <span class="label">{x('Давай знакомиться. Как тебя зовут?', 'Танысайық. Атың кім?')}</span>
          <input type="text" maxLength={30} value={name} placeholder={x('Имя или ник', 'Атың не ник')} autocomplete="given-name"
            onInput={(e) => setName((e.target as HTMLInputElement).value)} />
        </label>
        <button class="btn primary block" type="submit">{name.trim() ? x(`Дальше, ${name.trim()}: 7 вопросов`, `Әрі қарай, ${name.trim()}: 7 сұрақ`) : x('Дальше: 7 вопросов', 'Әрі қарай: 7 сұрақ')}</button>
        {err && !login && <p class="err">{err}</p>}
        <p class="small muted">{x('Регистрация за 5 секунд: только имя. Ты получишь личный код входа, по нему войдёшь с любого телефона. Почта, телефон и пароль не нужны.', 'Тіркелу 5 секунд: тек атың. Жеке кіру кодын аласың, онымен кез келген телефоннан кіресің. Пошта, телефон және құпиясөз керек емес.')}</p>
      </form>

      {!acct.value && (login ? (
        <form class="card soft stack-sm" onSubmit={enter}>
          <label class="field">
            <span class="label">{x('Твой код входа', 'Кіру кодың')}</span>
            <input type="text" value={code} placeholder="K7M2-Q9XP" maxLength={12} autocomplete="off" style={{ textTransform: 'uppercase', letterSpacing: '.08em' }}
              onInput={(e) => setCode((e.target as HTMLInputElement).value)} />
          </label>
          {err && <p class="err">{err}</p>}
          <button class="btn dark block" type="submit" disabled={busy || code.replace(/[^A-Za-z0-9]/g, '').length < 8}>{busy ? '…' : x('Войти', 'Кіру')}</button>
        </form>
      ) : (
        <button class="btn block ghost" onClick={() => { setLogin(true); setErr(''); }}>🔑 {x('Уже есть аккаунт? Войти по коду', 'Аккаунт бар ма? Кодпен кіру')}</button>
      ))}

      <div class="row wrap" style={{ justifyContent: 'center' }}>
        <a class="link small" href="#/feed">{x('Сначала посмотреть без профиля', 'Алдымен профильсіз көру')}</a>
        <span class="muted small">·</span>
        <button class="link small" onClick={startDemo}>▶ {x('Демо за 60 секунд', '60 секундтық демо')}</button>
      </div>
      <p class="small muted" style={{ textAlign: 'center' }}>{x('Для организаций: ', 'Ұйымдар үшін: ')}<a class="link" href="#/org">{x('кабинет', 'кабинет')}</a> · <a class="link" href="#/safety">{x('безопасность', 'қауіпсіздік')}</a></p>
    </div>
  );
}
