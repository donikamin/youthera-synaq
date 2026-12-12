import { x, tr, lang, low } from './i18n';
import { INTERESTS } from './profile';
import { orgById, typeById, type Opp } from './data/opps';
import { placeById } from './data/region';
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
    case 'near': return x(`📍 ${r.km} км от тебя`, `📍 сенен ${r.km} км`);
    case 'far': return x(`🚌 далеко: ${r.km} км`, `🚌 алыс: ${r.km} км`);
    case 'first_step': return x('👣 лёгкий первый шаг', '👣 жеңіл алғашқы қадам');
    case 'experience': return x('💼 под твой опыт', '💼 тәжірибеңе сай');
    case 'money': return x('₸ понятные деньги', '₸ ақшасы түсінікті');
    case 'bookable': return x('✅ запись в приложении', '✅ қосымшада жазылу');
  }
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
      {!compact && <p class="small muted">{tr(org.name)} · {place ? tr(place.name) : ''}</p>}
      {s.reasons.length > 0 && (
        <div class="why">{s.reasons.slice(0, compact ? 2 : 3).map((r) => <span class="chip green">{reasonText(r)}</span>)}</div>
      )}
    </a>
  );
}

export const Stars = ({ n }: { n: number }) => (
  <span class="stars" aria-label={`${n} / 5`}>{'★'.repeat(Math.round(n))}{'☆'.repeat(5 - Math.round(n))}</span>
);

export const langKey = () => lang.value;
