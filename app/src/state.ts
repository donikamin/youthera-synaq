import { signal } from '@preact/signals';
import { fetchSlots, type Slot } from './api';
import { OPPS } from './data/opps';

export const online = signal<boolean>(typeof navigator === 'undefined' ? true : navigator.onLine);

// Слоты из базы: только по возможностям из каталога Мүмкіндік
const known = new Set(OPPS.map((o) => o.id));
export const slots = signal<Slot[]>([]);
export const slotsOffline = signal(false);
export const slotsLoaded = signal(false);
export async function loadSlots() {
  const r = await fetchSlots();
  slots.value = r.slots.filter((s) => known.has(s.probe_id));
  slotsOffline.value = r.offline;
  slotsLoaded.value = true;
}
export const slotsFor = (id: string) => slots.value.filter((s) => s.probe_id === id);

// Простой роутер на hash: работает на любом статическом хостинге и офлайн
export const route = signal<string>(typeof location === 'undefined' ? '/' : location.hash.slice(1) || '/');
export const go = (to: string) => { location.hash = to; };

export const toast = signal<string>('');
let timer: ReturnType<typeof setTimeout> | undefined;
export function say(msg: string) {
  toast.value = msg;
  clearTimeout(timer);
  timer = setTimeout(() => { toast.value = ''; }, 2600);
}

if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', () => { route.value = location.hash.slice(1) || '/'; window.scrollTo(0, 0); });
  window.addEventListener('online', () => { online.value = true; });
  window.addEventListener('offline', () => { online.value = false; });
}
