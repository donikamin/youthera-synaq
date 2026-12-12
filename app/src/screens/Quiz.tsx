import { useState } from 'preact/hooks';
import { t, tr } from '../i18n';
import { TAGS, type Tag } from '../data/catalog';
import type { AgeBand, TimeBudget } from '../logic/match';
import { answers, saveAnswers, go } from '../state';
import { logEvent } from '../api';

// Три коротких шага, без регистрации. Спрашиваем только то, что меняет подбор.
export function Quiz() {
  const prev = answers.value;
  const [step, setStep] = useState(0);
  const [age, setAge] = useState<AgeBand | null>(prev?.age ?? null);
  const [tags, setTags] = useState<Tag[]>(prev?.tags ?? []);
  const [time, setTime] = useState<TimeBudget | null>(prev?.time ?? null);

  const toggle = (id: Tag) =>
    setTags((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : cur.length >= 4 ? cur : [...cur, id]));

  const finish = () => {
    if (!age || !time || !tags.length) return;
    saveAnswers({ age, tags, time });
    logEvent('matched');
    go('/results');
  };

  const canNext = step === 0 ? !!age : step === 1 ? tags.length > 0 : !!time;

  return (
    <>
      <div class="progress" aria-label={`${t('step')} ${step + 1} ${t('of')} 3`}>
        {[0, 1, 2].map((i) => <span class={i <= step ? 'on' : ''} />)}
      </div>

      {step === 0 && (
        <>
          <h1>{t('qAge')}</h1>
          <p class="muted small">{t('qAgeHint')}</p>
          <div class="choices">
            {(['12-13', '14-15', '16-17'] as AgeBand[]).map((a) => (
              <button class="choice" aria-pressed={age === a} onClick={() => { setAge(a); setStep(1); }}>
                <b>{t(a === '12-13' ? 'age1213' : a === '14-15' ? 'age1415' : 'age1617')}</b>
              </button>
            ))}
          </div>
        </>
      )}

      {step === 1 && (
        <>
          <h1>{t('qTags')}</h1>
          <p class="muted small">{t('qTagsHint')} <b>{tags.length}/4</b></p>
          <div class="choices">
            {TAGS.map((x) => (
              <button class="choice" aria-pressed={tags.includes(x.id)} onClick={() => toggle(x.id)}>
                <span class="ic" aria-hidden="true">{x.icon}</span>
                <span>{tr(x.label)}</span>
              </button>
            ))}
          </div>
        </>
      )}

      {step === 2 && (
        <>
          <h1>{t('qTime')}</h1>
          <div class="choices">
            {(['short', 'long'] as TimeBudget[]).map((x) => (
              <button class="choice" aria-pressed={time === x} onClick={() => setTime(x)}>
                <span class="ic" aria-hidden="true">{x === 'short' ? '⏱️' : '🗓️'}</span>
                <span><b>{t(x === 'short' ? 'timeShort' : 'timeLong')}</b><span class="small muted">{t(x === 'short' ? 'timeShortHint' : 'timeLongHint')}</span></span>
              </button>
            ))}
          </div>
        </>
      )}

      <div class="row actions">
        <button class="btn ghost" onClick={() => (step === 0 ? go('/') : setStep(step - 1))}>{t('back')}</button>
        {step < 2
          ? <button class="btn" disabled={!canNext} onClick={() => setStep(step + 1)}>{t('next')}</button>
          : <button class="btn" disabled={!canNext} onClick={finish}>{t('showPaths')}</button>}
      </div>
    </>
  );
}
