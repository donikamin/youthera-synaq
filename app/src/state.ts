import { signal } from '@preact/signals';
import type { Answers } from './logic/match';
import { fetchSlots, type Slot } from './api';

// Ответы школьника живут только на устройстве
const load = (): Answers | null => {
  try { return JSON.parse(localStorage.getItem('answers') || 'null'); } catch { return null; }
};
export const answers = signal<Answers | null>(load());
export function saveAnswers(a: Answers) {
  answers.value = a;
  try { localStorage.setItem('answers', JSON.stringify(a)); } catch { /* ок */ }
}

export const online = signal<boolean>(typeof navigator === 'undefined' ? true : navigator.onLine);

export const slots = signal<Slot[]>([]);
export const slotsOffline = signal(false);
export const slotsLoaded = signal(false);
export async function loadSlots() {
  const r = await fetchSlots();
  slots.value = r.slots;
  slotsOffline.value = r.offline;
  slotsLoaded.value = true;
}

// Простой роутер на hash: работает на любом статическом хостинге и офлайн
export const route = signal<string>(typeof location === 'undefined' ? '/' : location.hash.slice(1) || '/');
export const go = (to: string) => { location.hash = to; };
if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', () => { route.value = location.hash.slice(1) || '/'; window.scrollTo(0, 0); });
  window.addEventListener('online', () => { online.value = true; });
  window.addEventListener('offline', () => { online.value = false; });
}
