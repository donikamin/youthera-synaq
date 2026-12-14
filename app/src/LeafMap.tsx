import { useEffect, useRef, useState } from 'preact/hooks';
import { x } from './i18n';

// Карта без рекламы: Leaflet + плитки OpenStreetMap.
// Виджет Яндекса показывал рекламные баннеры (еда, «купить»), поэтому его убрали.
// Библиотека грузится отдельным файлом только там, где есть карта: в основной сборке её нет.

export type Pin = { lat: number; lon: number; label: string; href?: string; icon?: string; sub?: string };

export function LeafMap({ pins, me, zoom = 15, height = 280, sat = false }: { pins: Pin[]; me?: { lat: number; lon: number } | null; zoom?: number; height?: number; sat?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const [tryN, setTryN] = useState(0);
  const key = JSON.stringify([pins.map((p) => [p.lat, p.lon]), me, zoom, tryN, sat]);

  useEffect(() => {
    let map: any = null;
    let off = false;
    setFailed(false);
    // Библиотеку пробуем загрузить до трёх раз: на медленном мобильном интернете первый запрос иногда обрывается.
    // Стиль карты не обязателен: если он не загрузился, карта всё равно рисуется.
    const lib = (n: number): Promise<any> => import('leaflet').catch((e) => n > 1 ? new Promise((r) => setTimeout(r, 1200)).then(() => lib(n - 1)) : Promise.reject(e));
    Promise.all([lib(3), import('leaflet/dist/leaflet.css').catch(() => null)]).then(([mod]) => {
      if (off || !box.current) return;
      const L = (mod as any).default ?? mod;
      map = L.map(box.current, { zoomControl: true, attributionControl: true, scrollWheelZoom: true, touchZoom: true, doubleClickZoom: true, tap: true });
      map.attributionControl.setPrefix('');
      // Основная подложка — 2ГИС: подробная, с названиями улиц на русском, её все знают в Казахстане.
      // Если плитки 2ГИС не грузятся, сами переключаемся на OpenStreetMap.
      // Вид сверху: спутниковый снимок Esri, сразу видно здание и двор.
      if (sat) L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
        maxZoom: 19, attribution: 'Снимок © Esri, Maxar',
      }).addTo(map);
      const gis = sat ? null as any : L.tileLayer('https://tile{s}.maps.2gis.com/tiles?x={x}&y={y}&z={z}&v=1', {
        subdomains: '0123', maxZoom: 18, attribution: '© <a href="https://2gis.kz" target="_blank" rel="noopener">2ГИС</a>',
      });
      if (gis) gis.addTo(map);
      let errs = 0;
      gis?.on('tileerror', () => {
        if (++errs !== 4) return;
        map.removeLayer(gis);
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19, referrerPolicy: 'strict-origin-when-cross-origin',
          attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
        }).addTo(map);
      });
      const pts: [number, number][] = [];
      for (const p of pins) {
        const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } as any)[c]);
        const icon = L.divIcon({ className: 'pin', html: `<span><i>${p.icon ?? '•'}</i></span>`, iconSize: [34, 42], iconAnchor: [17, 40], popupAnchor: [0, -36] });
        const m = L.marker([p.lat, p.lon], { icon, title: p.label }).addTo(map);
        m.bindPopup(`<b>${esc(p.label)}</b>${p.sub ? `<br><span>${esc(p.sub)}</span>` : ''}${p.href ? `<br><a class="pop-go" href="${p.href}">${x('Открыть', 'Ашу')} →</a>` : ''}`);
        pts.push([p.lat, p.lon]);
      }
      if (me) {
        L.circleMarker([me.lat, me.lon], { radius: 8, color: '#ffffff', weight: 3, fillColor: '#d9480f', fillOpacity: 1 }).addTo(map).bindPopup(x('Ты здесь', 'Сен осындасың'));
        pts.push([me.lat, me.lon]);
      }
      if (pts.length > 1) map.fitBounds(pts, { padding: [28, 28], maxZoom: 15 });
      else if (pts.length) map.setView(pts[0], zoom);
      else map.setView([52.29, 76.95], 11);
    }).catch((e) => { console.warn('map', e); if (!off) setFailed(true); });
    return () => { off = true; if (map) map.remove(); };
  }, [key]);

  if (failed) {
    const c = pins[0] ?? me;
    return (
      <div class="mapph" style={{ height: `${height}px` }}>
        <span class="small muted">{x('Карта не загрузилась.', 'Карта жүктелмеді.')}</span>
        <button class="btn sm dark" onClick={() => setTryN(tryN + 1)}>↻ {x('Загрузить ещё раз', 'Қайта жүктеу')}</button>
        {c && <a class="link small" href={`https://2gis.kz/geo/${c.lon}%2C${c.lat}`} target="_blank" rel="noopener">{x('Открыть в 2ГИС', '2ГИС-те ашу')}</a>}
      </div>
    );
  }
  return <div ref={box} class="leaf" style={{ height: `${height}px` }} role="region" aria-label={x('Карта', 'Карта')} />;
}
