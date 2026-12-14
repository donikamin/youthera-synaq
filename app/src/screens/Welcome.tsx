import { useState } from 'preact/hooks';
import { x } from '../i18n';
import { profile, saveProfile } from '../profile';
import { GoogleButton } from '../ui-auth';
import { startDemo } from '../demo';

// Первый экран: знакомимся. Спрашиваем только имя (можно ник), оно остаётся в телефоне.
// Аккаунт Google по желанию: чтобы профиль не потерялся при смене телефона.
export function Welcome() {
  const [name, setName] = useState(profile.value.name);
  const go = (e?: Event) => {
    e?.preventDefault();
    saveProfile({ name: name.trim().slice(0, 30) });
    location.hash = '#/start/0';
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
        <p class="small muted">{x('Фамилия, телефон и номер школы не нужны. Имя остаётся только в этом телефоне.', 'Тегің, телефоның және мектеп нөмірі керек емес. Атың тек осы телефонда қалады.')}</p>
      </form>
      <GoogleButton />

      <div class="row wrap" style={{ justifyContent: 'center' }}>
        <a class="link small" href="#/feed">{x('Сначала посмотреть без профиля', 'Алдымен профильсіз көру')}</a>
        <span class="muted small">·</span>
        <button class="link small" onClick={startDemo}>▶ {x('Демо за 60 секунд', '60 секундтық демо')}</button>
      </div>
      <p class="small muted" style={{ textAlign: 'center' }}>{x('Для организаций: ', 'Ұйымдар үшін: ')}<a class="link" href="#/org">{x('кабинет', 'кабинет')}</a> · <a class="link" href="#/safety">{x('безопасность', 'қауіпсіздік')}</a></p>
    </div>
  );
}
