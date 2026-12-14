import { useMemo, useState } from 'preact/hooks';
import { x, tr } from '../i18n';
import { ORGS, OPPS } from '../data/opps';
import { PLACES, distanceKm } from '../data/region';
import { profile } from '../profile';
import { homePoint } from '../logic/rank';
import { kmShort } from '../ui';
import { useMyLocation } from '../geo';
import { LeafMap } from '../LeafMap';

// Все места на одной карте без рекламы (OpenStreetMap). Нажми на точку: откроется название и ссылка.
export function MapTab() {
  const p = profile.value;
  const home = homePoint(p);
  const [area, setArea] = useState<string>('all');

  const orgs = useMemo(() => ORGS.filter((o) => area === 'all' || o.place === area)
    .map((o) => ({ o, km: home && !o.everywhere ? distanceKm(home.pt, o) : null, n: OPPS.filter((q) => q.org === o.id).length }))
    .filter((v) => v.n > 0)
    .sort((a, b) => (a.km ?? 1e6) - (b.km ?? 1e6)), [area, p.geo, p.place]);
  const pins = orgs.filter(({ o }) => !o.everywhere).map(({ o, n }) => {
    const first = OPPS.find((q) => q.org === o.id);
    return { lat: o.lat, lon: o.lon, label: `${tr(o.name)}${n > 1 ? ` (${n})` : ''}`, href: first ? `#/o/${first.id}` : undefined };
  });
  const areas = PLACES.filter((pl) => ORGS.some((o) => o.place === pl.id));

  return (
    <div class="page stack-lg fade">
      <section class="stack-sm">
        <h1>{x('Карта возможностей', 'Мүмкіндіктер картасы')}</h1>
        <p class="muted">{p.geo ? x('Расстояния по прямой от твоей точки.', 'Қашықтық сенің нүктеңнен түзу сызықпен.') : x('Расстояния появятся, если покажешь, где ты. Точка остаётся в телефоне.', 'Қайда екеніңді көрсетсең, қашықтық шығады. Нүкте телефонда қалады.')}
          {!p.geo && <> <button class="link" onClick={() => useMyLocation()}>{x('Показать, что рядом', 'Жақынын көрсету')}</button></>}</p>
      </section>
      <div class="scroller" role="group" aria-label={x('Город', 'Қала')}>
        <button class="pill" aria-pressed={area === 'all'} onClick={() => setArea('all')}>{x('Всё', 'Барлығы')}</button>
        {areas.map((pl) => <button class="pill" aria-pressed={area === pl.id} onClick={() => setArea(pl.id)}>{tr(pl.name)}</button>)}
      </div>
      <div class="mapbox tall"><LeafMap pins={pins} me={p.geo} height={420} /></div>
      <section class="stack-sm">
        <h2>{p.geo ? x('Ближе всего к тебе', 'Саған ең жақыны') : x('Все места', 'Барлық орындар')}</h2>
        {orgs.map(({ o, km, n }) => {
          const first = OPPS.find((q) => q.org === o.id);
          return (
            <a class="card row" href={first ? `#/o/${first.id}` : '#/feed'} style={{ textDecoration: 'none' }}>
              <span class="stack-sm" style={{ flex: 1 }}>
                <b>{tr(o.name)}</b>
                <span class="small muted">{tr(o.address)}</span>
                {first && <span class="small">{tr(first.title)}{n > 1 ? x(` и ещё ${n - 1}`, ` және тағы ${n - 1}`) : ''}</span>}
              </span>
              {km !== null && p.geo && <span class="chip">{kmShort(km)}</span>}
            </a>
          );
        })}
      </section>
    </div>
  );
}
