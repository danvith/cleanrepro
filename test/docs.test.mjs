import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { join, extname, resolve } from 'node:path';
import { loadPlaywright } from '../src/playwright-loader.mjs';

const DOCS_DIR = resolve(new URL('../docs', import.meta.url).pathname);
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.png': 'image/png',
};

test('Landing page renders cleanly at desktop and mobile with working tabs and form', async () => {
  const srv = http.createServer((req, res) => {
    const p = req.url === '/' ? '/index.html' : req.url.split('?')[0];
    try {
      const data = readFileSync(join(DOCS_DIR, p));
      res.writeHead(200, { 'Content-Type': MIME[extname(p)] || 'application/octet-stream' });
      res.end(data);
    } catch {
      res.writeHead(404);
      res.end('Not found');
    }
  });

  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${srv.address().port}`;
  const { chromium } = await loadPlaywright();
  const browser = await chromium.launch();
  const errors = [];

  try {
    for (const vp of [
      { name: 'desktop', width: 1440, height: 900 },
      { name: 'mobile', width: 390, height: 844 },
    ]) {
      const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
      const page = await ctx.newPage();
      page.on('pageerror', (e) => errors.push(`${vp.name} pageerror: ${e.message}`));
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(`${vp.name} console: ${m.text()}`);
      });

      await page.goto(url, { waitUntil: 'networkidle' });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      assert.equal(overflow, false, `Horizontal overflow detected at ${vp.name} (${vp.width}px)`);

      const brokenImgs = await page.evaluate(() =>
        [...document.querySelectorAll('img')].filter((img) => !img.complete || img.naturalWidth === 0).map((img) => img.src)
      );
      assert.deepEqual(brokenImgs, [], `Broken images detected at ${vp.name}: ${brokenImgs.join(', ')}`);

      if (process.env.CLEANREPRO_DOCS_SHOTS) {
        await page.screenshot({ path: `/tmp/cleanrepro-${vp.name}-top.png` });
        await page.screenshot({ path: `/tmp/cleanrepro-${vp.name}-full.png`, fullPage: true });
      }

      if (vp.name === 'desktop') {
        await page.click('#tab-repro');
        assert.equal(await page.isVisible('#panel-repro'), true);
        await page.click('#tab-action');
        assert.equal(await page.isVisible('#panel-action'), true);

        // Pricing CTA updates track selector
        await page.click('a[data-track="CleanRepro Cloud ($149/mo)"]');
        assert.equal(await page.inputValue('#f-track'), 'CleanRepro Cloud ($149/mo)');

        // Empty submit shows validation error
        await page.click('#handoff-form button[type="submit"]');
        assert.equal(await page.isVisible('#form-error'), true);

        // Filled submit generates brief & prefilled GitHub link
        await page.fill('#f-email', 'qa.tester@example.test');
        await page.fill('#f-stack', 'Next.js + Postgres on Docker');
        await page.fill('#f-roles', '4 roles');
        await page.click('#handoff-form button[type="submit"]');
        assert.equal(await page.isVisible('#form-result'), true);
        const href = await page.getAttribute('#gh-prefill-link', 'href');
        assert.match(href, /^https:\/\/github\.com\/danvith\/cleanrepro\/issues\/new\?/);
      }
      await ctx.close();
    }
    assert.deepEqual(errors, [], `Unexpected browser errors: ${errors.join('; ')}`);
  } finally {
    await browser.close();
    await new Promise((r) => srv.close(r));
  }
});
