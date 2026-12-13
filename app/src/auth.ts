import { signal } from '@preact/signals';
import { SUPA_URL, SUPA_KEY } from './api';
import { profile, saveProfile, type Profile } from './profile';

// Вход через Google необязателен. Он нужен только чтобы профиль не потерялся при смене телефона.
// Без входа приложение работает полностью: профиль живёт в телефоне.
// Кнопка появляется, только если в Supabase включён провайдер Google (Authentication → Providers).

type Session = { access_token: string; refresh_token: string; expires_at: number; email: string; name: string };
const KEY = 'auth';

function load(): Session | null {
  try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; }
}
export const session = signal<Session | null>(typeof localStorage === 'undefined' ? null : load());
function store(s: Session | null) {
  session.value = s;
  try { s ? localStorage.setItem(KEY, JSON.stringify(s)) : localStorage.removeItem(KEY); } catch { /* ок */ }
}

export const googleOn = signal(false);
export async function checkGoogle() {
  try {
    const r = await fetch(`${SUPA_URL}/auth/v1/settings`, { headers: { apikey: SUPA_KEY } });
    const j = await r.json();
    googleOn.value = !!j?.external?.google;
  } catch { googleOn.value = false; }
}

export function signInGoogle() {
  const back = `${location.origin}${location.pathname}`;
  location.href = `${SUPA_URL}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(back)}`;
}

/** Google вернул токен в адресе (#access_token=...). Забираем его до запуска роутера. */
export async function consumeAuthHash(): Promise<boolean> {
  if (!location.hash.includes('access_token=')) return false;
  const q = new URLSearchParams(location.hash.slice(1));
  const access = q.get('access_token') || '';
  history.replaceState(null, '', location.pathname + location.search + '#/');
  try {
    const r = await fetch(`${SUPA_URL}/auth/v1/user`, { headers: { apikey: SUPA_KEY, Authorization: `Bearer ${access}` } });
    const u = await r.json();
    store({
      access_token: access,
      refresh_token: q.get('refresh_token') || '',
      expires_at: Date.now() + Number(q.get('expires_in') || 3600) * 1000,
      email: u?.email || '',
      name: u?.user_metadata?.given_name || u?.user_metadata?.name || '',
    });
    await pullProfile();
    return true;
  } catch { return false; }
}

async function token(): Promise<string | null> {
  const s = session.value;
  if (!s) return null;
  if (Date.now() < s.expires_at - 60_000) return s.access_token;
  try {
    const r = await fetch(`${SUPA_URL}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST', headers: { apikey: SUPA_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: s.refresh_token }),
    });
    if (!r.ok) throw new Error('refresh');
    const j = await r.json();
    store({ ...s, access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Date.now() + j.expires_in * 1000 });
    return j.access_token;
  } catch { store(null); return null; }
}

const rest = async (path: string, init: RequestInit = {}) => {
  const t = await token();
  if (!t) return null;
  return fetch(`${SUPA_URL}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: SUPA_KEY, Authorization: `Bearer ${t}`, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates', ...(init.headers || {}) },
  });
};

async function uid(): Promise<string | null> {
  const t = await token();
  if (!t) return null;
  try { return JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub as string; } catch { return null; }
}

/** Загрузить профиль с сервера (если он там есть и в телефоне пусто). */
export async function pullProfile() {
  const r = await rest('profiles?select=data');
  if (!r || !r.ok) return;
  const rows = (await r.json()) as { data: Profile }[];
  if (rows[0]?.data && !profile.value.done) saveProfile({ ...rows[0].data, geo: profile.value.geo });
  else if (profile.value.done) await pushProfile();
  if (!profile.value.name && session.value?.name) saveProfile({ name: session.value.name });
}

/** Сохранить профиль на сервер. Вызывается, только если человек сам вошёл. */
export async function pushProfile() {
  const s = session.value;
  if (!s) return;
  const id = await uid();
  if (!id) return;
  // точку геолокации на сервер не отправляем никогда
  await rest('profiles', { method: 'POST', body: JSON.stringify({ id, data: { ...profile.value, geo: null } }) });
}

/** Выйти и стереть профиль с сервера (право на удаление). */
export async function signOut(deleteServer = false) {
  const id = deleteServer ? await uid() : null;
  if (id) await rest(`profiles?id=eq.${id}`, { method: 'DELETE' }).catch(() => null);
  store(null);
}
