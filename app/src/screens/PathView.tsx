import { useEffect } from 'preact/hooks';
import { t, tr, lang } from '../i18n';
import { ORGS, FORMATS, pathById, type Probe } from '../data/catalog';
import { answers, slots, slotsLoaded } from '../state';
import { ageMin } from '../logic/match';
import { allowedForAge } from '../logic/safety';
import { fmtTenge } from '../logic/compare';
import { logEvent } from '../api';
import { fmtDateTime } from '../logic/format';

export const fmtDate = (iso: string) => fmtDateTime(iso, lang.value);

function ProbeCard({ pr }: { pr: Probe }) {
  const org = ORGS[pr.org];
  const age = answers.value ? ageMin(answers.value.age) : 16;
  const check = allowedForAge(pr, age);
  const my = slots.value.filter((s) => s.probe_id === pr.id);
  const f = FORMATS[pr.format];
  return (
    <div class="card">
      <div class="chips" style="margin:0 0 8px">
        <span class="chip amber">{tr(f.label)}</span>
        <span class="chip">{pr.minAge}+ {t('ageFrom')}</span>
        {!org.partnerConfirmed && <span class="chip grey">{t('demo')}</span>}
      </div>
      <h3>{tr(pr.title)}</h3>
      <p class="small">{tr(pr.what)}</p>
      <p class="tiny">🏢 {tr(org.name)} · {tr(org.address)}</p>
      {!check.ok ? (
        <p class="errbox small">{t('err_too_young')}</p>
      ) : my.length === 0 ? (
        <p class="small muted">{slotsLoaded.value ? t('noSlots') : '…'}</p>
      ) : (
        <>
          <p class="small" style="margin:8px 0 0">📅 {fmtDate(my[0].starts_at)}{my.length > 1 ? ` +${my.length - 1}` : ''}</p>
          <a class="btn" style="margin-top:10px" href={`#/book/${pr.id}`}>{t('book')}</a>
        </>
      )}
    </div>
  );
}

export function PathView({ id }: { id: string }) {
  const p = pathById(id);
  useEffect(() => { if (p) logEvent('path_opened', p.id); }, [id]);
  if (!p) return <p>404</p>;
  const anyDemo = p.probes.some((x) => !ORGS[x.org].partnerConfirmed);
  return (
    <>
      <a class="small" href="#/results">{t('back')}</a>
      <h1>{tr(p.title)}</h1>
      <p class="muted">{tr(p.short)}</p>

      <h2>{t('whatDo')}</h2>
      <p>{tr(p.day)}</p>

      <h2>{t('money')}</h2>
      <div class="card">
        <div class="money">~{fmtTenge(p.wage.value, lang.value)}</div>
        <p class="small muted" style="margin:0">{tr(p.wage.label)}, {p.wage.date}. <a href={p.wage.source} target="_blank" rel="noopener">{t('source')}</a></p>
        {p.start && (
          <p class="small" style="margin:8px 0 0">{tr(p.start.label)}. <a href={p.start.source} target="_blank" rel="noopener">{t('source')}</a></p>
        )}
        <a class="btn ghost sm" style="margin-top:12px" href="#/compare">⚖️ {t('compare')}</a>
      </div>

      <h2>{t('whoHires')}</h2>
      <p>{p.employers.map((e) => tr(ORGS[e].name)).join(' · ')}</p>
      <p class="small muted">{tr(p.employersNote)}</p>

      <h2>{t('whereStudy')}</h2>
      <p><span class={'chip ' + (p.studyLocal ? 'ok' : 'grey')}>{t(p.studyLocal ? 'studyHere' : 'studyAway')}</span></p>
      <p>{tr(p.study)}</p>

      <h2>{t('probes')}</h2>
      {anyDemo && <p class="note">{t('demoNote')}</p>}
      <div class="stack" style="margin-top:10px">{p.probes.map((pr) => <ProbeCard pr={pr} />)}</div>
    </>
  );
}
