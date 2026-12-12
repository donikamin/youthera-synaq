import { x } from '../i18n';
import { OPPS, ORGS } from '../data/opps';
import { googleOn, signInGoogle, session } from '../auth';
import { startDemo } from '../demo';

// Первый экран приложения. Ценность сразу: можно смотреть всё без профиля и без регистрации.
export function Welcome() {
  return (
    <div class="page bare stack-lg fade">
      <section class="stack" style={{ paddingTop: '24px' }}>
        <span class="chip green" style={{ alignSelf: 'flex-start' }}>📍 {x('Павлодарская область', 'Павлодар облысы')}</span>
        <h1>{x('Экскурсии, пробы, практика и работа рядом с домом', 'Үйдің жанындағы экскурсия, сынақ, практика және жұмыс')}</h1>
        <p class="muted">{x(`${OPPS.length} возможностей в ${ORGS.length} организациях: от завода и IT-хаба до бахчи и нацпарка. Ответь на 6 коротких вопросов, и мы поставим подходящее тебе наверх.`,
          `${ORGS.length} ұйымдағы ${OPPS.length} мүмкіндік: зауыт пен IT-хабтан бастап бақша мен ұлттық саябаққа дейін. 6 қысқа сұраққа жауап бер, саған сайын жоғары қоямыз.`)}</p>
      </section>
      <div class="stack-sm">
        <a class="btn primary block" href="#/start/0">{x('Подобрать под меня', 'Маған таңдау')}</a>
        <a class="btn block" href="#/feed">{x('Посмотреть без профиля', 'Профильсіз көру')}</a>
        <button class="btn ghost block" onClick={startDemo}>▶ {x('Демо за 60 секунд', '60 секундтық демо')}</button>
        {googleOn.value && !session.value && (
          <button class="btn ghost block" onClick={signInGoogle}>
            <span aria-hidden="true" style={{ fontWeight: 700 }}>G</span> {x('Войти через Google, чтобы не потерять профиль', 'Профиль жоғалмауы үшін Google арқылы кіру')}
          </button>
        )}
      </div>
      <div class="facts">
        <div><span class="label">{x('Регистрация', 'Тіркелу')}</span><b>{x('не нужна', 'қажет емес')}</b></div>
        <div><span class="label">{x('Языки', 'Тілдер')}</span><b>{x('қазақша и русский', 'қазақша және орысша')}</b></div>
        <div><span class="label">{x('Без интернета', 'Интернетсіз')}</span><b>{x('работает', 'жұмыс істейді')}</b></div>
        <div><span class="label">{x('Цена', 'Бағасы')}</span><b>{x('бесплатно', 'тегін')}</b></div>
      </div>
      <p class="small muted">{x('Для организаций: ', 'Ұйымдар үшін: ')}<a class="link" href="#/org">{x('кабинет', 'кабинет')}</a> · <a class="link" href="#/safety">{x('безопасность', 'қауіпсіздік')}</a></p>
    </div>
  );
}
