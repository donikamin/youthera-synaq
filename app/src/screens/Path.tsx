import { useEffect } from 'preact/hooks';
import { x, tr } from '../i18n';
import { profile, ageMin } from '../profile';
import { oppById, orgById, typeById } from '../data/opps';
import { pathsFor, type CareerPath } from '../data/paths';
import { SECTORS, MZP_2026, MEDIAN_KZ, SOURCES } from '../data/money';
import { fmtTenge } from '../logic/format';
import { logEvent } from '../api';

// «Путь дома»: лестница от экскурсии до работы в своей области.
// Отвечает на главный довод уехать: «дома нет роста» (51,3% одиннадцатиклассников, опрос JUZ40).

function PathCard({ path, open, mine }: { path: CareerPath; open: boolean; mine: boolean }) {
  const p = profile.value;
  const age = p.done ? ageMin(p.age) : null;
  const sector = SECTORS.find((s) => s.id === path.sector)!;
  const steps = path.steps.map((s) => ({ ...s, o: oppById(s.opp)! })).filter((s) => s.o);
  return (
    <details class="card stack-sm path" open={open}>
      <summary class="path-sum">
        <span class="path-ic" aria-hidden="true">{path.icon}</span>
        <span class="stack-sm" style={{ gap: '2px' }}>
          <b>{tr(path.name)}</b>
          <span class="small muted">{tr(path.where)}</span>
          {mine && <span class="chip green" style={{ alignSelf: 'flex-start' }}>{x('под твои интересы', 'қызығушылығыңа сай')}</span>}
        </span>
      </summary>
      <ol class="tl">
        {steps.map((s, i) => {
          const t = typeById(s.o.type);
          const org = orgById(s.o.org);
          const now = age !== null && age >= s.o.minAge && (s.o.maxAge === undefined || age <= s.o.maxAge);
          return (
            <li class={now ? 'now' : ''}>
              <span class="tl-n" aria-hidden="true">{i + 1}</span>
              <a class="tl-body" href={`#/o/${s.o.id}`}>
                <span class="small muted">{t.icon} {tr(t.name)} · {x(`с ${s.o.minAge} лет`, `${s.o.minAge} жастан`)}</span>
                <b>{tr(s.o.title)}</b>
                <span class="small">{tr(s.why)}</span>
                {org && <span class="small muted">{tr(org.name)}</span>}
                {now && <span class="chip green" style={{ alignSelf: 'flex-start' }}>{x('можно уже сейчас', 'қазір-ақ болады')}</span>}
              </a>
            </li>
          );
        })}
        <li class="fin">
          <span class="tl-n" aria-hidden="true">★</span>
          <div class="tl-body">
            <span class="small muted">{x('Работа в области', 'Облыстағы жұмыс')}</span>
            <b>{tr(path.jobs)}</b>
            <span class="small">{x('Средняя в отрасли', 'Саладағы орташа')}: <b>{fmtTenge(sector.wage)}</b> {x('до налогов', 'салыққа дейін')}</span>
            <span class="small muted">{x(`На старте меньше: обычно от ${fmtTenge(MZP_2026)} до ${fmtTenge(MEDIAN_KZ)}. Среднюю получают с опытом.`,
              `Басында азырақ: әдетте ${fmtTenge(MZP_2026)}-ден ${fmtTenge(MEDIAN_KZ)}-ге дейін. Орташаны тәжірибемен алады.`)}</span>
          </div>
        </li>
      </ol>
    </details>
  );
}

export function Path() {
  const p = profile.value;
  useEffect(() => { logEvent('path_opened'); }, []);
  const list = pathsFor(p.interests);
  return (
    <div class="page stack-lg fade">
      <section class="stack-sm">
        <div class="label">{x('Путь дома', 'Үйдегі жол')}</div>
        <h1>{x('От первой экскурсии до работы, не уезжая из области', 'Облыстан кетпей, алғашқы экскурсиядан жұмысқа дейін')}</h1>
        <p class="muted">{x('51% одиннадцатиклассников называют главной причиной не возвращаться домой то, что там нет карьерного роста. Вот как этот рост выглядит в нашей области. Каждый шаг здесь настоящий: можно открыть и записаться.',
          'Он бірінші сынып оқушыларының 51%-ы үйге қайтпаудың басты себебі мансаптық өсудің жоқтығы дейді. Біздің облыста бұл өсу осылай көрінеді. Әр қадам нақты: ашып, жазылуға болады.')}</p>
      </section>
      <div class="stack">
        {list.map(({ path, hits }, i) => <PathCard path={path} open={i === 0} mine={p.done && hits > 0} />)}
      </div>
      <a class="btn primary block" href="#/money">{x('А сколько останется на руках? Сравнить города', 'Ал қолда қанша қалады? Қалаларды салыстыру')}</a>
      <p class="small muted">
        {x('Зарплаты: средняя по отрасли по Казахстану, ', 'Жалақы: Қазақстан бойынша саладағы орташа, ')}
        <a class="link" href={SOURCES.wage.url} target="_blank" rel="noopener">{tr(SOURCES.wage.label)}</a>.
        {x(' Довод про рост: опрос JUZ40 13 246 школьников, 2026 (выборка не репрезентативна).', ' Өсу туралы дәлел: JUZ40 сауалнамасы, 13 246 оқушы, 2026 (іріктеме репрезентативті емес).')}
      </p>
    </div>
  );
}
