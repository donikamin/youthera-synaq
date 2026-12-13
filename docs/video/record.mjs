// Запись видео-демо Мүмкіндік: телефонный экран, сценарий демо для жюри.
// Запуск: node record.mjs <base_url> <out_dir>
import { chromium } from 'playwright';

const BASE = process.argv[2] || 'http://localhost:5173';
const OUT = process.argv[3] || './out';
const W = 390, H = 844;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch();
const ctx = await browser.newContext({
  viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: true, hasTouch: true,
  locale: 'ru-RU', recordVideo: { dir: OUT, size: { width: W, height: H } },
});
const page = await ctx.newPage();

async function card(title, sub, ms = 3500) {
  await page.evaluate(([t, s]) => {
    const d = document.createElement('div');
    d.id = 'vcard';
    d.style.cssText = 'position:fixed;inset:0;z-index:9999;background:#0a0a0a;color:#fff;display:flex;flex-direction:column;justify-content:center;padding:32px;gap:14px;font-family:Onest,system-ui,sans-serif';
    d.innerHTML = `<div style="width:44px;height:44px;border-radius:12px;background:#1f6b3a;display:grid;place-items:center;font-weight:700;font-size:24px">М</div><div style="font-size:30px;font-weight:600;line-height:1.15;letter-spacing:-.02em">${t}</div><div style="font-size:17px;line-height:1.5;color:rgba(255,255,255,.75)">${s}</div>`;
    document.body.appendChild(d);
  }, [title, sub]);
  await sleep(ms);
  await page.evaluate(() => document.getElementById('vcard')?.remove());
}
async function scrollBy(px, steps = 12, pause = 60) {
  for (let i = 0; i < steps; i++) { await page.mouse.wheel(0, px / steps); await sleep(pause); }
}
const next = async () => { await page.locator('.demo-next').click(); await sleep(1200); };

await page.goto(`${BASE}/app.html?lang=ru`);
await sleep(800);
await card('Мүмкіндік', 'Экскурсии, пробы, практика и работа для молодёжи Павлодарской области.<br><br>Из области за год уехало на 8 тысяч человек больше, чем приехало. Молодёжь не видит, что есть дома.', 6000);
await sleep(2500);

// старт демо
await page.getByRole('button', { name: /Демо за 60 секунд/ }).click();
await sleep(4500);
await scrollBy(700, 14, 90); await sleep(2500);
await scrollBy(600, 12, 90); await sleep(2000);
await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' })); await sleep(1200);

// шаг 2: карточка и запись
await next();
await sleep(3000);
await scrollBy(700, 14, 90); await sleep(3500);
await scrollBy(700, 14, 90); await sleep(4000);
await scrollBy(700, 14, 90); await sleep(4500);
const book = page.locator('a.btn.primary.sm', { hasText: 'Записаться' }).first();
await book.scrollIntoViewIfNeeded(); await sleep(1500);
await book.click(); await sleep(2000);
await page.locator('input[autocomplete="given-name"]').click();
await page.locator('input[autocomplete="given-name"]').fill('');
await page.keyboard.type('Айгерим', { delay: 120 });
await sleep(800);
const consent = page.locator('label.check input[type="checkbox"]').first();
if (await consent.count()) { await consent.scrollIntoViewIfNeeded(); await consent.check(); await sleep(1000); }
const send = page.getByRole('button', { name: /Отправить заявку/ });
await send.scrollIntoViewIfNeeded(); await sleep(800);
await send.click(); await sleep(4000);
const code = await page.evaluate(() => (JSON.parse(localStorage.getItem('my_bookings') || '[]')[0] || {}).code || '');
console.log('booking code:', code);

// шаг 3: кабинет организации
await next();
await sleep(2500);
await page.getByRole('button', { name: /Войти в кабинет/ }).click();
await sleep(3500);
const row = page.locator('.card.stack-sm', { hasText: 'Айгерим' }).first();
await row.scrollIntoViewIfNeeded(); await sleep(1500);
await row.locator('textarea').click();
await page.keyboard.type('Ждём тебя, корпус С, 2 этаж. Возьми удостоверение личности.', { delay: 45 });
await sleep(800);
await row.getByRole('button', { name: 'Подтвердить' }).click();
await sleep(3000);

// шаг 4: «Я»
await next();
await sleep(4500);
await scrollBy(400, 8, 90); await sleep(2500);

// шаг 5: путь дома
await next();
await sleep(4000);
await scrollBy(600, 12, 90); await sleep(3500);
await scrollBy(600, 12, 90); await sleep(3500);
await scrollBy(600, 12, 90); await sleep(2500);

// шаг 6: деньги
await next();
await sleep(4000);
await scrollBy(650, 14, 90); await sleep(4000);
await scrollBy(500, 10, 90); await sleep(2500);

await card('Что уже работает', '16 реальных возможностей 12 организаций области · запись, которую подтверждает организация · защита подростков по ТК РК · казахский и русский · без интернета.<br><br>mumkindik-pavlodar.vercel.app', 6500);

await page.close();
const video = page.video();
const path = video ? await video.path() : '';
await ctx.close();
await browser.close();
console.log('video:', path);
console.log('CODE=' + code);
