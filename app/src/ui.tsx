import { x, tr, lang, low } from './i18n';
import { INTERESTS, GOALS, type Profile } from './profile';
import { orgById, typeById, type Opp } from './data/opps';
import { placeById, travelMinutes } from './data/region';
import { fmtDay } from './logic/format';
import type { Reason, Scored } from './logic/rank';
import type { Block } from './logic/safety';
import { saved, seenAt } from './profile';

export function reasonText(r: Reason): string {
  switch (r.k) {
    case 'interest': {
      const i = INTERESTS.find((v) => v.id === r.v)!;
      return `${i.icon} ${tr(i.name)}`;
    }
    case 'text': {
      const i = INTERESTS.find((v) => v.id === r.v)!;
      return x(`✍️ из твоих слов: ${low(i.name.ru)}`, `✍️ өз сөзіңнен: ${low(i.name.kk)}`);
    }
    case 'goal': return x('🎯 под твою цель', '🎯 мақсатыңа сай');
    case 'near': return `📍 ${r.exact ? '' : '≈ '}${kmShort(r.km)}`;
    case 'far': return x(`🚌 далеко: ≈ ${kmShort(r.km)}`, `🚌 алыс: ≈ ${kmShort(r.km)}`);
    case 'soon': return `📅 ${fmtDay(r.date, lang.value)}`;
    case 'first_step': return x('👣 лёгкий первый шаг', '👣 жеңіл алғашқы қадам');
    case 'experience': return x('💼 под твой опыт', '💼 тәжірибеңе сай');
    case 'money': return x('₸ понятные деньги', '₸ ақшасы түсінікті');
    case 'bookable': return x('✅ запись в приложении', '✅ қосымшада жазылу');
  }
}

export function kmShort(km: number): string {
  if (km < 1) return x('меньше 1 км', '1 км-ден аз');
  if (km < 10) return `${km.toFixed(1).replace('.', ',')} км`;
  return `${Math.round(km)} км`;
}

export function travelText(km: number): string {
  // до ~1,5 км честнее сказать «пешком»: дорога ≈ 1,3 × прямая, шаг 5 км/ч
  if (km < 1.5) { const w = Math.max(3, Math.round((km * 1.3) / 5 * 60)); return x(`пешком ~${w} мин`, `жаяу ~${w} мин`); }
  const m = travelMinutes(km);
  const t = m < 60 ? x(`${m} мин`, `${m} мин`) : x(`${Math.floor(m / 60)} ч ${m % 60 ? `${m % 60} мин` : ''}`.trim(), `${Math.floor(m / 60)} сағ ${m % 60 ? `${m % 60} мин` : ''}`.trim());
  return km < 25 ? x(`в среднем ${t} на автобусе`, `автобуспен орта есеппен ${t}`) : x(`в среднем ${t} в дороге`, `жолда орта есеппен ${t}`);
}

/** «≈ 9 км от центра Павлодара · в среднем 45 мин на автобусе» или «2,4 км от тебя · …» */
export function distLine(km: number, exact: boolean, p: Pick<Profile, 'place'>): string {
  const pl = placeById(p.place);
  const from = exact ? x('от тебя', 'сенен') : pl ? x(`от центра: ${tr(pl.name)}`, `${tr(pl.name)} орталығынан`) : '';
  return `${exact || km < 1 ? '' : '≈ '}${kmShort(km)} ${from} · ${travelText(km)}`;
}

/** Когда: «25 июня – 22 августа 2027», с пометкой, если дата по прошлому году. */
export function dateLabel(o: Opp): string | null {
  if (!o.date) return null;
  const y = o.date.slice(0, 4);
  const a = fmtDay(o.date, lang.value);
  const b = o.dateEnd ? fmtDay(o.dateEnd, lang.value) : null;
  const span = b ? `${a} – ${b} ${y}` : `${a} ${y}`;
  return o.est ? x(`${span}, ожидается`, `${span}, күтілуде`) : span;
}

/** Объяснение лучшего выбора одним предложением, из тех же слагаемых, что и баллы. */
export function whyText(s: Scored, p: Profile): string {
  const parts: string[] = [];
  for (const r of s.reasons) {
    if (r.k === 'interest') { const i = INTERESTS.find((v) => v.id === r.v)!; parts.push(x(`ты отметил(а) «${low(i.name.ru)}»`, `сен «${low(i.name.kk)}» деп белгіледің`)); }
    if (r.k === 'text') { const i = INTERESTS.find((v) => v.id === r.v)!; parts.push(x(`в твоих словах есть «${low(i.name.ru)}»`, `өз сөзіңде «${low(i.name.kk)}» бар`)); }
    if (r.k === 'goal') { const g = GOALS.find((v) => v.id === r.v)!; parts.push(x(`это прямо под цель «${low(g.name.ru)}»`, `бұл «${low(g.name.kk)}» мақсатына дәл сай`)); }
    if (r.k === 'near') parts.push(x(`это ${r.exact || r.km < 1 ? '' : 'примерно '}${kmShort(r.km)} от ${r.exact ? 'тебя' : 'твоего места'}`, `бұл ${r.exact ? 'сенен' : 'тұрған жеріңнен'} ${r.exact || r.km < 1 ? '' : 'шамамен '}${kmShort(r.km)}`));
    if (r.k === 'first_step') parts.push(x('опыт не нужен, это лёгкий первый шаг', 'тәжірибе керек емес, бұл жеңіл алғашқы қадам'));
    if (r.k === 'experience') parts.push(x('твой опыт тут пригодится', 'тәжірибең мұнда керек болады'));
    if (r.k === 'soon') parts.push(x(`ближайшая дата скоро: ${fmtDay(r.date, lang.value)}`, `жақын күні таяу: ${fmtDay(r.date, lang.value)}`));
    if (r.k === 'bookable') parts.push(x('записаться можно прямо здесь', 'осында бірден жазылуға болады'));
  }
  if (!parts.length) return x('Это самое близкое к твоим ответам из того, что сейчас есть в каталоге.', 'Бұл қазір каталогтағылардың ішінде жауаптарыңа ең жақыны.');
  const head = parts.slice(0, 4);
  const txt = head.length > 1 ? `${head.slice(0, -1).join(', ')} ${x('и', 'және')} ${head[head.length - 1]}` : head[0];
  return x(`Почему именно это: ${txt}.`, `Неге дәл осы: ${txt}.`);
}

export function blockText(b: Block): string {
  switch (b) {
    case 'too_young': return x('пока рано по возрасту', 'жас бойынша әлі ерте');
    case 'too_old': return x('для возраста помладше', 'кішірек жасқа арналған');
    case 'role': return x('для другой группы', 'басқа топқа арналған');
    case 'employer': return x('для молодёжи', 'жастарға арналған');
  }
}

export const isNew = (o: Opp) => !!seenAt.value && o.added > seenAt.value.slice(0, 10);

export function OppCard({ s, compact = false }: { s: Scored; compact?: boolean }) {
  const o = s.opp;
  const org = orgById(o.org)!;
  const t = typeById(o.type);
  const place = placeById(org.place);
  return (
    <a class="card opp" href={`#/o/${o.id}`}>
      <div class="opp-top">
        <span class="opp-type">{t.icon} {tr(t.name)}</span>
        {isNew(o) && <span class="chip new">{x('новое', 'жаңа')}</span>}
        {saved.value.includes(o.id) && <span class="chip line" aria-label={x('сохранено', 'сақталған')}>★</span>}
        <span class="score" title={x('баллы совпадения', 'сәйкестік балы')}>{s.score}</span>
      </div>
      <h3>{tr(o.title)}</h3>
      {!compact && <p class="small muted">{tr(org.name)}{place ? ` · ${tr(place.name)}` : ''}</p>}
      <p class="small when">🗓 {dateLabel(o) ?? tr(o.when)}</p>
      {s.reasons.length > 0 && (
        <div class="why">{s.reasons.filter((r) => r.k !== 'soon').slice(0, compact ? 2 : 3).map((r) => <span class="chip green">{reasonText(r)}</span>)}</div>
      )}
    </a>
  );
}

export const Stars = ({ n }: { n: number }) => (
  <span class="stars" aria-label={`${n} / 5`}>{'★'.repeat(Math.round(n))}{'☆'.repeat(5 - Math.round(n))}</span>
);

export const langKey = () => lang.value;
