import { useEffect, useState } from 'preact/hooks';
import { x, tr } from '../i18n';
import { profile, saveProfile, EXPERIENCE, type Experience } from '../profile';
import { CITIES, SOURCES, MEDIAN_KZ, MZP_2026, PM_2026, FARE_GUESS } from '../data/money';
import { compareCities, frameFor, sectorsFor, budget, netOf, START_WAGES } from '../logic/money';
import { fmtTenge } from '../logic/format';
import { logEvent } from '../api';

// «Остаться или уехать»: сначала спрашиваем опыт, потом показываем деньги.
// Так человек видит не красивую среднюю, а честную рамку для себя.

export function Money() {
  const p = profile.value;
  const [exp, setExp] = useState<Experience | null>(p.experience || 'none');
  const [withParents, setWithParents] = useState(true);
  const [cities, setCities] = useState<string[]>(['pavlodar', 'astana', 'novosibirsk', 'omsk']);
  const [wageId, setWageId] = useState<'mzp' | 'median'>('mzp');
  const [other, setOther] = useState('astana');
  const [share, setShare] = useState(true);
  const [fare, setFare] = useState(FARE_GUESS);
  const trips = 44;
  useEffect(() => { logEvent('money_opened'); }, []);

  if (!exp) {
    return (
      <div class="page stack fade">
        <h1>{x('Сначала один вопрос', 'Алдымен бір сұрақ')}</h1>
        <p class="muted">{x('Деньги зависят от опыта. Без него мы показали бы среднюю зарплату, а её получают в основном опытные. Это было бы нечестно.', 'Ақша тәжірибеге байланысты. Онсыз орташа жалақыны көрсетер едік, оны негізінен тәжірибелілер алады. Бұл әділ болмас еді.')}</p>
        <div class="stack-sm" role="radiogroup">
          {EXPERIENCE.map((e) => (
            <button class="choice" role="radio" aria-checked={false} onClick={() => { setExp(e.id); saveProfile({ experience: e.id }); }}>
              <b style={{ fontWeight: 500 }}>{tr(e.name)}</b>
            </button>
          ))}
        </div>
      </div>
    );
  }

  const rows = compareCities({ withParents, cityIds: cities });
  const max = Math.max(...rows.map((r) => r.wage));
  const home = rows.find((r) => r.city.id === 'pavlodar');
  const best = [...rows].sort((a, b) => b.leftNet - a.leftNet)[0];
  const frame = frameFor(exp, home ? home.wage : CITIES[0].wage);
  const sectors = sectorsFor(p.interests).slice(0, 5);
  const novice = frame.note === 'start';

  return (
    <div class="page stack-lg fade">
      <section class="stack-sm">
        <div class="label">{x('Остаться или уехать', 'Қалу ма, кету ме')}</div>
        <h1>{x('Хватит ли денег на первой работе', 'Алғашқы жұмыста ақша жете ме')}</h1>
        <p class="muted">{x('Берём зарплату новичка, вычитаем налоги, жильё, еду и проезд. Внизу карточки видно, сколько остаётся в месяц. Минус значит, что без помощи родных не хватит.', 'Жаңадан бастаушының жалақысынан салықты, тұрғын үйді, тамақ пен жолды шегереміз. Карточканың төменгі жолы айына қанша қалатынын көрсетеді. Минус болса, туыстардың көмегінсіз жетпейді.')}</p>
      </section>

      {(() => {
        const gross = START_WAGES.find((w) => w.id === wageId)!.gross;
        const homeC = CITIES.find((c) => c.home)!;
        const otherC = CITIES.find((c) => c.id === other)!;
        const bh = budget({ gross, city: homeC, withParents, share, trips, fare });
        const bo = budget({ gross, city: otherC, withParents, share, trips, fare });
        const sum = (v: number) => `${v < 0 ? '−' : '+'}${fmtTenge(Math.abs(v))}`;
        const diff = bh.left - bo.left;
        return (
          <section class="vs">
            <div class="vs-head">
              <select class="vs-sel" value={other} onChange={(e) => setOther((e.target as HTMLSelectElement).value)} aria-label={x('С каким городом сравнить', 'Қай қаламен салыстыру')}>
                {CITIES.filter((c) => !c.abroad && !c.home).sort((a, b) => tr(a.name).localeCompare(tr(b.name))).map((c) => <option value={c.id}>{x('Павлодар или', 'Павлодар әлде')} {tr(c.name)}</option>)}
              </select>
            </div>
            <div class="vs-grid">
              {[[homeC, bh], [otherC, bo]].map(([c, b]: any) => (
                <div class={`vs-col ${b.left < 0 ? 'neg' : 'pos'}`}>
                  <span class="vs-city">{tr(c.name)}</span>
                  <span class="vs-sum">{sum(b.left)}</span>
                  <span class="small">{b.left < 0 ? x('не хватает в месяц', 'айына жетпейді') : x('остаётся в месяц', 'айына қалады')}</span>
                </div>
              ))}
            </div>
            <p class="vs-say">{diff > 0
              ? x(`На первой зарплате ${fmtTenge(gross)} в Павлодаре у тебя будет на ${fmtTenge(diff)} в месяц больше, чем в городе ${tr(otherC.name)}.`, `Алғашқы ${fmtTenge(gross)} жалақымен Павлодарда ${tr(otherC.name)} қаласынан айына ${fmtTenge(diff)} көп болады.`)
              : x(`В городе ${tr(otherC.name)} останется на ${fmtTenge(-diff)} в месяц больше, чем в Павлодаре.`, `${tr(otherC.name)} қаласында Павлодардан айына ${fmtTenge(-diff)} көп қалады.`)}
              {bo.left < 0 && x(' Там без помощи родных первое время не прожить.', ' Онда алғашқы кезде туыстардың көмегінсіз күн көру қиын.')}</p>
          </section>
        );
      })()}

      <details class="card stack">
        <summary class="sumrow">{x('Как посчитали и что поменять', 'Қалай есептедік және нені өзгертуге болады')}</summary>
        <div class="seg" role="group" aria-label={x('Зарплата', 'Жалақы')}>
          {START_WAGES.map((w) => (
            <button aria-pressed={wageId === w.id} onClick={() => setWageId(w.id)}>
              {w.id === 'mzp' ? x(`Минималка ${fmtTenge(w.gross)}`, `Ең төменгі ${fmtTenge(w.gross)}`) : x(`Медиана ${fmtTenge(w.gross)}`, `Медиана ${fmtTenge(w.gross)}`)}
            </button>
          ))}
        </div>
        <p class="small muted">{wageId === 'mzp'
          ? x('Нижняя граница: меньше за полный месяц работы платить нельзя по закону. С неё часто начинают без опыта.', 'Төменгі шек: толық ай жұмыс үшін одан аз төлеуге заң бойынша болмайды. Тәжірибесіз көбіне осыдан бастайды.')
          : x('Половина работающих в стране получает меньше этой суммы. Новичку до неё обычно нужен опыт.', 'Елде жұмыс істейтіндердің жартысы осыдан аз алады. Жаңадан бастаушыға оған жету үшін әдетте тәжірибе керек.')}</p>
        <label class="check">
          <input type="checkbox" checked={withParents} onChange={(e) => setWithParents((e.target as HTMLInputElement).checked)} />
          <span>{x('В Павлодаре живу с родителями и не плачу аренду', 'Павлодарда ата-анаммен тұрамын, жалдау ақысын төлемеймін')}</span>
        </label>
        <label class="check">
          <input type="checkbox" checked={share} onChange={(e) => setShare((e.target as HTMLInputElement).checked)} />
          <span>{x('В другом городе снимаю квартиру на двоих (плачу половину)', 'Басқа қалада пәтерді екеуміз жалдаймыз (жартысын төлеймін)')}</span>
        </label>
        <div class="budget-cards">
          {(() => {
            const gross = START_WAGES.find((w) => w.id === wageId)!.gross;
            return CITIES.filter((c) => c.home || c.id === other).map((c) => {
              const b = budget({ gross, city: c, withParents, share, trips, fare });
              const line = (label: string, v: number) => <div class="bl"><span>{label}</span><span>{v ? '− ' : ''}{fmtTenge(v)}</span></div>;
              return (
                <div class="card bcard">
                  <b>{tr(c.name)}</b>
                  <div class="bl"><span>{x('На руки', 'Қолға')}</span><b>{fmtTenge(b.net)}</b></div>
                  {line(x('Жильё', 'Тұрғын үй'), b.rent)}
                  {line(x('Еда и самое нужное', 'Тамақ және ең қажеттісі'), b.food)}
                  {line(x('Проезд', 'Жол'), b.transport)}
                  <div class={`bl total ${b.left < 0 ? 'neg' : 'pos'}`}><span>{x('Остаётся', 'Қалады')}</span><b>{b.left < 0 ? '− ' : ''}{fmtTenge(Math.abs(b.left))}</b></div>
                </div>
              );
            });
          })()}
        </div>
        <label class="field" style={{ maxWidth: '260px' }}>
          <span class="small">{x('Цена одной поездки в твоём городе, ₸ (поправь, если знаешь точно)', 'Қалаңдағы бір сапардың бағасы, ₸ (нақты білсең, түзет)')}</span>
          <input type="number" min={0} max={1000} step={10} value={fare} onInput={(e) => setFare(Math.max(0, Math.min(1000, Number((e.target as HTMLInputElement).value) || 0)))} />
        </label>
        <p class="small muted">{x(`Как считали: на руки = зарплата − 10% пенсионный взнос − 2% медстрахование − 10% налога с суммы выше ${fmtTenge(30 * 4325)}. Еда = прожиточный минимум ${fmtTenge(PM_2026)}: это нижняя граница, в жизни обычно больше. Аренда однокомнатной: медиана объявлений Krisha.kz на 25 ноября. Зарплата по городу: средняя по его области. Проезд: наша оценка, 2 поездки в день по будням.`,
          `Қалай есептедік: қолға = жалақы − 10% зейнетақы жарнасы − 2% медициналық сақтандыру − ${fmtTenge(30 * 4325)}-ден асқан сомадан 10% салық. Тамақ = ең төмен күнкөріс ${fmtTenge(PM_2026)}: бұл төменгі шек, өмірде әдетте көбірек. Бір бөлмелі пәтер жалдау: Krisha.kz хабарландыруларының 25 қарашадағы медианасы. Қала жалақысы: облысы бойынша орташа. Жол: біздің бағалау, жұмыс күндері күніне 2 сапар.`)}</p>
      </details>


      <details class="card stack">
        <summary class="sumrow">{x('Средние зарплаты: Казахстан и Россия', 'Орташа жалақы: Қазақстан және Ресей')}</summary>
        {[false, true].map((abroad) => (
          <div class="stack-sm">
            <span class="label">{abroad ? x('Россия: куда уезжают учиться', 'Ресей: оқуға кететін жер') : x('Казахстан', 'Қазақстан')}</span>
            <div class="row wrap">
              {CITIES.filter((c) => !!c.abroad === abroad).map((c) => {
                const on = cities.includes(c.id);
                return <button class="pill" aria-pressed={on} disabled={c.home}
                  onClick={() => setCities(on ? cities.filter((v) => v !== c.id) : [...cities, c.id])}>{tr(c.name)}</button>;
              })}
            </div>
          </div>
        ))}
        <div class="bars">
          {rows.map((r) => {
            const tax = r.city.net ? Math.round(r.wage * (1 - r.city.net)) : r.wage - netOf(r.wage);
            const w = (v: number) => `${Math.max(0, (v / max) * 100)}%`;
            return (
              <div class="bar-row">
                <div class="row"><b>{r.city.abroad ? '🇷🇺 ' : ''}{tr(r.city.name)}</b><span class="sp" /><b>{fmtTenge(r.leftNet)}</b></div>
                <div class="bar-track" role="img" aria-label={`${tr(r.city.name)}: ${fmtTenge(r.leftNet)}`}>
                  <i class="left" style={{ width: w(Math.max(0, r.leftNet)) }} />
                  <i class="rent" style={{ width: w(r.rent) }} />
                  <i class="tax" style={{ width: w(tax) }} />
                </div>
                <span class="small muted">{x(`средняя ${fmtTenge(r.wage)} · аренда ${fmtTenge(r.rent)}`, `орташа ${fmtTenge(r.wage)} · жалдау ${fmtTenge(r.rent)}`)}</span>
              </div>
            );
          })}
        </div>
        <div class="legend">
          <span><i style={{ background: 'var(--accent)' }} />{x('остаётся', 'қалады')}</span>
          <span><i style={{ background: '#c9c9c9' }} />{x('аренда', 'жалдау')}</span>
          <span><i style={{ background: '#e2e2e2' }} />{x('налоги и взносы (в РФ НДФЛ 13%)', 'салық пен жарналар (РФ-та 13%)')}</span>
        </div>
        {home && best && (
          <p>
            {best.city.id === 'pavlodar'
              ? x('Если жить с родителями, в Павлодаре на руках остаётся больше, чем в выбранных городах.', 'Ата-анамен тұрсаң, Павлодарда қолда таңдалған қалалардан көп қалады.')
              : x(`В городе «${best.city.name.ru}» остаётся больше на ${fmtTenge(best.leftNet - home.leftNet)} в месяц. Проверь, покрывает ли это дорогу домой, еду и то, что дома помогают родные.`,
                  `«${best.city.name.kk}» қаласында айына ${fmtTenge(best.leftNet - home.leftNet)} көп қалады. Бұл үйге жол, тамақ және үйде туыстардың көмегін өтей ме, тексер.`)}
          </p>
        )}
      </details>

      <section class="card accent stack-sm">
        <h2>{x('Честно про тебя', 'Сен туралы адал')}</h2>
        <p class="small">{tr(EXPERIENCE.find((e) => e.id === exp)!.name)} · <button class="link" onClick={() => setExp(null)}>{x('изменить', 'өзгерту')}</button></p>
        <div class="big">{fmtTenge(frame.from)}{frame.to ? ` – ${fmtTenge(frame.to)}` : '+'}</div>
        <p>
          {novice
            ? x(`Ориентир для старта без опыта. Средняя по региону выше, но её получают в основном опытные. Половина работников страны получает меньше ${fmtTenge(MEDIAN_KZ)}, а ниже ${fmtTenge(MZP_2026)} за полный месяц платить нельзя по закону.`,
                `Тәжірибесіз бастауға бағдар. Өңірдегі орташа жалақы жоғары, бірақ оны негізінен тәжірибелілер алады. Ел жұмыскерлерінің жартысы ${fmtTenge(MEDIAN_KZ)}-ден аз алады, ал толық ай үшін ${fmtTenge(MZP_2026)}-ден аз төлеуге заң бойынша болмайды.`)
            : frame.note === 'some'
              ? x('С опытом до 3 лет: от медианы страны до средней по региону. Выше платят в добыче, на заводах и в IT.', '3 жылға дейінгі тәжірибемен: ел медианасынан өңір орташасына дейін. Тау-кен, зауыт пен IT-де жоғары төлейді.')
              : x('С опытом больше 3 лет можно рассчитывать на среднюю по региону и выше, в зависимости от отрасли.', '3 жылдан артық тәжірибемен салаға байланысты өңір орташасы мен одан жоғары күтуге болады.')}
        </p>
        <p class="small muted">{x('Это ориентир, а не обещание: точную сумму называет работодатель.', 'Бұл уәде емес, бағдар: нақты соманы жұмыс беруші айтады.')}</p>
      </section>

      <section class="stack-sm">
        <h2>{x('По твоим интересам', 'Қызығушылығың бойынша')}</h2>
        <p class="small muted">{x('Средняя по отраслям по Казахстану, III квартал 2026, до налогов.', 'Қазақстан бойынша салалардағы орташа, 2026 жылғы III тоқсан, салыққа дейін.')}</p>
        <table class="t">
          <tbody>
            {sectors.map((s) => <tr><td>{tr(s.name)}</td><td class="n">{fmtTenge(s.wage)}</td></tr>)}
          </tbody>
        </table>
      </section>

      <section class="card soft stack-sm">
        <h3>{x('Что ещё взвесить, кроме денег', 'Ақшадан басқа не ойлау керек')}</h3>
        <ul class="list">
          <li>{x('Дорога домой и связь с семьёй', 'Үйге жол және отбасымен байланыс')}</li>
          <li>{x('Конкуренция: в Астану переезжают десятки тысяч человек в год', 'Бәсекелестік: Астанаға жылына ондаған мың адам көшеді')}</li>
          <li>{x('Можно ли начать дома и уехать уже с опытом', 'Үйде бастап, тәжірибемен кетуге бола ма')}</li>
          <li>{x('Россия: суммы в тенге меняются вместе с курсом рубля; это средняя по региону, студент обычно получает меньше', 'Ресей: теңгедегі сома рубль бағамымен бірге өзгереді; бұл өңір орташасы, студент әдетте азырақ алады')}</li>
          <li>{x('Решение «где учиться» часто становится решением «где жить»', '«Қайда оқу» шешімі көбіне «қайда тұру» шешіміне айналады')}</li>
        </ul>
        <a class="btn primary block" href="#/feed">{x('Посмотреть возможности дома', 'Үйдегі мүмкіндіктерді көру')}</a>
      </section>

      <p class="small muted">
        {x('Источники: ', 'Дереккөздер: ')}
        <a class="link" href={SOURCES.wage.url} target="_blank" rel="noopener">{tr(SOURCES.wage.label)}</a>;{' '}
        <a class="link" href={SOURCES.rent.url} target="_blank" rel="noopener">{tr(SOURCES.rent.label)}</a>;{' '}
        <a class="link" href={SOURCES.mzp.url} target="_blank" rel="noopener">{tr(SOURCES.mzp.label)}</a>;{' '}
        <a class="link" href={SOURCES.ru_wage.url} target="_blank" rel="noopener">{tr(SOURCES.ru_wage.label)}</a>;{' '}
        <a class="link" href={SOURCES.ru_rent.url} target="_blank" rel="noopener">{tr(SOURCES.ru_rent.label)}</a>;{' '}
        <a class="link" href={SOURCES.ru_rent_tomsk.url} target="_blank" rel="noopener">{tr(SOURCES.ru_rent_tomsk.label)}</a>;{' '}
        <a class="link" href={SOURCES.rub.url} target="_blank" rel="noopener">{tr(SOURCES.rub.label)}</a>.
        {x(' Зарплата по Павлодару: средняя по Павлодарской области. Налоги: ОПВ 10%, ВОСМС 2%, ИПН 10% после вычета 30 МРП.', ' Павлодар жалақысы: Павлодар облысы бойынша орташа. Салық: БЗЖ 10%, МӘМС 2%, 30 АЕК шегерімінен кейін ЖТС 10%.')}
      </p>
    </div>
  );
}
