import { useState } from 'preact/hooks';
import { x, tr } from '../i18n';
import { ORGS, OPPS } from '../data/opps';
import { PLACES, placeById, distanceKm } from '../data/region';
import { profile } from '../profile';
import { logEvent } from '../api';

// Все места на одной карте Яндекса (без ключа API). Карта грузится по нажатию: бережём трафик.
export function MapTab() {
  const home = placeById(profile.value.place) ?? PLACES[0];
  const [area, setArea] = useState<string>('all');
  const [on, setOn] = useState(false);

  const orgs = ORGS.filter((o) => area === 'all' || o.place === area)
    .map((o) => ({ o, km: Math.round(distanceKm(home, o)), n: OPPS.filter((p) => p.org === o.id).length }))
    .sort((a, b) => a.km - b.km);
  const pts = orgs.map(({ o }) => `${o.lon}%2C${o.lat}%2Cpm2gnm`).join('~');
  const c = area === 'all' ? { lat: 52.0, lon: 76.6, z: 7 } : { ...placeById(area)!, z: 12 };
  const src = `https://yandex.ru/map-widget/v1/?ll=${c.lon}%2C${c.lat}&z=${c.z}&pt=${pts}`;
  const areas = PLACES.filter((p) => ORGS.some((o) => o.place === p.id));

  return (
    <div class="page stack-lg fade">
      <section class="stack-sm">
        <h1>{x('Карта возможностей', 'Мүмкіндіктер картасы')}</h1>
        <p class="muted">{x(`${ORGS.length} организаций Павлодарской области. Расстояние считаем от: ${tr(home.name)}.`, `Павлодар облысының ${ORGS.length} ұйымы. Қашықтықты есептейміз: ${tr(home.name)}.`)}</p>
      </section>
      <div class="scroller" role="group" aria-label={x('Город', 'Қала')}>
        <button class="pill" aria-pressed={area === 'all'} onClick={() => setArea('all')}>{x('Вся область', 'Бүкіл облыс')}</button>
        {areas.map((p) => <button class="pill" aria-pressed={area === p.id} onClick={() => setArea(p.id)}>{tr(p.name)}</button>)}
      </div>
      <div class="mapbox tall">
        {on ? <iframe title={x('Карта организаций', 'Ұйымдар картасы')} src={src} loading="lazy" allowFullScreen />
          : (
            <div class="mapph" style={{ height: '420px' }}>
              <span style={{ fontSize: '40px' }} aria-hidden="true">🗺</span>
              <button class="btn dark" onClick={() => { setOn(true); logEvent('map_opened'); }}>{x('Показать карту', 'Картаны көрсету')}</button>
              <span class="small muted">{x('Около 1 МБ трафика', 'Шамамен 1 МБ трафик')}</span>
            </div>
          )}
      </div>
      <section class="stack-sm">
        {orgs.map(({ o, km, n }) => {
          const first = OPPS.find((p) => p.org === o.id);
          return (
            <a class="card row" href={first ? `#/o/${first.id}` : '#/feed'} style={{ textDecoration: 'none' }}>
              <span class="stack-sm" style={{ flex: 1 }}>
                <b>{tr(o.name)}</b>
                <span class="small muted">{tr(o.address)} · {tr(placeById(o.place)!.name)}</span>
                <span class="small">{x(`${n} возможн.`, `${n} мүмкіндік`)}</span>
              </span>
              <span class="chip">{km < 1 ? x('рядом', 'жақын') : `${km} км`}</span>
            </a>
          );
        })}
      </section>
    </div>
  );
}
