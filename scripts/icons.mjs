// Пересборка иконок из assets/favicon.svg.
//
// Сама метка не трогается: скрипт берёт готовый favicon.svg как есть и меняет
// только холст под каждое назначение.
//
//   иконка вкладки   — скруглённая, углы прозрачные;
//   apple-touch-icon — квадрат на весь холст, без своего скругления:
//                      iOS накладывает собственную маску, и если скругление
//                      уже вшито, по углам вылезает фон картинки;
//   иконки Android   — то же плюс запас под маску: система обрезает всё
//                      за пределами центрального круга в 80% ширины.
//
// Запуск: node scripts/icons.mjs   (нужен Chromium через Playwright)

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const NAVY = '#061E4C';

const svg = readFileSync(join(ROOT, 'assets/favicon.svg'), 'utf8');
// Метка занимает 38 из 64 единиц ширины и стоит по центру — проверено замером.
const MARK_SPAN = 38 / 64;

/** Страница с одной иконкой нужного вида. */
function page(size, { bleed, markScale }) {
  // При bleed фон заливает весь холст, а скругление снимается: его наложит
  // операционная система. Метку масштабируем от ширины холста.
  const inner = size * (markScale / MARK_SPAN);
  const offset = (size - inner) / 2;
  return `<!doctype html><meta charset="utf-8"><style>
    html,body{margin:0;padding:0;background:transparent}
    .icon{position:relative;width:${size}px;height:${size}px;overflow:hidden;
          ${bleed ? `background:${NAVY};` : ''}}
    .icon img{position:absolute;left:${offset}px;top:${offset}px;
              width:${inner}px;height:${inner}px}
    ${bleed ? '.icon img{clip-path:none}' : ''}
  </style><div class="icon"><img src="data:image/svg+xml;base64,${
    Buffer.from(bleed ? svg.replace(/<rect[^>]*\/>/, '') : svg).toString('base64')
  }"></div>`;
}

/** Минимальный контейнер ICO вокруг готового PNG — так умеют все браузеры. */
function ico(png, size) {
  const head = Buffer.alloc(6);
  head.writeUInt16LE(0, 0);          // зарезервировано
  head.writeUInt16LE(1, 2);          // тип: иконка
  head.writeUInt16LE(1, 4);          // одна картинка
  const entry = Buffer.alloc(16);
  entry[0] = size === 256 ? 0 : size;
  entry[1] = size === 256 ? 0 : size;
  entry[2] = 0;                      // палитра не используется
  entry[3] = 0;
  entry.writeUInt16LE(1, 4);         // плоскостей
  entry.writeUInt16LE(32, 6);        // бит на пиксель
  entry.writeUInt32LE(png.length, 8);
  entry.writeUInt32LE(22, 12);       // смещение данных
  return Buffer.concat([head, entry, png]);
}

const TARGETS = [
  // вкладка браузера: скругление своё, углы прозрачные
  { file: 'assets/favicon-32.png', size: 32, bleed: false, markScale: MARK_SPAN },
  // iOS: на весь холст, метка чуть мельче — так она не липнет к маске
  { file: 'assets/apple-touch-icon.png', size: 180, bleed: true, markScale: 0.54 },
  // Android: запас под обрезку по кругу
  { file: 'assets/icon-192.png', size: 192, bleed: true, markScale: 0.50 },
  { file: 'assets/icon-512.png', size: 512, bleed: true, markScale: 0.50 },
];

// Путь к браузеру можно задать через PLAYWRIGHT_CHROMIUM: в песочнице
// Chromium лежит отдельно от того места, куда смотрит Playwright.
const browser = await chromium.launch(
  process.env.PLAYWRIGHT_CHROMIUM ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM } : {});
const tab = await browser.newPage({ viewport: { width: 600, height: 600 } });

for (const t of TARGETS) {
  await tab.setContent(page(t.size, t));
  const png = await tab.locator('.icon').screenshot({ omitBackground: !t.bleed });
  writeFileSync(join(ROOT, t.file), png);
  console.log(`${t.file}  ${t.size}×${t.size}  ${t.bleed ? 'на весь холст' : 'со скруглением'}`);
}

// favicon.ico повторяет иконку вкладки
await tab.setContent(page(32, { bleed: false, markScale: MARK_SPAN }));
const small = await tab.locator('.icon').screenshot({ omitBackground: true });
writeFileSync(join(ROOT, 'favicon.ico'), ico(small, 32));
console.log('favicon.ico  32×32');

await browser.close();
