import { useState } from 'preact/hooks';
import { x, tr } from '../i18n';
import {
  profile, saveProfile, ROLES, AGES, PLANS, GOALS, INTERESTS, EXPERIENCE,
  type Profile, type Interest, type Goal,
} from '../profile';
import { PLACES } from '../data/region';
import { go } from '../state';
import { logEvent } from '../api';
import { interestsFromText } from '../logic/rank';

// Анкета из шести экранов. У каждого свой вид: роли списком, возраст лесенкой,
// место списком городов и районов, план плитками, интересы мозаикой, опыт и хобби своими словами.
// Ничего не уходит на сервер: всё хранится только в телефоне.

const ICON: Record<string, string> = { school: '🎒', college: '🎓', graduate: '🧭', adult: '🏡', parent: '👪', employer: '🏢' };
const PLAN_ICON: Record<string, string> = { stay: '🏠', unsure: '🤔', leave: '🚆', back: '↩️' };

export function Onboarding({ step: stepRaw }: { step?: string }) {
  const [p, setP] = useState<Profile>({ ...profile.value });
  const step = Math.min(5, Math.max(0, Number(stepRaw) || 0));
  const set = (patch: Partial<Profile>) => setP({ ...p, ...patch });
  const next = () => {
    saveProfile(p);
    go(step === 0 && p.role === 'employer' ? '/org' : `/start/${step + 1}`);
  };
  const back = () => (step === 0 ? go('/') : go(`/start/${step - 1}`));

  const finish = () => {
    saveProfile({ ...p, done: true });
    logEvent('profile_done');
    logEvent('matched');
    go('/feed');
  };

  const total = 6;
  const canNext = [
    true,
    true,
    !!(p.place || p.placeOther.trim()),
    p.goals.length > 0,
    p.interests.length > 0 || p.interestsOther.trim().length > 2,
    true,
  ][step];

  return (
    <div class="page bare fade" key={step}>
      <div class="ob-head">
        <button class="iconbtn" onClick={back} aria-label={x('Назад', 'Артқа')}>←</button>
        <div class="ob-bar" role="progressbar" aria-valuemin={1} aria-valuemax={total} aria-valuenow={step + 1}>
          <i style={{ width: `${((step + 1) / total) * 100}%` }} />
        </div>
        <span class="label">{step + 1}/{total}</span>
      </div>

      <div class="stack" style={{ marginTop: '24px' }}>
        {step === 0 && (
          <>
            <h1>{x('Кто ты?', 'Сен кімсің?')}</h1>
            <p class="muted">{x('От этого зависит, что мы покажем: школьнику экскурсии и пробы, выпускнику практику и работу.', 'Не көрсететініміз осыған байланысты: оқушыға экскурсия мен сынақ, түлекке практика мен жұмыс.')}</p>
            <div class="stack-sm">
              {ROLES.map((r) => (
                <button class="choice" aria-pressed={p.role === r.id} onClick={() => set({ role: r.id })}>
                  <span class="ic" aria-hidden="true">{ICON[r.id]}</span>
                  <span><b>{tr(r.name)}</b><span class="small muted">{tr(r.hint)}</span></span>
                </button>
              ))}
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <h1>{p.role === 'parent' ? x('Сколько лет ребёнку?', 'Балаңыз неше жаста?') : x('Сколько тебе лет?', 'Жасың нешеде?')}</h1>
            <p class="muted">{x('Только группа возраста, без даты рождения. Нужна, чтобы не показывать то, куда ещё рано.', 'Туған күн емес, тек жас тобы. Әлі ерте жерлерді көрсетпеу үшін керек.')}</p>
            <div class="ladder" role="group" aria-label={x('Возраст', 'Жас')}>
              {AGES.map((a, i) => (
                <button aria-pressed={p.age === a.id} onClick={() => set({ age: a.id })} style={{ height: `${34 + i * 11}%` }}>
                  <span>{a.id === 'u12' ? '<12' : a.id}</span>
                </button>
              ))}
            </div>
            <p class="small muted" style={{ textAlign: 'center' }}>{tr(AGES.find((a) => a.id === p.age)!.name)}</p>
          </>
        )}

        {step === 2 && (
          <>
            <h1>{x('Где ты живёшь?', 'Қай жерде тұрасың?')}</h1>
            <p class="muted">{x('Павлодарская область: город или район. Так мы поставим ближние места выше.', 'Павлодар облысы: қала не аудан. Жақын жерлерді жоғары қоямыз.')}</p>
            <div class="label">{x('Города', 'Қалалар')}</div>
            <div class="row wrap">
              {PLACES.filter((pl) => pl.kind === 'city').map((pl) => (
                <button class="pill" aria-pressed={p.place === pl.id} onClick={() => set({ place: pl.id })}>{tr(pl.name)}</button>
              ))}
            </div>
            <div class="label">{x('Районы', 'Аудандар')}</div>
            <div class="row wrap">
              {PLACES.filter((pl) => pl.kind === 'district').map((pl) => (
                <button class="pill" aria-pressed={p.place === pl.id} onClick={() => set({ place: pl.id })}>{tr(pl.name)}</button>
              ))}
            </div>
            <label class="field">
              <span>{x('Село или посёлок (необязательно)', 'Ауыл не кент (міндетті емес)')}</span>
              <input type="text" maxLength={40} value={p.placeOther} onInput={(e) => set({ placeOther: (e.target as HTMLInputElement).value })} placeholder={x('например, Шарбакты', 'мысалы, Шарбақты')} />
            </label>
          </>
        )}

        {step === 3 && (
          <>
            <h1>{x('Остаться или уехать?', 'Қалу ма, кету ме?')}</h1>
            <p class="muted">{x('Любой ответ нормальный. Если думаешь уехать, покажем честное сравнение денег с другими городами.', 'Кез келген жауап қалыпты. Кетуді ойласаң, басқа қалалармен ақшаны адал салыстырып береміз.')}</p>
            <div class="plans">
              {PLANS.map((pl) => (
                <button class="choice" aria-pressed={p.plan === pl.id} onClick={() => set({ plan: pl.id })}>
                  <span class="ic" aria-hidden="true">{PLAN_ICON[pl.id]}</span>
                  <b>{tr(pl.name)}</b>
                </button>
              ))}
            </div>
            <h2 style={{ marginTop: '28px' }}>{x('Чего хочешь сейчас?', 'Қазір не қалайсың?')}</h2>
            <p class="small muted">{x('Можно несколько.', 'Бірнешеуін таңдауға болады.')}</p>
            <div class="stack-sm">
              {GOALS.map((g) => {
                const on = p.goals.includes(g.id);
                return (
                  <button class="choice" style={{ minHeight: '52px' }} aria-pressed={on}
                    onClick={() => set({ goals: on ? p.goals.filter((v) => v !== g.id) : [...p.goals, g.id as Goal] })}>
                    <b style={{ fontWeight: 500 }}>{tr(g.name)}</b>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {step === 4 && (
          <>
            <h1>{x('Что тебе интересно?', 'Саған не қызық?')}</h1>
            <p class="muted">{x('Выбери сколько хочешь. Не нашёл своего? Напиши ниже своими словами.', 'Қалағаныңша таңда. Өзіңдікі жоқ па? Төменде өз сөзіңмен жаз.')}</p>
            <div class="tiles">
              {INTERESTS.map((i) => {
                const on = p.interests.includes(i.id);
                return (
                  <button class="tile" aria-pressed={on}
                    onClick={() => set({ interests: on ? p.interests.filter((v) => v !== i.id) : [...p.interests, i.id as Interest] })}>
                    <span class="e" aria-hidden="true">{i.icon}</span>{tr(i.name)}
                  </button>
                );
              })}
            </div>
            <label class="field">
              <span>{x('Своими словами', 'Өз сөзіңмен')}</span>
              <textarea maxLength={300} value={p.interestsOther}
                onInput={(e) => set({ interestsOther: (e.target as HTMLTextAreaElement).value })}
                placeholder={x('например: люблю лошадей и хочу свою ферму; монтирую видео для тиктока', 'мысалы: жылқыны жақсы көремін, өз шаруашылығым болсын; тиктокқа бейне құрастырамын')} />
            </label>
            <TextHints text={p.interestsOther} chosen={p.interests} onAdd={(i) => set({ interests: [...p.interests, i] })} />
          </>
        )}

        {step === 5 && (
          <>
            <h1>{x('Немного о тебе', 'Өзің туралы аздап')}</h1>
            <p class="muted">{x('Опыт нужен, чтобы честно показать деньги: новичку и опытному платят по-разному.', 'Тәжірибе ақшаны адал көрсету үшін керек: жаңадан бастаушы мен тәжірибеліге әртүрлі төлейді.')}</p>
            <div class="stack-sm" role="radiogroup" aria-label={x('Опыт', 'Тәжірибе')}>
              {EXPERIENCE.map((e) => (
                <button class="choice" style={{ minHeight: '52px' }} role="radio" aria-checked={p.experience === e.id} onClick={() => set({ experience: e.id })}>
                  <b style={{ fontWeight: 500 }}>{tr(e.name)}</b>
                </button>
              ))}
            </div>
            <label class="field">
              <span>{x('Что уже умеешь', 'Не істей аласың')}</span>
              <textarea maxLength={300} value={p.skills} onInput={(e) => set({ skills: (e.target as HTMLTextAreaElement).value })}
                placeholder={x('например: вожу трактор с отцом, знаю Excel, помогаю в магазине', 'мысалы: әкеммен трактор айдаймын, Excel білемін, дүкенде көмектесемін')} />
            </label>
            <label class="field">
              <span>{x('Хобби', 'Хоббиің')}</span>
              <textarea maxLength={300} value={p.hobbies} onInput={(e) => set({ hobbies: (e.target as HTMLTextAreaElement).value })}
                placeholder={x('например: футбол, рисую, собираю компьютеры', 'мысалы: футбол, сурет саламын, компьютер құрастырамын')} />
            </label>
            <label class="field">
              <span>{x('Имя для сообщений организациям (необязательно)', 'Ұйымдарға хабарламаға арналған атың (міндетті емес)')}</span>
              <input type="text" maxLength={30} value={p.name} onInput={(e) => set({ name: (e.target as HTMLInputElement).value })} autocomplete="given-name" />
            </label>
            <p class="small muted">{x('Всё это хранится только в твоём телефоне. Удалить можно в разделе «Я».', 'Бұлардың бәрі тек телефоныңда сақталады. «Мен» бөлімінде өшіруге болады.')}</p>
          </>
        )}
      </div>

      <div class="ob-foot">
        {step < 5
          ? <button class="btn primary" disabled={!canNext} onClick={next}>{x('Дальше', 'Әрі қарай')}</button>
          : <button class="btn primary" onClick={finish}>{x('Показать мои возможности', 'Мүмкіндіктерімді көрсету')}</button>}
      </div>
    </div>
  );
}

// Подсказка: что мы поняли из свободного текста, и кнопка добавить это в интересы
function TextHints({ text, chosen, onAdd }: { text: string; chosen: Interest[]; onAdd: (i: Interest) => void }) {
  const found = interestsFromText(text).filter((i) => !chosen.includes(i));
  if (!found.length) return null;
  return (
    <div class="card accent stack-sm">
      <div class="small">{x('Похоже, тебе подойдёт ещё:', 'Саған мыналар да сай келетін сияқты:')}</div>
      <div class="row wrap">
        {found.map((i) => {
          const it = INTERESTS.find((v) => v.id === i)!;
          return <button class="pill" onClick={() => onAdd(i)}>+ {it.icon} {tr(it.name)}</button>;
        })}
      </div>
    </div>
  );
}
