import { useMemo, useState } from 'preact/hooks';
import { x, tr } from '../i18n';
import { ORGS, OPPS, typeById } from '../data/opps';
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
    return { lat: o.lat, lon: o.lon, label: tr(o.name), sub: first ? `${tr(first.title)}${n > 1 ? x(` и ещё ${n - 1}`, ` және тағы ${n - 1}`) : ''}` : undefined, icon: first ? typeById(first.type).icon : '📍', href: first ? `#/o/${first.id}` : undefined };
  });
  const areas = PLACES.filter((pl) => ORGS.some((o) => o.place === pl.id));

  return (
    <div class="page stack-lg fade">
      <section class="row">
        <h1 style={{ fontSize: '26px', flex: 1 }}>{x('Карта', 'Карта')}</h1>
        <select class="areasel" value={area} onChange={(e) => setArea((e.target as HTMLSelectElement).value)} aria-label={x('Город или район', 'Қала не аудан')}>
          <option value="all">{x('Вся область', 'Бүкіл облыс')}</option>
          {areas.map((pl) => <option value={pl.id}>{tr(pl.name)}</option>)}
        </select>
      </section>
      <div class="mapbox tall"><LeafMap pins={pins} me={p.geo} height={440} /></div>
      {!p.geo && (
        <div class="card soft row">
          <span class="small" style={{ flex: 1 }}>{x('Покажи, где ты, и увидишь километры до мест. Точка остаётся в телефоне.', 'Қайда екеніңді көрсетсең, километр шығады. Нүкте телефонда қалады.')}</span>
          <button class="btn sm dark" onClick={() => useMyLocation()}>{x('Показать', 'Көрсету')}</button>
        </div>
      )}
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
