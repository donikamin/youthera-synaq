import { t } from '../i18n';
import { answers } from '../state';
import { myBookings } from '../api';

export function Home() {
  const hasAnswers = !!answers.value;
  const nBookings = myBookings().length;
  return (
    <>
      <section class="hero">
        <div class="stripe" />
        <h1>{t('heroTitle')}</h1>
        <p>{t('heroText')}</p>
        <div class="stack" style="margin-top:16px">
          <a class="btn" href="#/quiz">{t('start')}</a>
          {hasAnswers && <a class="btn ghost" style="color:#fff" href="#/results">{t('results')}</a>}
        </div>
      </section>

      <p class="small muted" style="margin-top:16px">{t('leaveOk')}</p>

      <nav class="links">
        <a href="#/my">📌 {t('haveCode')}{nBookings ? ` (${nBookings})` : ''}</a>
        <a href="#/paths">🧭 {t('allPaths')}</a>
        <a href="#/city">🏙️ {t('aboutCity')}</a>
        <a href="#/compare">⚖️ {t('compare')}</a>
        <a href="#/safety">🛡️ {t('safety')}</a>
        <a href="#/org">🏢 {t('forOrgs')}</a>
      </nav>

      <footer class="foot">
        YouthEra Hackathon 2026 · <a href="#/metrics">{t('metrics')}</a> · <a href="https://github.com/donikamin/youthera-synaq" target="_blank" rel="noopener">GitHub</a>
      </footer>
    </>
  );
}
