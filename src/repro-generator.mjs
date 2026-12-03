import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

function slugify(str) {
  return String(str ?? 'bug')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'bug';
}

function escapeStr(s) {
  return JSON.stringify(String(s ?? ''));
}

function buildLoginBlock(config, user) {
  if (!user) return '  // Authenticate as the affected role before navigating.';
  if (user.storageState) {
    return `  // Storage state configured for role "${user.login}": load via test.use({ storageState: ${escapeStr(user.storageState)} });`;
  }
  const auth = user.auth ?? config.auth;
  if (auth) {
    const loginPath = auth.loginPath ?? '/login';
    const userSel = auth.usernameSelector ?? 'input[name="email"], input[name="username"], input[type="email"], input[type="text"]';
    const passSel = auth.passwordSelector ?? 'input[name="password"], input[type="password"]';
    const submitSel = auth.submitSelector ?? 'button[type="submit"], input[type="submit"]';
    return [
      `  await page.goto(BASE_URL + ${escapeStr(loginPath)});`,
      user.username !== undefined ? `  await page.locator(${escapeStr(userSel)}).first().fill(${escapeStr(user.username)});` : '',
      user.password !== undefined ? `  await page.locator(${escapeStr(passSel)}).first().fill(${escapeStr(user.password)});` : '',
      `  await page.locator(${escapeStr(submitSel)}).first().click();`,
      auth.waitForUrl
        ? `  await page.waitForURL(${
            auth.waitForUrl instanceof RegExp
              ? auth.waitForUrl.toString()
              : typeof auth.waitForUrl === 'function'
                ? auth.waitForUrl.toString()
                : String(auth.waitForUrl).startsWith('/')
                  ? `BASE_URL + ${escapeStr(auth.waitForUrl)}`
                  : escapeStr(auth.waitForUrl)
          });`
        : `  await page.waitForLoadState('networkidle').catch(() => {});`,
    ]
      .filter(Boolean)
      .join('\n');
  }
  return `  // Authenticate using your custom login() helper for role "${user.login}" (${user.role}).`;
}

function buildActionBlock(f) {
  const lines = [];
  if (f.action) {
    lines.push(
      `  const target = await locateControl(page, ${JSON.stringify({
        kind: f.action.kind,
        name: f.action.name,
        nth: f.action.nth,
      })});`,
      `  expect(target, 'Target control should be visible').not.toBeNull();`
    );
    if (f.action.kind === 'type') {
      lines.push(`  await target!.fill('QA repro');`, `  await target!.press('Enter');`);
    } else if (f.action.kind === 'select') {
      lines.push(
        `  const vals = await target!.locator('option').evaluateAll((os: HTMLOptionElement[]) => os.map((x) => x.value));`,
        `  if (vals.length) await target!.selectOption(vals.at(-1)!);`
      );
    } else {
      lines.push(`  await target!.click();`);
    }
    lines.push(`  await page.waitForLoadState('networkidle').catch(() => {});`);
  }

  if (f.variant && f.submitText) {
    lines.push(`  const dialog = page.locator('dialog[open], [role=dialog]').last();`);
    if (f.variant === 'filled') {
      lines.push(`  await fillVisibleFields(dialog);`);
    }
    lines.push(
      `  await dialog.getByRole('button', { name: ${escapeStr(f.submitText)} }).last().click();`,
      `  await page.waitForLoadState('networkidle').catch(() => {});`
    );
  }

  return lines.join('\n');
}

function buildAssertionBlock(f, config) {
  switch (f.kind) {
    case 'server-5xx':
      return `  expect(httpErrors.filter((e) => e.status >= 500), 'Expected no 5xx responses').toEqual([]);`;
    case 'forbidden':
      return `  expect(httpErrors.filter((e) => e.status === 403), 'Visible control should not trigger 403 Forbidden').toEqual([]);`;
    case 'http-4xx':
      return `  expect(httpErrors.filter((e) => e.status >= 400 && e.status < 500), 'Expected no 4xx responses').toEqual([]);`;
    case 'js-error':
      return `  expect(jsErrors, 'Expected no uncaught browser/console errors').toEqual([]);`;
    case 'blank-screen':
      return [
        `  const textLen = await page.evaluate(() => (document.body?.innerText?.trim().length ?? 0));`,
        `  expect(textLen, 'Screen should not be blank').toBeGreaterThanOrEqual(5);`,
      ].join('\n');
    case 'junk-text':
      return [
        `  const bodyText = await page.evaluate(() => document.body?.innerText ?? '');`,
        `  for (const token of ['undefined', 'NaN', '[object Object]', 'Invalid Date']) {`,
        `    expect(bodyText, \`UI should not render "\${token}"\`).not.toMatch(new RegExp(\`(^|[^\\\\p{L}])\${token.replace(/[\\[\\]]/g, '\\\\$&')}([^\\\\p{L}]|$)\`, 'u'));`,
        `  }`,
      ].join('\n');
    case 'error-toast':
      return [
        `  const toasts = await page.evaluate(() => [...document.querySelectorAll('.toast-error, [role=alert]')].filter((el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 4 && r.height > 4 && s.display !== 'none' && s.visibility !== 'hidden' && Number(s.opacity) > 0.05; }).map((el) => (el as HTMLElement).innerText.trim()).filter(Boolean));`,
        `  expect(toasts, 'Expected no error toasts').toEqual([]);`,
      ].join('\n');
    case 'popup-layout':
      return [
        `  const layoutIssues = await page.evaluate(() => {`,
        `    const visible = (el: Element) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 8 && r.height > 8 && s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.05; };`,
        `    const els = [...document.querySelectorAll('[role=menu], [role=listbox], [role=dialog], dialog[open], :popover-open')].filter(visible);`,
        `    const issues: string[] = [];`,
        `    for (const el of els) {`,
        `      const r = el.getBoundingClientRect();`,
        `      if (r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.left < -1 || r.top < -1) issues.push('overflow');`,
        `      const b = Math.min(r.bottom, innerHeight), ri = Math.min(r.right, innerWidth);`,
        `      const pts: Array<[number, number]> = [[r.left + 6, r.top + 6], [ri - 6, r.top + 6], [r.left + 6, b - 6], [ri - 6, b - 6], [(r.left + ri) / 2, (r.top + b) / 2]];`,
        `      if (pts.map(([x, y]) => document.elementFromPoint(x, y)).some((h) => h && !el.contains(h) && !h.contains(el))) issues.push('occluded');`,
        `    }`,
        `    return issues;`,
        `  });`,
        `  expect(layoutIssues, 'Open dialog/menu should stay inside viewport and unoccluded').toEqual([]);`,
      ].join('\n');
    case 'page-layout':
      return [
        `  const hasOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);`,
        `  expect(hasOverflow, 'Page should not overflow horizontally').toBe(false);`,
      ].join('\n');
    case 'stuck-loading':
      return [
        `  await page.waitForTimeout(8000);`,
        `  const stillLoading = await page.evaluate(({ source, flags }) => new RegExp(source, flags).test(document.body?.innerText ?? '') || !!document.querySelector('[aria-busy=true]'), { source: ${escapeStr(config.loadingPattern.source)}, flags: ${escapeStr(config.loadingPattern.flags)} });`,
        `  expect(stillLoading, 'Loading indicator should resolve').toBe(false);`,
      ].join('\n');
    default:
      return `  expect(httpErrors).toEqual([]);\n  expect(jsErrors).toEqual([]);`;
  }
}

export function generateReproSource(task, config) {
  const f = task.sample;
  const user = config.roles.find((u) => u.login === f.user);
  const storageLine = user?.storageState
    ? `\ntest.use({ storageState: ${escapeStr(user.storageState)} });\n`
    : '';

  return `// Auto-generated by CleanRepro — fails while the bug exists, passes once fixed.
// Signature: ${String(task.signature ?? '').replace(/\s+/g, ' ')}
import { test, expect, type Page, type Locator } from '@playwright/test';

const BASE_URL = process.env.CLEANREPRO_BASE_URL ?? ${escapeStr(config.baseUrl)};

async function locateControl(page: Page, action: { kind: string; name: string; nth: number }): Promise<Locator | null> {
  const idx = await page.evaluate((target) => {
    const visible = (el: Element) => {
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && !el.closest('details:not([open]) > :not(summary)');
    };
    const labelOf = (el: Element) =>
      (el.getAttribute('aria-label') || (el as HTMLElement).innerText || (el as HTMLElement).title || el.getAttribute('placeholder') || (el as HTMLInputElement).value || '')
        .trim().replace(/\\s+/g, ' ').slice(0, 60);
    const sel = 'button, [role=button], [role=tab], [role=menuitem], [role=switch], summary, input[type=checkbox], select, input:not([type]), input[type=text], input[type=search]';
    document.querySelectorAll('[data-cleanrepro-i]').forEach((el) => el.removeAttribute('data-cleanrepro-i'));
    const seen = new Map<string, number>();
    const all = [...document.querySelectorAll(sel)]
      .filter((el) => visible(el) && !(el as HTMLButtonElement).disabled && !el.closest('[aria-hidden=true]'))
      .map((el, i) => {
        el.setAttribute('data-cleanrepro-i', String(i));
        const name = labelOf(el);
        const kind = el.matches('input, textarea') ? 'type' : el.tagName === 'SELECT' ? 'select' : 'click';
        const k = \`\${kind}|\${name}\`;
        const nth = seen.get(k) ?? 0;
        seen.set(k, nth + 1);
        return { i, kind, name, nth };
      });
    const hit = all.find((x) => x.kind === target.kind && x.name === target.name && x.nth === target.nth);
    return hit ? hit.i : -1;
  }, action);
  return idx >= 0 ? page.locator(\`[data-cleanrepro-i="\${idx}"]\`) : null;
}

async function fillVisibleFields(scope: Locator) {
  const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
  const fields = scope.locator('input:visible, textarea:visible, select:visible, [contenteditable=true]:visible');
  const count = await fields.count();
  for (let i = 0; i < count; i++) {
    const field = fields.nth(i);
    const [tag, type, ro] = await field.evaluate((el) => [
      el.tagName,
      (el.getAttribute('type') || '').toLowerCase(),
      (el as HTMLInputElement).readOnly || (el as HTMLInputElement).disabled,
    ]);
    if (ro || type === 'password' || type === 'hidden') continue;
    const typed: Record<string, string> = {
      email: 'qa.tester@example.test',
      number: '3',
      range: '3',
      date: tomorrow,
      'datetime-local': \`\${tomorrow}T10:00\`,
      time: '10:00',
      month: tomorrow.slice(0, 7),
      tel: '+15550100100',
      url: 'https://example.test/qa',
      color: '#3366cc',
    };
    if (type === 'checkbox' || type === 'radio') await field.check().catch(() => {});
    else if (type === 'file') await field.setInputFiles({ name: 'cleanrepro-test.txt', mimeType: 'text/plain', buffer: Buffer.from('cleanrepro test file') }).catch(() => {});
    else if (tag === 'SELECT') {
      const vals = await field.locator('option').evaluateAll((os: HTMLOptionElement[]) => os.filter((o) => o.value).map((o) => o.value));
      if (vals.length) await field.selectOption(vals.at(-1)!).catch(() => {});
    } else await field.fill(typed[type] ?? 'CleanRepro test input').catch(() => {});
  }
}
${storageLine}
test(${escapeStr(task.title)}, async ({ page }) => {
  await page.setViewportSize({ width: ${config.viewport.width}, height: ${config.viewport.height} });
  const httpErrors: Array<{ status: number; method: string; url: string }> = [];
  const jsErrors: string[] = [];

  page.on('response', (r) => {
    if (r.status() >= 400 && r.url().startsWith(BASE_URL)) {
      httpErrors.push({ status: r.status(), method: r.request().method(), url: r.url().replace(BASE_URL, '') });
    }
  });
  page.on('pageerror', (e) => jsErrors.push(String(e.message ?? e)));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) jsErrors.push(m.text());
  });
  page.on('dialog', (d) => d.accept().catch(() => {}));

${buildLoginBlock(config, user)}
  await page.goto(BASE_URL + ${escapeStr(f.path)});
  await page.waitForLoadState('networkidle').catch(() => {});
${buildActionBlock(f)}
${buildAssertionBlock(f, config)}
});
`;
}

export function writeReproTests(taskList, config, outDir) {
  const verified = taskList.filter((t) => t.reproduced === true && t.kind !== 'spec' && t.sample);
  if (verified.length === 0) return [];

  const reproDir = join(outDir, 'repro');
  mkdirSync(reproDir, { recursive: true });
  const files = [];

  verified.forEach((task, idx) => {
    const num = String(idx + 1).padStart(2, '0');
    const name = `${num}-${slugify(task.kind)}-${slugify(task.screens[0])}.spec.ts`;
    const relPath = `repro/${name}`;
    writeFileSync(join(reproDir, name), generateReproSource(task, config));
    task.reproFile = relPath;
    files.push(relPath);
  });

  return files;
}
