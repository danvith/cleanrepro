import test from 'node:test';
import assert from 'node:assert/strict';
import { generateReproSource } from '../src/repro-generator.mjs';

test('generateReproSource serializes function waitForUrl and flattens multiline signatures', () => {
  const config = {
    baseUrl: 'http://127.0.0.1:13000',
    viewport: { width: 1440, height: 900 },
    loadingPattern: /loading/i,
    auth: {
      loginPath: '/login',
      usernameSelector: 'input[name="user"]',
      passwordSelector: 'input[name="password"]',
      submitSelector: 'button[type="submit"]',
      waitForUrl: (url) => !url.pathname.includes('/login'),
    },
    roles: [{ login: 'admin', role: 'Admin', username: 'admin', password: 'pw' }],
  };

  const task = {
    signature: 'js-error|Console error: boom\n    at l (http://N:N/app.js:1:2)\n    at http://N:N/app.js:3:4',
    title: '[app] /alerting: open screen -> Uncaught browser exception',
    kind: 'js-error',
    screens: ['/alerting'],
    sample: { user: 'admin', path: '/alerting', kind: 'js-error' },
  };

  const src = generateReproSource(task, config);
  const lines = src.split('\n');
  assert.match(lines[1], /^\/\/ Signature: js-error\|Console error: boom at l /);
  assert.match(lines[2], /^import \{ test, expect/);
  assert.ok(src.includes("await page.waitForURL((url) => !url.pathname.includes('/login'));"));
});
