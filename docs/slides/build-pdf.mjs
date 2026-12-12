// Собирает docs/presentation.pdf из docs/slides/index.html.
// Нужен установленный Chrome или Edge. Из корня репозитория:
//   npm i --no-save puppeteer-core
//   node docs/slides/build-pdf.mjs
// Без Node: откройте index.html в Chrome/Edge → Печать → Сохранить как PDF,
// альбомная, поля «нет», «Фон» включить.
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import puppeteer from 'puppeteer-core';

const here = path.dirname(fileURLToPath(import.meta.url));
const candidates = [
  process.env.CHROME_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean);
const executablePath = candidates.find((p) => fs.existsSync(p));
if (!executablePath) throw new Error('Не найден Chrome/Edge. Укажите путь в CHROME_PATH.');

const browser = await puppeteer.launch({ executablePath, headless: true });
const page = await browser.newPage();
await page.goto(pathToFileURL(path.join(here, 'index.html')).href, { waitUntil: 'load' });
const out = path.join(here, '..', 'presentation.pdf');
await page.pdf({ path: out, width: '1280px', height: '720px', printBackground: true, preferCSSPageSize: true });
await browser.close();
console.log('Готово:', out);
