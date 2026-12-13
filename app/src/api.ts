// Связь с Supabase без SDK: обычный fetch к PostgREST (экономим ~40 КБ на слабом телефоне).
// Ключ ниже публичный (publishable): он разрешает только вызов функций из supabase/migrations,
// прямого доступа к заявкам у него нет (RLS + revoke).

const URL_ = (import.meta.env.VITE_SUPABASE_URL as string) || 'https://jrfaocniawfwzypmlyvu.supabase.co';
const KEY = (import.meta.env.VITE_SUPABASE_KEY as string) || 'sb_publishable_N0r7OgfQBkJb_JzzvUnEIg_G65hHQGW';

export const SUPA_URL = URL_;
export const SUPA_KEY = KEY;
const headers = { apikey: KEY, 'Content-Type': 'application/json' };

export class ApiError extends Error {
  constructor(public code: string, public offline = false) { super(code); }
}

async function call<T>(path: string, init: RequestInit, timeoutMs = 12000): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(URL_ + path, { ...init, headers, signal: ctrl.signal });
  } catch {
    throw new ApiError('offline', true);
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) {
    let msg = 'generic';
    try { const j = await res.json(); msg = (j.message as string) || msg; } catch { /* пусто */ }
    throw new ApiError(msg);
  }
  const text = await res.text();
  return (text ? JSON.parse(text) : null) as T;
}

export const rpc = <T>(fn: string, args: Record<string, unknown> = {}) =>
  call<T>(`/rest/v1/rpc/${fn}`, { method: 'POST', body: JSON.stringify(args) });

// ===== локальное хранилище =====
const ls = {
  get<T>(k: string, d: T): T { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : d; } catch { return d; } },
  set(k: string, v: unknown) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* полный диск/приватный режим */ } },
};

// Случайный id устройства для обезличенной метрики. Не связан с человеком.
// Устройства команды (открыли сайт с ?team=1) помечаются префиксом team- и не попадают в метрику.
export function sessionId(): string {
  let s = ls.get<string>('sid', '');
  const team = typeof location !== 'undefined' && /[?&]team=1/.test(location.search);
  if (!s || (team && !s.startsWith('team-'))) {
    s = (team ? 'team-' : '') + (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));
    ls.set('sid', s);
  }
  return s;
}

export function logEvent(kind: string, probe?: string) {
  rpc('log_event', { p_session: sessionId(), p_kind: kind, p_probe: probe ?? null }).catch(() => {});
}

// ===== слоты =====
export type Slot = {
  id: string; org_id: string; probe_id: string; starts_at: string; duration_min: number;
  capacity: number; min_age: number; place_ru: string; place_kk: string; is_demo: boolean;
};

export async function fetchSlots(): Promise<{ slots: Slot[]; offline: boolean }> {
  try {
    const now = new Date().toISOString();
    const slots = await call<Slot[]>(
      `/rest/v1/slots?select=id,org_id,probe_id,starts_at,duration_min,capacity,min_age,place_ru,place_kk,is_demo&starts_at=gt.${encodeURIComponent(now)}&order=starts_at.asc&limit=200`,
      { method: 'GET' },
    );
    ls.set('slots_cache', slots);
    return { slots, offline: false };
  } catch {
    const cached = ls.get<Slot[]>('slots_cache', []).filter((s) => new Date(s.starts_at) > new Date());
    return { slots: cached, offline: true };
  }
}

// ===== заявки =====
export type BookingInput = { slotId: string; probeId: string; name: string; ageBand: string; role: string; parentOk: boolean; note: string };
export type MyBooking = { code: string; probeId: string; slotId: string; createdAt: string; queued?: BookingInput };

export const myBookings = () => ls.get<MyBooking[]>('my_bookings', []);
const saveMy = (b: MyBooking[]) => ls.set('my_bookings', b);

export function addMyCode(code: string, probeId = '') {
  const list = myBookings();
  if (!list.some((b) => b.code === code)) list.unshift({ code, probeId, slotId: '', createdAt: new Date().toISOString() });
  saveMy(list);
}
export function removeMy(code: string) { saveMy(myBookings().filter((b) => b.code !== code)); }

async function sendBooking(i: BookingInput) {
  return rpc<{ code: string; status: string }>('create_request', {
    p_slot: i.slotId, p_name: i.name, p_age_band: i.ageBand, p_role: i.role,
    p_parent_ok: i.parentOk, p_note: i.note, p_session: sessionId(),
  });
}

// Отправка с очередью: без интернета заявка ждёт и уходит сама (см. flushOutbox)
export async function createBooking(i: BookingInput): Promise<{ code: string; queued: boolean }> {
  try {
    const r = await sendBooking(i);
    const list = myBookings();
    list.unshift({ code: r.code, probeId: i.probeId, slotId: i.slotId, createdAt: new Date().toISOString() });
    saveMy(list);
    return { code: r.code, queued: false };
  } catch (e) {
    if (e instanceof ApiError && e.offline) {
      const tmp = 'WAIT-' + Math.random().toString(36).slice(2, 7).toUpperCase();
      const list = myBookings();
      list.unshift({ code: tmp, probeId: i.probeId, slotId: i.slotId, createdAt: new Date().toISOString(), queued: i });
      saveMy(list);
      return { code: tmp, queued: true };
    }
    throw e;
  }
}

export async function flushOutbox(): Promise<number> {
  const list = myBookings();
  let sent = 0;
  for (const b of list) {
    if (!b.queued) continue;
    try {
      const r = await sendBooking(b.queued);
      b.code = r.code; delete b.queued; sent++;
    } catch (e) {
      if (e instanceof ApiError && e.offline) break; // связи всё ещё нет
      b.queued = undefined; b.code = 'ERR-' + (e as ApiError).code; // сервер отказал: показываем причину
    }
  }
  saveMy(list);
  return sent;
}

export type BookingStatus = {
  code: string; status: string; org_message: string | null; probe_id: string; org_id: string;
  starts_at: string; duration_min: number; place_ru: string; place_kk: string; is_demo: boolean; has_feedback: boolean;
};

export const getBooking = (code: string) => rpc<BookingStatus | null>('get_booking', { p_code: code });
export const cancelBooking = (code: string) => rpc<boolean>('cancel_booking', { p_code: code });
export const sendFeedback = (code: string, rating: number, again: boolean, comment = '') =>
  rpc<boolean>('submit_feedback', { p_code: code, p_rating: rating, p_again: again, p_comment: comment });
export const sendComplaint = (code: string, body: string) => rpc<boolean>('submit_complaint', { p_code: code, p_body: body });

// ===== кабинет организации =====
export type OrgBooking = {
  code: string; first_name: string; role: string | null; age_band: string; note: string | null; status: string;
  org_message: string | null; probe_id: string; created_at: string; starts_at: string; place_ru: string; place_kk: string; slot_id: string;
};
export const orgLogin = (org: string, code: string) => rpc<boolean>('org_login', { p_org: org, p_code: code });
export const orgBookings = (org: string, code: string) => rpc<OrgBooking[]>('org_bookings', { p_org: org, p_code: code });
export const orgSetStatus = (org: string, code: string, booking: string, status: string, message: string) =>
  rpc<boolean>('org_set_status', { p_org: org, p_code: code, p_booking: booking, p_status: status, p_message: message });
export type Proposal = { id: string; type: string; title: string; status: 'pending' | 'approved' | 'rejected'; review_note: string | null; created_at: string };
export const orgProposals = (org: string, code: string) => rpc<Proposal[]>('org_proposals', { p_org: org, p_code: code });
export const orgProposeOpp = (org: string, code: string, d: { type: string; title: string; summary: string; minAge: number; maxAge: number | null; when: string; cost: string; steps: string; source: string }) =>
  rpc<string>('org_propose_opp', {
    p_org: org, p_code: code, p_type: d.type, p_title: d.title, p_summary: d.summary, p_min_age: d.minAge,
    p_max_age: d.maxAge, p_when: d.when, p_cost: d.cost, p_steps: d.steps, p_source: d.source,
  });
export const orgAddSlot = (org: string, code: string, s: { probe: string; startsAt: string; duration: number; capacity: number; minAge: number; place: string }) =>
  rpc<string>('org_add_slot', {
    p_org: org, p_code: code, p_probe: s.probe, p_starts_at: s.startsAt, p_duration: s.duration,
    p_capacity: s.capacity, p_min_age: s.minAge, p_place_ru: s.place, p_place_kk: s.place,
  });

export type Metrics = {
  sessions_started: number; sessions_matched: number; sessions_booked: number; bookings_total: number;
  bookings_confirmed: number; bookings_attended: number; feedback_again: number; feedback_total: number;
  avg_rating: number | null; by_probe: Record<string, number>;
  sessions_contacted?: number; sessions_acted?: number;
};
export const getMetrics = () => rpc<Metrics>('get_metrics');

// ===== отзывы =====
// Отзыв может оставить только тот, кто реально был на встрече: организация отметила «пришёл».
export type Review = { rating: number; again: boolean; comment: string | null; age_band: string; created_at: string };
export async function getReviews(probe: string): Promise<Review[]> {
  try { return (await rpc<Review[]>('get_reviews', { p_probe: probe })) ?? []; } catch { return []; }
}
