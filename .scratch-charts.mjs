import { chromium } from 'playwright';
const browser = await chromium.launch({ args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1400, height: 1400 } });
const errors = [];
page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
page.on('pageerror', (err) => errors.push(String(err)));

await page.goto('http://localhost:5200', { waitUntil: 'networkidle' });
await page.getByRole('button', { name: 'GDP analysis' }).click();
await page.waitForSelector('text=GDP Estimation');
await page.getByRole('button', { name: 'Education and skills' }).click();
await page.waitForTimeout(1000);
await page.waitForSelector('text=How the total upswing breaks down by factor', { timeout: 15000 });
await page.waitForTimeout(800);

const el = await page.getByText('GDP', { exact: false }).first();
await page.locator('text=GDP 2026').first().scrollIntoViewIfNeeded().catch(() => {});
await page.evaluate(() => {
  const el = [...document.querySelectorAll('h3')].find(h => h.textContent?.includes('BAU vs. modelled upswing'));
  el?.scrollIntoView({ block: 'start' });
});
await page.waitForTimeout(500);
await page.screenshot({ path: '/tmp/claude-1000/-home-b04krs-projects-Landscape/64906ee2-3c4c-4a55-95df-c181945a2ae8/scratchpad/chart-growth.png' });

await page.evaluate(() => {
  const el = [...document.querySelectorAll('h3')].find(h => h.textContent?.includes('breaks down by factor'));
  el?.scrollIntoView({ block: 'start' });
});
await page.waitForTimeout(500);
await page.screenshot({ path: '/tmp/claude-1000/-home-b04krs-projects-Landscape/64906ee2-3c4c-4a55-95df-c181945a2ae8/scratchpad/chart-waterfall.png' });

console.log('CONSOLE_ERRORS:', JSON.stringify(errors));
await browser.close();
