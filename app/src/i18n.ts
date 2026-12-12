import { signal } from '@preact/signals';
import type { L } from './data/region';

export type Lang = 'ru' | 'kk';

const saved = (typeof localStorage !== 'undefined' && localStorage.getItem('lang')) as Lang | null;
const fromUrl = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('lang') : null;
export const lang = signal<Lang>(fromUrl === 'ru' || fromUrl === 'kk' ? fromUrl : saved === 'ru' || saved === 'kk' ? saved : 'kk');

export function setLang(l: Lang) {
  lang.value = l;
  try { localStorage.setItem('lang', l); } catch { /* приватный режим */ }
  document.documentElement.lang = l;
}

/** Текст из объекта {ru, kk}. */
export const tr = (v: L) => v[lang.value];
/** Короткая запись строки на двух языках прямо в разметке: x('Привет', 'Сәлем'). */
/** «IT и ИИ» не превращаем в «it и ии»: аббревиатуры оставляем как есть. */
export const low = (s: string) => (/^[A-ZА-ЯЁӘҒҚҢӨҰҮҺІ]{2}/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));

export const x = (ru: string, kk: string) => (lang.value === 'ru' ? ru : kk);
