import { t, tr } from '../i18n';
import { PATHS, TAGS, type Path } from '../data/catalog';
import { matchPaths, scorePath, type Match } from '../logic/match';
import { answers, slots } from '../state';
import { fmtTenge } from '../logic/compare';
import { lang } from '../i18n';
import { useEffect } from 'preact/hooks';
import { fmtDay } from '../logic/format';

const tagLabel = (id: string) => {
  const x = TAGS.find((y) => y.id === id);
  return x ? `${x.icon} ${tr(x.label)}` : id;
};

function nextDate(path: Path): string | null {
  const ids = new Set(path.probes.map((p) => p.id));
  const s = slots.value.find((x) => ids.has(x.probe_id));
  if (!s) return null;
  return fmtDay(s.starts_at, lang.value);
}

function PathCard({ m, hidePct }: { m: Match; hidePct?: boolean }) {
  const p = m.path;
  const d = nextDate(p);
  return (
    <a class="card" href={`#/path/${p.id}`}>
      <div class="match">
        {!hidePct && <div class="pct" style={`--p:${m.score}`} aria-label={`${m.score}% ${t('match')}`}><b>{m.score}%</b></div>}
        <div style="flex:1">
          <h3>{tr(p.title)}</h3>
          <p class="small muted" style="margin:0">{tr(p.short)}</p>
          {!hidePct && m.reasons.length > 0 && <p class="tiny" style="margin:6px 0 0">{t('because')}: {m.reasons.map(tagLabel).join(', ')}</p>}
          <div class="chips">
            <span class={'chip ' + (p.studyLocal ? 'ok' : 'grey')}>{t(p.studyLocal ? 'studyHere' : 'studyAway')}</span>
            <span class="chip">~{fmtTenge(p.wage.value, lang.value)}</span>
            {m.noProbeForAge
              ? <span class="chip grey">{t('noProbeAge')}</span>
              : d && <span class="chip amber">📅 {d}</span>}
          </div>
        </div>
      </div>
    </a>
  );
}

export function Results() {
  const a = answers.value;
  useEffect(() => { if (!a) location.hash = '/quiz'; }, [a]);
  if (!a) return null;
  const list = matchPaths(a, PATHS, 3);
  return (
    <>
      <h1>{t('results')}</h1>
      <p class="muted small">{t('resultsHint')}</p>
      <div class="stack">{list.map((m) => <PathCard m={m} />)}</div>
      <div class="row" style="margin-top:16px">
        <a class="btn ghost sm" href="#/quiz">{t('retake')}</a>
        <a class="btn ghost sm" href="#/paths">{t('allPaths')}</a>
      </div>
      <p class="small muted" style="margin-top:16px">{t('leaveOk')}</p>
    </>
  );
}

export function AllPaths() {
  const a = answers.value ?? { age: '16-17' as const, tags: [], time: 'long' as const };
  // все пути; без ответов в алфавитном порядке и без процентов
  const list = PATHS.map((p) => scorePath(p, a))
    .sort((x, y) => (answers.value ? y.score - x.score : tr(x.path.title).localeCompare(tr(y.path.title))));
  return (
    <>
      <h1>{t('allPaths')}</h1>
      <div class="stack">{list.map((m) => <PathCard m={m} hidePct={!answers.value} />)}</div>
    </>
  );
}
