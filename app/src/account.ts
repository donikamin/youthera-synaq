import { signal, effect } from '@preact/signals';
import { rpc } from './api';
import { profile, saveProfile, saved, type Profile } from './profile';

// Аккаунт без личных данных: имя + личный код входа (например K7M2-Q9XP).
// Почта, телефон и пароль не нужны. На сервере хранится только хеш кода (миграция 011).
// По коду можно войти с другого телефона: профиль и сохранённое вернутся. Геолокация на сервер не уходит.

const KEY = 'acct';
const read = () => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } };
export const acct = signal<string>(typeof localStorage === 'undefined' ? '' : read());
const store = (c: string) => { acct.value = c; try { c ? localStorage.setItem(KEY, c) : localStorage.removeItem(KEY); } catch { /* ок */ } };

const body = () => ({ ...profile.value, geo: null });

/** Регистрация: создаём аккаунт и запоминаем код в телефоне. */
export async function register(): Promise<string | null> {
  if (acct.value) return acct.value;
  try {
    const code = await rpc<string>('account_create', { p_name: profile.value.name, p_data: body(), p_saved: saved.value });
    if (code) store(code);
    return code;
  } catch { return null; }
}

/** Вход по коду с другого телефона. */
export async function loginByCode(raw: string): Promise<boolean> {
  const code = raw.trim().toUpperCase();
  try {
    const r = await rpc<{ name: string; data: Partial<Profile>; saved: string[] } | null>('account_load', { p_code: code });
    if (!r) return false;
    const pretty = code.replace(/[^A-Z0-9]/g, '');
    store(pretty.length === 8 ? `${pretty.slice(0, 4)}-${pretty.slice(4)}` : code);
    saveProfile({ ...r.data, name: r.name || r.data.name || '', geo: profile.value.geo });
    if (Array.isArray(r.saved)) { saved.value = r.saved; try { localStorage.setItem('saved', JSON.stringify(r.saved)); } catch { /* ок */ } }
    return true;
  } catch { return false; }
}

export const logout = () => store('');
export async function deleteAccount() {
  const c = acct.value;
  if (c) await rpc('account_delete', { p_code: c }).catch(() => null);
  store('');
}

// Изменения профиля и сохранённого тихо уходят в аккаунт (через 1,5 с после последней правки).
let t: ReturnType<typeof setTimeout> | undefined;
effect(() => {
  const c = acct.value;
  const p = profile.value;
  const s = saved.value;
  if (!c) return;
  clearTimeout(t);
  t = setTimeout(() => { rpc('account_save', { p_code: c, p_name: p.name, p_data: { ...p, geo: null }, p_saved: s }).catch(() => null); }, 1500);
});
