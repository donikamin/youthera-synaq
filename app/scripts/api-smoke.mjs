// Дымовой тест бэкенда: node scripts/api-smoke.mjs
// Проверяет основной сценарий и защиту данных на живой базе. Создаёт тестовую заявку и отменяет её.
const U = process.env.VITE_SUPABASE_URL || 'https://jrfaocniawfwzypmlyvu.supabase.co';
const K = process.env.VITE_SUPABASE_KEY || 'sb_publishable_N0r7OgfQBkJb_JzzvUnEIg_G65hHQGW';
const H = { apikey: K, 'Content-Type': 'application/json' };

let failed = 0;
const ok = (name, cond, extra = '') => { console.log(`${cond ? 'OK  ' : 'FAIL'} ${name} ${extra}`); if (!cond) failed++; };
const rpc = async (fn, body) => {
  const r = await fetch(`${U}/rest/v1/rpc/${fn}`, { method: 'POST', headers: H, body: JSON.stringify(body) });
  const t = await r.text();
  return { status: r.status, json: t ? JSON.parse(t) : null };
};

const slots = await (await fetch(`${U}/rest/v1/slots?select=id,probe_id,min_age&probe_id=eq.crmi-free&order=starts_at&limit=1`, { headers: H })).json();
ok('слоты читаются публично', Array.isArray(slots) && slots.length > 0);
const slot = slots[0].id;
const session = 'smoke-' + Date.now(); // префикс smoke- исключается из метрики

const c = await rpc('create_request', { p_slot: slot, p_name: 'Тест', p_age_band: '14-15', p_role: 'school', p_parent_ok: true, p_note: 'дымовой тест', p_session: session });
ok('заявка создаётся и возвращает код', c.status === 200 && /^[A-Z]{2}-[A-Z0-9]{5}$/.test(c.json?.code), JSON.stringify(c.json));
const code = c.json.code;

const direct = await fetch(`${U}/rest/v1/bookings?select=*`, { headers: H });
ok('таблица заявок закрыта от анонима', direct.status === 401 || direct.status === 403, `status=${direct.status}`);

const st = await rpc('get_booking', { p_code: code.toLowerCase() });
ok('статус по коду (регистр не важен)', st.json?.status === 'new');
ok('статус не отдаёт имя', st.json && !('first_name' in st.json) && !('name' in st.json));

const noConsent = await rpc('create_request', { p_slot: slot, p_name: 'X', p_age_band: '14-15', p_role: 'school', p_parent_ok: false, p_note: null, p_session: session + 'b' });
ok('без согласия родителей нельзя', noConsent.json?.message === 'parent_consent_required');

const dup = await rpc('create_request', { p_slot: slot, p_name: 'Тест', p_age_band: '14-15', p_role: 'school', p_parent_ok: true, p_note: null, p_session: session });
ok('повторная запись на тот же слот запрещена', dup.json?.message === 'already_booked');

const shadow = await (await fetch(`${U}/rest/v1/slots?select=id&min_age=gte.14&limit=1`, { headers: H })).json();
const young = await rpc('create_request', { p_slot: shadow[0].id, p_name: 'Y', p_age_band: '12-13', p_role: 'school', p_parent_ok: true, p_note: null, p_session: session + 'c' });
ok('младше минимального возраста нельзя', young.json?.message === 'too_young');

const bad = await rpc('org_bookings', { p_org: 'crmi', p_code: 'wrong' });
ok('кабинет с неверным кодом закрыт', bad.json?.message === 'unauthorized');

const list = await rpc('org_bookings', { p_org: 'crmi', p_code: 'demo-2026' });
ok('кабинет видит заявку', Array.isArray(list.json) && list.json.some((b) => b.code === code));

const other = await rpc('org_set_status', { p_org: 'pavhub', p_code: 'DEMO-2026', p_booking: code, p_status: 'confirmed', p_message: 'x' });
ok('чужая организация не меняет заявку', other.json === false);

const conf = await rpc('org_set_status', { p_org: 'crmi', p_code: 'DEMO-2026', p_booking: code, p_status: 'confirmed', p_message: 'Ждём у входа в 14:50' });
ok('организация подтверждает', conf.json === true);
const st2 = await rpc('get_booking', { p_code: code });
ok('школьник видит ответ организации', st2.json?.status === 'confirmed' && st2.json?.org_message?.includes('14:50'));

const cancel = await rpc('cancel_booking', { p_code: code });
ok('школьник может отменить', cancel.json === true);

const m = await rpc('get_metrics', {});
ok('метрика считается', typeof m.json?.bookings_total === 'number', JSON.stringify(m.json));

console.log(failed ? `\n${failed} проверок упало` : '\nВсе проверки прошли');
process.exit(failed ? 1 : 0);
