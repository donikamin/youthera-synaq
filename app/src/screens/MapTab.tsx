import { useMemo, useState } from 'preact/hooks';
import { x, tr } from '../i18n';
import { ORGS, OPPS } from '../data/opps';
import { PLACES, placeById, distanceKm, inRegion } from '../data/region';
import { profile } from '../profile';
import { homePoint } from '../logic/rank';
import { kmShort, travelText } from '../ui';
import { useMyLocation } from '../geo';

// Все места на одной карте Яндекса (без ключа API). Карта видна сразу; в режиме экономии трафика по нажатию.
export function MapTab() {
  const p = profile.value;
  const home = homePoint(p);
  const saveData = typeof navigator !== 'undefined' && !!(navigator as any).connection?.saveData;
  const [area, setArea] = useState<string>('all');
  const [on, setOn] = useState(!saveData);

  const orgs = useMemo(() => ORGS.filter((o) => area === 'all' || o.place === area)
    .map((o) => ({ o, km: home && !o.everywhere ? distanceKm(home.pt, o) : null, n: OPPS.filter((q) => q.org === o.id).length }))
    .filter((v) => v.n > 0)
    .sort((a, b) => (a.km ?? 1e6) - (b.km ?? 1e6)), [area, p.geo, p.place]);
  const pts = orgs.map(({ o }) => `${o.lon}%2C${o.lat}%2Cpm2gnm`);
  if (p.geo) pts.push(`${p.geo.lon}%2C${p.geo.lat}%2Cpm2rdl`);
  const regional = inRegion(placeById(p.place));
  const c = area !== 'all' ? { ...placeById(area)!, z: 12 } : p.geo ? { ...p.geo, z: 12 } : regional && p.place === 'pavlodar' ? { lat: 52.29, lon: 76.95, z: 12 } : { lat: 52.0, lon: 76.6, z: 7 };
  const src = `https://yandex.ru/map-widget/v1/?ll=${c.lon}%2C${c.lat}&z=${c.z}&pt=${pts.join('~')}`;
  const areas = PLACES.filter((pl) => ORGS.some((o) => o.place === pl.id));
  const homeName = p.geo ? x('твоей точки', 'сенің нүктеңнен') : home?.place ? x(`центра: ${tr(home.place.name)}`, `${tr(home.place.name)} орталығынан`) : '';

  return (
    <div class="page stack-lg fade">
      <section class="stack-sm">
        <h1>{x('Карта возможностей', 'Мүмкіндіктер картасы')}</h1>
        <p class="muted">{x(`Расстояние считаем от ${homeName}${p.geo ? '' : ', поэтому оно примерное'}.`, `Қашықтықты ${homeName} есептейміз${p.geo ? '' : ', сондықтан шамамен'}.`)}
          {!p.geo && <> <button class="link" onClick={() => useMyLocation()}>{x('Считать от меня', 'Менен есептеу')}</button></>}</p>
      </section>
      <div class="scroller" role="group" aria-label={x('Город', 'Қала')}>
        <button class="pill" aria-pressed={area === 'all'} onClick={() => setArea('all')}>{x('Всё', 'Барлығы')}</button>
        {areas.map((pl) => <button class="pill" aria-pressed={area === pl.id} onClick={() => setArea(pl.id)}>{tr(pl.name)}</button>)}
      </div>
      <div class="mapbox tall">
        {on ? <iframe key={src} title={x('Карта организаций', 'Ұйымдар картасы')} src={src} loading="lazy" allowFullScreen />
          : (
            <div class="mapph" style={{ height: '420px' }}>
              <span style={{ fontSize: '40px' }} aria-hidden="true">🗺</span>
              <button class="btn dark" onClick={() => setOn(true)}>{x('Показать карту', 'Картаны көрсету')}</button>
              <span class="small muted">{x('Включена экономия трафика. Карта около 1 МБ.', 'Трафик үнемдеу қосулы. Карта шамамен 1 МБ.')}</span>
            </div>
          )}
      </div>
      <section class="stack-sm">
        <h2>{x('Ближе всего к тебе', 'Саған ең жақыны')}</h2>
        {orgs.map(({ o, km, n }) => {
          const first = OPPS.find((q) => q.org === o.id);
          return (
            <a class="card row" href={first ? `#/o/${first.id}` : '#/feed'} style={{ textDecoration: 'none' }}>
              <span class="stack-sm" style={{ flex: 1 }}>
                <b>{tr(o.name)}</b>
                <span class="small muted">{tr(o.address)}</span>
                {first && <span class="small">{tr(first.title)}{n > 1 ? x(` и ещё ${n - 1}`, ` және тағы ${n - 1}`) : ''}</span>}
                {km !== null && <span class="small muted">{travelText(km)}</span>}
              </span>
              {km !== null && <span class="chip">{p.geo ? '' : '≈ '}{kmShort(km)}</span>}
            </a>
          );
        })}
      </section>
    </div>
  );
}
