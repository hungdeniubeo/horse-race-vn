import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch({ headless: true });
const errors = [];

try {
  const page = await browser.newPage();
  page.on('pageerror', error => errors.push(`pageerror: ${error.message}`));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
  });

  const response = await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
  assert.equal(response.status(), 200, 'Homepage should return HTTP 200');
  assert.equal(await page.title(), 'Cờ cá ngựa');
  assert.equal((await page.locator('.brand strong').textContent()).trim(), 'Cờ cá ngựa');
  assert.equal((await page.locator('.brand small').textContent()).trim(), 'TRÒ CHƠI CỜ CÁ NGỰA');

  await page.locator('#board').waitFor({ state: 'visible' });
  await page.locator('#action').waitFor({ state: 'visible' });

  const favicon = await page.request.get('http://127.0.0.1:5173/src/favicon.svg');
  assert.equal(favicon.status(), 200, 'Favicon should be served successfully');
  assert.match(await favicon.text(), /data:image\/webp;base64,/, 'Favicon should contain the supplied horse image');

  assert.deepEqual(errors, [], 'Page should not emit JavaScript errors');
  console.log('Headless smoke test passed: title, branding, game board, favicon, and browser console.');
} finally {
  await browser.close();
}
