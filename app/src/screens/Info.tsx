import { useEffect, useState } from 'preact/hooks';
import { lang, t } from '../i18n';
import { CITY_FACTS, COMPARE, PATHS } from '../data/catalog';
import { compareRows, fmtTenge } from '../logic/compare';
import { getMetrics, logEvent, type Metrics as M } from '../api';
import { fmtNum } from '../logic/format';

const ru = () => lang.value === 'ru';
const nf = (n: number) => fmtNum(n);
const Src = ({ href }: { href: string }) => <a class="tiny" href={href} target="_blank" rel="noopener">{t('source')}</a>;

export function City() {
  const f = CITY_FACTS;
  const local = PATHS.filter((p) => p.studyLocal).length;
  return (
    <>
      <h1>{t('aboutCity')}</h1>
      <div class="stack">
        <div class="card">
          <div class="money">{nf(f.population.value)}</div>
          <p class="small muted" style="margin:0">{ru() ? `жителей на ${f.population.date}` : `${f.population.date} жағдай бойынша тұрғын`} · <Src href={f.population.source} /></p>
        </div>
        <div class="card">
          <div class="money">{f.migrationSaldo2025.value}</div>
          <p class="small muted" style="margin:0">{ru() ? 'миграционное сальдо 2025 года: больше уехало, чем приехало, максимум за 5 лет' : '2025 жылғы көші-қон сальдосы: келгеннен кеткен көп, 5 жылдағы ең жоғары'} · <Src href={f.migrationSaldo2025.source} /></p>
        </div>
        <div class="card">
          <div class="money">{f.unemployment.value}%</div>
          <p class="small muted" style="margin:0">{ru() ? `безработица в ${f.unemployment.year} году, по стране ${f.unemployment.national}%` : `${f.unemployment.year} жылғы жұмыссыздық, ел бойынша ${f.unemployment.national}%`} · <Src href={f.unemployment.source} /></p>
        </div>
        <div class="card">
          <div class="money">{fmtTenge(f.wageShakhtinsk.value, lang.value)}</div>
          <p class="small muted" style="margin:0">{ru() ? `средняя зарплата в городе, ${f.wageShakhtinsk.date}: выше средней по области` : `қаладағы орташа жалақы, ${f.wageShakhtinsk.date}: облыс орташасынан жоғары`} · <Src href={f.wageShakhtinsk.source} /></p>
        </div>
        <div class="card">
          <div class="money">{local} / {PATHS.length}</div>
          <p class="small muted" style="margin:0">{ru() ? 'путей в Сынақ, где учиться можно прямо в Шахтинске' : 'Сынақ-тағы жолдардың Шахтинскте оқуға болатыны'}</p>
        </div>
      </div>
      <p class="note" style="margin-top:14px">{ru()
        ? 'Деньги в городе есть, а работу и рост подросток не видит. 51,3% школьников в опросе JUZ40 (2026, вся страна, выборка не репрезентативна) назвали главной причиной не возвращаться малый карьерный рост. Сынақ делает пути видимыми и даёт их попробовать.'
        : 'Қалада ақша бар, бірақ жасөспірім жұмыс пен өсуді көрмейді. JUZ40 сауалнамасында (2026, бүкіл ел, іріктеме репрезентативті емес) оқушылардың 51,3% қайтпаудың басты себебі ретінде мансаптық өсудің аздығын атады. Сынақ жолдарды көрінетін етіп, сынап көруге мүмкіндік береді.'}</p>
    </>
  );
}

export function Compare() {
  const [family, setFamily] = useState(true);
  useEffect(() => logEvent('compare_opened'), []);
  const rows = compareRows(family);
  const name = { shakhtinsk: ru() ? 'Шахтинск' : 'Шахтинск', karaganda: ru() ? 'Караганда' : 'Қарағанды', astana: ru() ? 'Астана' : 'Астана' };
  const max = Math.max(...rows.map((r) => r.wage));
  return (
    <>
      <h1>{t('compare')}</h1>
      <p class="small muted">{t('leaveOk')}</p>
      <label class="check">
        <input type="checkbox" checked={family} onChange={(e) => setFamily((e.target as HTMLInputElement).checked)} />
        <span>{ru() ? 'В Шахтинске живу с семьёй (аренды нет)' : 'Шахтинскте отбасыммен тұрамын (жалдау жоқ)'}</span>
      </label>
      <table class="cmp">
        <thead><tr><th></th><th>{ru() ? 'Зарплата' : 'Жалақы'}</th><th>{ru() ? 'Аренда 1-комн.' : '1 бөлмелі жалдау'}</th><th>{ru() ? 'Остаётся' : 'Қалады'}</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr>
              <td><b>{name[r.place]}</b><div class="bar" style={`width:${(r.wage / max) * 100}%;margin-top:4px`} /></td>
              <td>{fmtTenge(r.wage, lang.value)}</td>
              <td>{r.rent === null ? '?' : fmtTenge(r.rent, lang.value)}</td>
              <td><b>{r.left === null ? '?' : fmtTenge(r.left, lang.value)}</b></td>
            </tr>
          ))}
        </tbody>
      </table>
      <div class="stack small" style="margin-top:14px">
        <p class="tiny">{ru() ? 'Зарплата' : 'Жалақы'}: {ru() ? 'Шахтинск' : 'Шахтинск'} {COMPARE.wages.shakhtinsk.date} <Src href={COMPARE.wages.shakhtinsk.source} />; {ru() ? 'Караганда (вся область) и Астана' : 'Қарағанды (бүкіл облыс) және Астана'} {COMPARE.wages.astana.date} <Src href={COMPARE.wages.astana.source} />.</p>
        <p class="tiny">{ru() ? 'Аренда: медиана объявлений Krisha.kz на' : 'Жалдау: Krisha.kz хабарландыруларының медианасы,'} {COMPARE.rent1room.astana.date} <Src href={COMPARE.rent1room.astana.source} />.</p>
        <p class="note">{ru()
          ? 'Честно о данных: это средние зарплаты всех работников, а не первая зарплата выпускника. Цифра по Шахтинску за 2024 год, свежей по городу нет. Аренды по Шахтинску в открытых данных нет, поэтому знак «?». Транспорт, еда и расстояние до семьи тоже считаются.'
          : 'Деректер туралы шынын айтсақ: бұл барлық қызметкердің орташа жалақысы, түлектің алғашқы жалақысы емес. Шахтинск бойынша сан 2024 жылғы, жаңасы жоқ. Шахтинск бойынша жалдау ашық деректе жоқ, сондықтан «?». Көлік, тамақ және отбасыға дейінгі қашықтық та есептеледі.'}</p>
      </div>
    </>
  );
}

export function Safety() {
  const items = ru()
    ? [
        ['🔍', 'Проверка организации', 'В Сынақ попадают только организации, которые команда проверила: реальный адрес, БИН, ответственный взрослый. Пока пилот не согласован, все пробы помечены «демо».'],
        ['👥', 'Только группа и публичное место', 'Встречи один на один со взрослым невозможны: система не даёт создать пробу меньше чем на 2 места. Место встречи публичное: колледж, молодёжный центр, библиотека.'],
        ['⛏️', 'Без опасной работы', 'Подземные и вредные работы до 18 лет запрещены. Все форматы без трудового договора. Длительность для 14–15 лет не больше 4 часов за встречу (ТК РК ст. 69: до 24 часов в неделю).'],
        ['👪', 'Родители в курсе', 'Без отметки «родители знают и согласны» заявку не отправить. Одной кнопкой школьник отправляет родителям в WhatsApp, куда и когда идёт.'],
        ['🔒', 'Минимум данных', 'Мы берём только имя без фамилии, класс и возрастную группу. Не берём телефон, фамилию, школу, геолокацию, дату рождения. Статус смотрят по коду заявки. Организация видит только свои заявки.'],
        ['⚠️', 'Канал жалоб', 'В каждой заявке есть кнопка «Пожаловаться». Жалобы видит команда проекта, организация с жалобой отключается до разбора.'],
      ]
    : [
        ['🔍', 'Ұйымды тексеру', 'Сынақ-қа тек команда тексерген ұйымдар кіреді: нақты мекенжай, БСН, жауапты ересек. Пилот келісілгенге дейін барлық сынақ «демо» деп белгіленген.'],
        ['👥', 'Тек топпен және қоғамдық орында', 'Ересекпен жалғыз кездесу мүмкін емес: жүйе 2 орыннан аз сынақ жасауға жол бермейді. Кездесу орны қоғамдық: колледж, жастар орталығы, кітапхана.'],
        ['⛏️', 'Қауіпті жұмыссыз', '18 жасқа дейін жерасты және зиянды жұмысқа тыйым салынған. Барлық формат еңбек шартынсыз. 14–15 жасқа бір кездесу 4 сағаттан аспайды (ҚР ЕК 69-бап: аптасына 24 сағатқа дейін).'],
        ['👪', 'Ата-ана хабардар', '«Ата-анам біледі және келіседі» белгісінсіз өтінім жіберілмейді. Оқушы бір батырмамен ата-анасына WhatsApp арқылы қайда, қашан баратынын жібереді.'],
        ['🔒', 'Деректер аз', 'Тек тегінсіз есім, сынып және жас тобы. Телефон, тег, мектеп, геолокация, туған күн алынбайды. Мәртебе өтінім коды арқылы көрінеді. Ұйым тек өз өтінімдерін көреді.'],
        ['⚠️', 'Шағым арнасы', 'Әр өтінімде «Шағымдану» батырмасы бар. Шағымды жоба командасы көреді, шағым түскен ұйым тексеруге дейін өшіріледі.'],
      ];
  return (
    <>
      <h1>{t('safety')}</h1>
      <div class="stack">
        {items.map(([ic, h, p]) => (
          <div class="card"><h3>{ic} {h}</h3><p class="small" style="margin:0">{p}</p></div>
        ))}
      </div>
    </>
  );
}

export function Metrics() {
  const [m, setM] = useState<M | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => { getMetrics().then(setM).catch(() => setErr(true)); }, []);
  const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
  return (
    <>
      <h1>{t('metrics')}</h1>
      <p class="small">{ru()
        ? 'Главная метрика: доля школьников, у которых после Сынақ состоялся реальный контакт с местной организацией (заявка подтверждена организацией). Данные обезличены: считаем случайные id устройств, а не людей.'
        : 'Басты метрика: Сынақ-тан кейін жергілікті ұйыммен нақты байланысы болған оқушылар үлесі (өтінімді ұйым растады). Деректер иесіздендірілген: адамдарды емес, құрылғылардың кездейсоқ id-ін санаймыз.'}</p>
      {err && <p class="errbox">{t('err_generic')}</p>}
      {m && (
        <div class="card funnel">
          {[
            [ru() ? 'Открыли Сынақ' : 'Сынақ-ты ашты', m.sessions_started],
            [ru() ? 'Получили подбор' : 'Іріктеу алды', m.sessions_matched],
            [ru() ? 'Записались на пробу' : 'Сынаққа жазылды', m.sessions_booked],
            [ru() ? 'Заявок подтверждено' : 'Расталған өтінім', m.bookings_confirmed],
            [ru() ? 'Проб состоялось' : 'Өткен сынақ', m.bookings_attended],
          ].map(([label, v], i, arr) => (
            <div class="step">
              <div style="display:flex;justify-content:space-between"><span>{label}</span><b>{v}</b></div>
              <div class="bar" style={`width:${Math.max(2, pct(v as number, (arr[0][1] as number) || 1))}%`} />
            </div>
          ))}
          <p class="small" style="margin-top:12px">{ru() ? 'Хотят ещё в ту же сферу' : 'Сол салаға тағы барғысы келеді'}: <b>{m.feedback_again}/{m.feedback_total}</b>{m.avg_rating ? ` · ⭐ ${m.avg_rating}` : ''}</p>
        </div>
      )}
    </>
  );
}
