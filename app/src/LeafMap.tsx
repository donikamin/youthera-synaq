import { useEffect, useRef, useState } from 'preact/hooks';
import { x } from './i18n';

// Карта без рекламы: Leaflet + плитки OpenStreetMap.
// Виджет Яндекса показывал рекламные баннеры (еда, «купить»), поэтому его убрали.
// Библиотека грузится отдельным файлом только там, где есть карта: в основной сборке её нет.

export type Pin = { lat: number; lon: number; label: string; href?: string };

export function LeafMap({ pins, me, zoom = 15, height = 280 }: { pins: Pin[]; me?: { lat: number; lon: number } | null; zoom?: number; height?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const key = JSON.stringify([pins.map((p) => [p.lat, p.lon]), me, zoom]);

  useEffect(() => {
    let map: any = null;
    let off = false;
    Promise.all([import('leaflet'), import('leaflet/dist/leaflet.css')]).then(([mod]) => {
      if (off || !box.current) return;
      const L = (mod as any).default ?? mod;
      map = L.map(box.current, { zoomControl: true, attributionControl: true, scrollWheelZoom: false, tap: true });
      map.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noopener">Leaflet</a>');
      // Политика OSM просит Referer: сайт отдаёт no-referrer, поэтому для плиток включаем его явно.
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19, referrerPolicy: 'strict-origin-when-cross-origin',
        attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
      }).addTo(map);
      const pts: [number, number][] = [];
      for (const p of pins) {
        const m = L.circleMarker([p.lat, p.lon], { radius: 9, color: '#ffffff', weight: 2, fillColor: '#1d5e46', fillOpacity: 1 }).addTo(map);
        const esc = p.label.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } as any)[c]);
        m.bindPopup(p.href ? `<a href="${p.href}">${esc}</a>` : esc);
        pts.push([p.lat, p.lon]);
      }
      if (me) {
        L.circleMarker([me.lat, me.lon], { radius: 8, color: '#ffffff', weight: 3, fillColor: '#d9480f', fillOpacity: 1 }).addTo(map).bindPopup(x('Ты здесь', 'Сен осындасың'));
        pts.push([me.lat, me.lon]);
      }
      if (pts.length > 1) map.fitBounds(pts, { padding: [28, 28], maxZoom: 15 });
      else if (pts.length) map.setView(pts[0], zoom);
      else map.setView([52.29, 76.95], 11);
    }).catch(() => setFailed(true));
    return () => { off = true; if (map) map.remove(); };
  }, [key]);

  if (failed) return <div class="mapph" style={{ height: `${height}px` }}><span class="small muted">{x('Карта не загрузилась. Проверь интернет.', 'Карта жүктелмеді. Интернетті тексер.')}</span></div>;
  return <div ref={box} class="leaf" style={{ height: `${height}px` }} role="region" aria-label={x('Карта', 'Карта')} />;
}
