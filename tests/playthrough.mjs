// Plays whole games in a real browser and checks the ending, the text fit and the console.
//   npm test                 one win, one loss and one honest ending
//   npm test -- --all        every language on a small phone screen
import { readdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { serve } from '../tools/serve.mjs';

const ALL = process.argv.includes('--all');
const langs = readdirSync(new URL('../web/lang', import.meta.url)).map((f) => f.replace('.json', ''));
// null means saying nothing until the match burns out
const GAMES = ALL
  ? langs.map((lang) => ({ lang, picks: ['cat', 'water', 'truth'], end: 'truth' }))
  : [
      { lang: 'hi', picks: ['water', 'water', 'water'], end: 'win' },
      { lang: 'en', picks: ['cat', 'study', null], end: 'lose' },
      { lang: 'ta', picks: ['cat', 'water', 'truth'], end: 'truth' },
    ];

const { server, url } = await serve(0);
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
let failed = 0;

// Anything wider than its box, or outside the screen, is text a player can't read.
const cutOff = () =>
  [...document.querySelectorAll('button, #bubble, #goal, #card, #meter, #meterLabel, #clock, #steps')]
    .filter((el) => !el.closest('[hidden]') && el.getClientRects().length)
    .filter((el) => {
      const r = el.getBoundingClientRect();
      const wide = el.clientWidth && el.scrollWidth > el.clientWidth + 2 && el.id !== 'clock';
      const insideCard = el.closest('#card') && el.id !== 'card'; // the card scrolls
      return wide || (!insideCard && (r.left < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 2));
    })
    .map((el) => `${el.id || el.tagName.toLowerCase()} "${el.textContent.trim().slice(0, 30)}"`);

async function play({ lang, picks, end }) {
  const page = await browser.newPage({ viewport: { width: 360, height: 700 } });
  const issues = [];
  page.on('pageerror', (e) => issues.push(`page error: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && issues.push(`console: ${m.text()}`));
  const look = async (when) => {
    await page.waitForTimeout(700); // let the entry animation finish
    for (const text of await page.evaluate(cutOff)) issues.push(`${when}: cut off, ${text}`);
  };
  const state = (...names) =>
    page.waitForFunction((n) => n.includes(window.game?.state), names, { timeout: 90_000 });

  await page.goto(`${url}/?q=0`); // plain graphics: these machines have no GPU
  await state('menu');
  await page.click(`[data-l=${lang}]`);
  await look('menu');
  await page.click('#go');
  for (const [i, pick] of picks.entries()) {
    await state('walk');
    await page.evaluate(async (n) => {
      const { STATIONS } = await import('./js/kitchen.js');
      window.game.world.moveTo(STATIONS[n].x, STATIONS[n].z);
    }, i);
    await page.waitForSelector('#excuses:not([hidden])', { timeout: 90_000 });
    if (pick) {
      await look(`question ${i + 1}`);
      await page.evaluate((story) => document.querySelector(`#buttons [data-s=${story}]`).click(), pick);
    }
    await page.waitForSelector('#excuses[hidden]', { state: 'attached', timeout: 90_000 });
  }
  await page.waitForSelector('#card:not([hidden])', { timeout: 90_000 });
  await look('ending');
  const got = await page.getAttribute('#card', 'class');
  if (got !== end) issues.push(`expected the ${end} ending, got ${got}`);
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/end-${lang}.png` });
  await page.click(end === 'lose' ? '#go' : '#again'); // after a win the big button says Next level
  await state('menu');
  await page.waitForSelector('#langs:not([hidden])');
  await look('back at the menu');
  await page.click('#go');
  await state('walk');
  if (await page.isVisible('#card')) issues.push('the second game did not start');
  await page.close();
  failed += issues.length ? 1 : 0;
  console.log(`${issues.length ? 'FAIL' : 'ok  '} ${lang}  ${end}`);
  for (const issue of new Set(issues)) console.log(`       ${issue}`);
}

for (const game of GAMES)
  await play(game).catch((e) => {
    failed++;
    console.log(`FAIL ${game.lang}  ${e.message.split('\n')[0]}`);
  });
await browser.close();
server.close();
process.exit(failed ? 1 : 0);
