// Обложка для соцсетей (assets/og.png), 1200×630.
//
// Собирается из тех же исходников, что и сайт: логотип из assets/logo.svg,
// шрифт из assets/fonts. Светлый вариант логотипа выводится прямо здесь
// перекраской контуров — отдельного файла, который надо помнить и править
// вручную, специально не заводим.
//
// Запуск: node scripts/og.mjs   (нужен Chromium через Playwright)

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

const TITLE = 'Релокация на Кипр<br>без головной боли';
const SUB = 'Маршрут, документы, жильё и банк берём на себя. Один менеджер ведёт весь кейс.';
const FOOT = 'Для компаний и частных лиц';

const font = readFileSync(join(ROOT, 'assets/fonts/manrope-var.woff2')).toString('base64');

// Тот же логотип, только вывернутый под тёмный фон.
const logo = readFileSync(join(ROOT, 'assets/logo.svg'), 'utf8')
  .replace('fill="#061E4C"', 'fill="#FFFFFF"')
  .replace('fill="#049182"', 'fill="#35C6AC"')
  .replace('<svg', '<svg class="logo"');

const html = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:"Manrope";src:url(data:font/woff2;base64,${font}) format("woff2-variations");font-weight:200 800}
*{margin:0;padding:0;box-sizing:border-box}
body{width:1200px;height:630px;background:#061E4C;font-family:"Manrope",sans-serif;position:relative;overflow:hidden}
.glow{position:absolute;right:-180px;top:-180px;width:620px;height:620px;
      background:radial-gradient(ellipse closest-side,rgba(4,145,130,.30) 0%,rgba(4,145,130,.20) 34%,
                 rgba(4,145,130,.09) 62%,rgba(4,145,130,.02) 85%,rgba(4,145,130,0) 100%)}
.wrap{position:relative;padding:72px;height:100%;display:flex;flex-direction:column}
.logo{height:62px;width:auto;align-self:flex-start;flex:none}
.title{margin-top:auto;font-size:66px;line-height:1.08;font-weight:800;color:#fff;letter-spacing:-.025em;max-width:940px}
.sub{margin-top:26px;font-size:27px;line-height:1.45;color:rgba(255,255,255,.74);max-width:820px}
.foot{margin-top:auto;display:flex;align-items:center;gap:20px;font-size:23px;font-weight:600}
.dom{color:#35C6AC}
.sep{width:5px;height:5px;border-radius:50%;background:rgba(255,255,255,.35)}
.seg{color:rgba(255,255,255,.65);font-weight:500}
</style>
<div class="glow"></div>
<div class="wrap">
  ${logo}
  <h1 class="title">${TITLE}</h1>
  <p class="sub">${SUB}</p>
  <div class="foot"><span class="dom">relogid.com</span><span class="sep"></span><span class="seg">${FOOT}</span></div>
</div>`;

const browser = await chromium.launch(
  process.env.PLAYWRIGHT_CHROMIUM ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM } : {});
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await page.setContent(html, { waitUntil: 'load' });
await page.evaluate(() => document.fonts.ready);
writeFileSync(join(ROOT, 'assets/og.png'), await page.screenshot());
await browser.close();
console.log('assets/og.png собран');
