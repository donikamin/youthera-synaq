import { useState } from 'preact/hooks';
import { x, tr } from '../i18n';
import {
  profile, saveProfile, ROLES, AGES, PLANS, GOALS, INTERESTS, EXPERIENCE, RANGES, HOURS,
  type Profile, type Interest, type Goal,
} from '../profile';
import { PLACES, nearestPlace, type PlaceKind } from '../data/region';
import { useMyLocation } from '../geo';
import { GoogleButton } from '../ui-auth';
import { go } from '../state';
import { logEvent } from '../api';
import { interestsFromText } from '../logic/rank';

// Анкета из семи коротких экранов: кто ты, возраст, где живёшь, что интересно, чего хочешь и сколько
// времени есть, немного о себе и в конце мягкий необязательный вопрос о планах на 2–3 года.
// Ничего не уходит на сервер: всё хранится только в телефоне.

const ICON: Record<string, string> = { school: '🎒', college: '🎓', graduate: '🧭', adult: '🏡', parent: '👪', employer: '🏢' };
const PLAN_ICON: Record<string, string> = { stay: '🏠', unsure: '🤔', leave: '🚆', back: '↩️' };
const GROUPS: { kind: PlaceKind; name: { ru: string; kk: string } }[] = [
  { kind: 'city', name: { ru: 'Города области', kk: 'Облыс қалалары' } },
  { kind: 'district', name: { ru: 'Районные центры', kk: 'Аудан орталықтары' } },
  { kind: 'village', name: { ru: 'Посёлки и сёла', kk: 'Кенттер мен ауылдар' } },
  { kind: 'kz', name: { ru: 'Все города Казахстана: если учишься или работаешь там', kk: 'Қазақстанның барлық қалалары: сонда оқысаң не жұмыс істесең' } },
  { kind: 'abroad', name: { ru: 'За рубежом', kk: 'Шетелде' } },
];

export function Onboarding({ step: stepRaw }: { step?: string }) {
  const [p, setP] = useState<Profile>({ ...profile.value });
  const total = 7;
  const step = Math.min(total - 1, Math.max(0, Number(stepRaw) || 0));
  const [find, setFind] = useState('');
  const [allKz, setAllKz] = useState(false);
  const set = (patch: Partial<Profile>) => setP({ ...p, ...patch });
  const next = () => {
    saveProfile(p);
    logEvent('ob_step', String(step));
    go(step === 0 && p.role === 'employer' ? '/org' : `/start/${step + 1}`);
  };
  const back = () => (step === 0 ? go('/') : go(`/start/${step - 1}`));

  const finish = () => {
    saveProfile({ ...p, done: true });
    logEvent('profile_done');
    logEvent('matched');
    go('/feed');
  };

  const canNext = [
    true,
    true,
    !!(p.place || p.placeOther.trim()),
    p.interests.length > 0 || p.interestsOther.trim().length > 2,
    p.goals.length > 0,
    true,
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
            <p class="muted">{x('Город, посёлок или село. Если учишься в другом городе, выбери его: покажем, что есть дома, и честно скажем, сколько ехать.', 'Қала, кент не ауыл. Басқа қалада оқысаң, соны таңда: үйде не барын көрсетіп, қанша жүру керегін адал айтамыз.')}</p>
            <button class="btn dark" onClick={() => useMyLocation(() => { const g = profile.value.geo; if (g) set({ geo: g, place: nearestPlace(g).id }); })}>
              📍 {x('Определить по геолокации', 'Геолокация бойынша анықтау')}
            </button>
            <p class="small muted">{x('Точка останется только в телефоне: так расстояние до ПНХЗ или хаба будет точным, а не от центра города.', 'Нүкте тек телефонда қалады: сонда ПМХЗ-ға не хабқа дейінгі қашықтық қала орталығынан емес, дәл болады.')}</p>
            {p.geo && <div class="card accent small">{x(`Нашли: рядом с местом «${tr(nearestPlace(p.geo).name)}». Расстояния будут от тебя.`, `Таптық: «${tr(nearestPlace(p.geo).name)}» маңында. Қашықтық сенен есептеледі.`)}</div>}
            <input type="search" value={find} onInput={(e) => setFind((e.target as HTMLInputElement).value)} placeholder={x('Найти: Майкаин, Рудный, Карагандинская…', 'Іздеу: Майқайың, Рудный, Қарағанды…')} aria-label={x('Поиск места', 'Жерді іздеу')} />
            {GROUPS.map((g) => {
              const q = find.trim().toLowerCase();
              const all = PLACES.filter((pl) => pl.kind === g.kind && (!q || `${pl.name.ru} ${pl.name.kk} ${pl.region?.ru ?? ''} ${pl.region?.kk ?? ''}`.toLowerCase().includes(q)));
              if (!all.length) return null;
              const long = g.kind === 'kz' && !q && !allKz;
              const items = long ? all.filter((pl, i) => i < 12 || pl.id === p.place) : all;
              return (
                <div class="stack-sm">
                  <div class="label">{tr(g.name)}{g.kind === 'kz' ? ` · ${all.length}` : ''}</div>
                  <div class="row wrap">
                    {items.map((pl) => (
                      <button class="pill" aria-pressed={p.place === pl.id} onClick={() => set({ place: pl.id, geo: null })}>
                        {tr(pl.name)}{pl.region && pl.kind !== 'kz' ? <span class="muted"> · {tr(pl.region)}</span> : null}
                      </button>
                    ))}
                    {long && <button class="pill" onClick={() => setAllKz(true)}>{x(`Все ${all.length} городов`, `Барлық ${all.length} қала`)} ▾</button>}
                  </div>
                </div>
              );
            })}
            <label class="field">
              <span>{x('Нет в списке? Напиши своё село (необязательно)', 'Тізімде жоқ па? Ауылыңды жаз (міндетті емес)')}</span>
              <input type="text" maxLength={40} value={p.placeOther} onInput={(e) => set({ placeOther: (e.target as HTMLInputElement).value })} placeholder={x('и выбери ближайшее место выше', 'және жоғарыдан ең жақын жерді таңда')} />
            </label>
          </>
        )}

        {step === 3 && (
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

        {step === 4 && (
          <>
            <h1>{x('Чего хочешь сейчас?', 'Қазір не қалайсың?')}</h1>
            <p class="muted">{x('Можно несколько. От этого зависит, что мы поставим первым.', 'Бірнешеуін таңдауға болады. Бірінші не қоятынымыз осыған байланысты.')}</p>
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
            <h2 style={{ marginTop: '24px' }}>{x('Сколько времени в неделю есть?', 'Аптасына қанша уақытың бар?')}</h2>
            <div class="row wrap" role="radiogroup" aria-label={x('Часы в неделю', 'Аптасына сағат')}>
              {HOURS.map((h) => <button class="pill" role="radio" aria-checked={p.hours === h.v} aria-pressed={p.hours === h.v} onClick={() => set({ hours: h.v })}>{tr(h.name)}</button>)}
            </div>
            <h2 style={{ marginTop: '24px' }}>{x('Как далеко готов ездить?', 'Қаншалықты алысқа бара аласың?')}</h2>
            <div class="stack-sm" role="radiogroup" aria-label={x('Расстояние', 'Қашықтық')}>
              {RANGES.map((rg) => (
                <button class="choice" style={{ minHeight: '52px' }} role="radio" aria-checked={p.range === rg.id} onClick={() => set({ range: rg.id })}>
                  <span><b style={{ fontWeight: 500 }}>{tr(rg.name)}</b><span class="small muted">{tr(rg.hint)}</span></span>
                </button>
              ))}
            </div>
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
        {step === 6 && (
          <>
            <div class="label">{x('Последний вопрос, можно пропустить', 'Соңғы сұрақ, өткізіп жіберуге болады')}</div>
            <h1>{x('Где ты видишь себя через 2–3 года?', '2–3 жылдан кейін өзіңді қай жерде көресің?')}</h1>
            <p class="muted">{x('Здесь нет правильного ответа. Если думаешь об отъезде, покажем честное сравнение: сколько остаётся после аренды и еды здесь и в Астане. Если уже уехал(а), покажем, что есть дома.', 'Мұнда дұрыс жауап жоқ. Кетуді ойласаң, адал салыстыру көрсетеміз: жалдау мен тамақтан кейін мұнда және Астанада қанша қалады. Кетіп қалсаң, үйде не барын көрсетеміз.')}</p>
            <div class="plans">
              {PLANS.map((pl) => (
                <button class="choice" aria-pressed={p.plan === pl.id} onClick={() => set({ plan: pl.id })}>
                  <span class="ic" aria-hidden="true">{PLAN_ICON[pl.id]}</span>
                  <b>{tr(pl.name)}</b>
                </button>
              ))}
            </div>
            <div class="card soft stack-sm" style={{ marginTop: '20px' }}>
              <b>{x('Сохранить подбор на других устройствах?', 'Таңдауды басқа құрылғыларда сақтау керек пе?')}</b>
              <span class="small muted">{x('Необязательно. Без входа всё работает и хранится в этом телефоне.', 'Міндетті емес. Кірмесең де бәрі жұмыс істейді, осы телефонда сақталады.')}</span>
              <GoogleButton />
            </div>
          </>
        )}
      </div>

      <div class="ob-foot">
        {step < total - 1
          ? <button class="btn primary" disabled={!canNext} onClick={next}>{x('Дальше', 'Әрі қарай')}</button>
          : <button class="btn primary" onClick={finish}>{x('Показать, куда мне пойти', 'Қайда баратынымды көрсету')}</button>}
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
