import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { resolve } from 'node:path';
import { loadPlaywright } from './playwright-loader.mjs';
import { tasks, renderReport, renderPrComment } from './tasks.mjs';
import { writeReproTests } from './repro-generator.mjs';

/**
 * Collect visible interactive controls in DOM order and tag each with data-cleanrepro-i.
 */
function collectControls() {
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return (
      r.width > 0 &&
      r.height > 0 &&
      s.visibility !== 'hidden' &&
      s.display !== 'none' &&
      !el.closest('details:not([open]) > :not(summary)')
    );
  };
  const labelOf = (el) =>
    (
      el.getAttribute('aria-label') ||
      el.innerText ||
      el.title ||
      el.getAttribute('placeholder') ||
      el.value ||
      ''
    )
      .trim()
      .replace(/\s+/g, ' ')
      .slice(0, 60);

  const sel =
    'button, [role=button], [role=tab], [role=menuitem], [role=switch], summary, input[type=checkbox], select, input:not([type]), input[type=text], input[type=search]';
  document.querySelectorAll('[data-cleanrepro-i]').forEach((el) => el.removeAttribute('data-cleanrepro-i'));

  const seen = new Map();
  return [...document.querySelectorAll(sel)]
    .filter((el) => visible(el) && !el.disabled && !el.closest('[aria-hidden=true]'))
    .map((el, i) => {
      el.setAttribute('data-cleanrepro-i', String(i));
      const name = labelOf(el);
      const kind = el.matches('input, textarea') ? 'type' : el.tagName === 'SELECT' ? 'select' : 'click';
      const k = `${kind}|${name}`;
      const nth = seen.get(k) ?? 0;
      seen.set(k, nth + 1);
      return {
        i,
        kind,
        name,
        nth,
        shell: !!el.closest('nav, header, .sidebar, .topbar, .shell-nav'),
        inDialog: !!el.closest('dialog, [role=dialog]'),
      };
    });
}

/**
 * Snapshot objective UI signals on the current screen.
 */
function takeSnapshot({ loadingSource, loadingFlags }) {
  const body = document.body?.innerText ?? '';
  const junk = ['undefined', 'NaN', '[object Object]', 'Invalid Date'].filter((w) =>
    new RegExp(`(^|[^\\p{L}])${w.replace(/[[\]]/g, '\\$&')}([^\\p{L}]|$)`, 'u').test(body)
  );
  const loadingRe = new RegExp(loadingSource, loadingFlags);
  const isVisibleEl = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 4 && r.height > 4 && s.display !== 'none' && s.visibility !== 'hidden' && Number(s.opacity) > 0.05;
  };
  return {
    url: location.pathname + location.search,
    blank: (document.body?.innerText.trim().length ?? 0) < 5,
    junk,
    toasts: [...document.querySelectorAll('.toast-error, [role=alert]')]
      .filter(isVisibleEl)
      .map((t) => t.innerText.trim())
      .filter(Boolean),
    loading: loadingRe.test(body) || !!document.querySelector('[aria-busy=true]'),
    dialog: !!document.querySelector('dialog[open], [role=dialog]'),
    hscroll: document.documentElement.scrollWidth > window.innerWidth + 1,
  };
}

/**
 * Detect floating UI elements (menus, listboxes, dialogs, popovers) that overflow the viewport or are occluded.
 */
function checkFloating() {
  const out = [];
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return (
      r.width > 8 &&
      r.height > 8 &&
      s.visibility !== 'hidden' &&
      s.display !== 'none' &&
      Number(s.opacity) > 0.05
    );
  };
  const labelOf = (el) =>
    (el.getAttribute('aria-label') || el.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 40);

  const hasClippingParent = (el) => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (/(auto|scroll|hidden|clip)/.test(`${s.overflowX} ${s.overflowY}`)) return true;
    }
    return false;
  };

  const els = [
    ...new Set(document.querySelectorAll('[role=menu], [role=listbox], [role=dialog], dialog[open], :popover-open')),
  ].filter((el) => visible(el) && !hasClippingParent(el));

  for (const el of els) {
    const r = el.getBoundingClientRect();
    if (r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.left < -1 || r.top < -1) {
      out.push(
        `"${labelOf(el)}" overflows viewport (${Math.round(r.left)},${Math.round(r.top)}-${Math.round(
          r.right
        )},${Math.round(r.bottom)} in ${innerWidth}x${innerHeight})`
      );
    }
    const bottom = Math.min(r.bottom, innerHeight);
    const right = Math.min(r.right, innerWidth);
    const pts = [
      [r.left + 6, r.top + 6],
      [right - 6, r.top + 6],
      [r.left + 6, bottom - 6],
      [right - 6, bottom - 6],
      [(r.left + right) / 2, (r.top + bottom) / 2],
    ];
    const covered = pts
      .map(([x, y]) => document.elementFromPoint(x, y))
      .filter((h) => h && !el.contains(h) && !h.contains(el));
    if (covered.length) {
      out.push(
        `"${labelOf(el)}" is occluded or clipped by "${labelOf(covered[0]) || covered[0].tagName.toLowerCase()}"`
      );
    }
  }
  return out;
}

async function settle(page, max = 6000) {
  const end = Date.now() + max;
  const busy = () => {
    const now = Date.now();
    for (const [r, t] of page.__inflight) {
      if (now - t > 10_000) page.__inflight.delete(r);
    }
    return page.__inflight.size;
  };
  while (Date.now() < end) {
    if (busy() === 0) {
      await page.waitForTimeout(300);
      if (busy() === 0) return;
    } else {
      await page.waitForTimeout(100);
    }
  }
}

function trackNetwork(page, config) {
  page.__inflight = new Map();
  const skip = (r) =>
    config.streamPattern?.test(r.url()) || !['document', 'fetch', 'xhr', 'script'].includes(r.resourceType());
  page.on('request', (r) => {
    if (!skip(r)) page.__inflight.set(r, Date.now());
  });
  for (const ev of ['requestfinished', 'requestfailed']) {
    page.on(ev, (r) => page.__inflight.delete(r));
  }
  page.on('framenavigated', (f) => {
    if (f === page.mainFrame()) page.__inflight.clear();
  });
}

async function fillForm(page, scope, stamp) {
  const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
  const fields = scope.locator('input:visible, textarea:visible, select:visible, [contenteditable=true]:visible');
  const n = await fields.count();
  const done = [];

  for (let i = 0; i < n; i++) {
    const f = fields.nth(i);
    const [tag, type, ro] = await f.evaluate((el) => [
      el.tagName,
      (el.getAttribute('type') || '').toLowerCase(),
      el.readOnly || el.disabled,
    ]);
    if (ro) continue;
    const label = await f.evaluate((el) =>
      (el.getAttribute('aria-label') || el.labels?.[0]?.innerText || el.getAttribute('placeholder') || el.name || el.tagName.toLowerCase())
        .trim()
        .replace(/\s+/g, ' ')
        .slice(0, 40)
    );
    const typedDefault = {
      email: 'qa.tester@example.test',
      number: '3',
      range: '3',
      date: tomorrow,
      'datetime-local': `${tomorrow}T10:00`,
      time: '10:00',
      month: tomorrow.slice(0, 7),
      tel: '+15550100100',
      url: 'https://example.test/qa',
      color: '#3366cc',
    }[type];

    try {
      if (type === 'checkbox' || type === 'radio') {
        await f.check({ timeout: 1500 });
        done.push(`${label}: checked`);
      } else if (type === 'file') {
        await f.setInputFiles({
          name: 'cleanrepro-test.txt',
          mimeType: 'text/plain',
          buffer: Buffer.from('cleanrepro test file'),
        });
        done.push(`${label}: file cleanrepro-test.txt`);
      } else if (type === 'password' || type === 'hidden') {
        continue;
      } else if (tag === 'SELECT') {
        const opts = await f
          .locator('option')
          .evaluateAll((os) => os.filter((o) => o.value).map((o) => [o.value, o.innerText.trim()]));
        if (opts.length) {
          await f.selectOption(opts.at(-1)[0]);
          done.push(`${label}: ${opts.at(-1)[1]}`);
        }
      } else {
        const val =
          tag === 'TEXTAREA' || tag !== 'INPUT'
            ? 'CleanRepro check: "quoted" text\nwith newline'
            : typedDefault ?? `QA ${stamp.slice(11)}`;
        await f.fill(val);
        done.push(`${label}: ${val.split('\n')[0]}`);
      }
    } catch {
      // Skip custom picker inputs that cannot be filled directly.
    }
  }
  return done;
}

async function locateAction(page, action) {
  const all = await page.evaluate(collectControls);
  const match = all.find((x) => x.kind === action.kind && x.name === action.name && x.nth === action.nth);
  return match ? page.locator(`[data-cleanrepro-i="${match.i}"]`) : null;
}

/**
 * Run CleanRepro crawl + clean-state verification and emit report, PR comment, and Playwright repro specs.
 */
export async function runCleanRepro(config, options = {}) {
  const minutes = Number(options.minutes ?? 15);
  const perPage = Number(options.perPage ?? 30);
  const parallel = Number(options.parallel ?? 3);
  const noVerify = Boolean(options.noVerify);
  const verifyDir = options.verifyDir ? resolve(options.verifyDir) : null;
  const silent = Boolean(options.silent);
  const loadingTimeoutMs = Number(options.loadingTimeoutMs ?? 8000);

  const selectedUsers = options.users?.length
    ? config.roles.filter((u) => options.users.includes(u.login) || options.users.includes(u.role))
    : config.roles;

  if (selectedUsers.length === 0) {
    throw new Error('No matching roles selected for run.');
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const outDir = verifyDir ?? resolve(options.outDir ?? `runs/${config.name}-${stamp}`);
  mkdirSync(`${outDir}/shots`, { recursive: true });

  const deadline = Date.now() + minutes * 60_000;
  const findings = [];
  const observations = [];
  const doneActions = new Set();
  const log = (...args) => {
    if (!silent) console.log(new Date().toISOString().slice(11, 19), ...args);
  };

  const snapArg = {
    loadingSource: config.loadingPattern.source,
    loadingFlags: config.loadingPattern.flags,
  };

  async function act(page, path, action, variant, fresh = true) {
    const net = [];
    const errs = [];
    let writes = 0;

    const onReq = (r) => {
      if (r.method() !== 'GET' && r.url().startsWith(config.baseUrl)) writes++;
    };
    const onResp = (r) => {
      const u = r.url();
      if (r.status() >= 400 && u.startsWith(config.baseUrl) && !config.ignoreResponse?.(u, r.status())) {
        net.push({
          status: r.status(),
          method: r.request().method(),
          url: u.replace(config.baseUrl, '').slice(0, 160),
          resp: r,
        });
      }
    };
    const onErr = (e) => errs.push(`JS exception: ${String(e.message ?? e).slice(0, 200)}`);
    const onConsole = (m) => {
      if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) {
        errs.push(`Console error: ${m.text().slice(0, 200)}`);
      }
    };

    page.on('request', onReq);
    page.on('response', onResp);
    page.on('pageerror', onErr);
    page.on('console', onConsole);

    const steps = [`Open ${decodeURIComponent(path)}`];
    let submitText = null;

    try {
      const here = () => page.url().slice(config.baseUrl.length).split('#')[0];
      if (fresh || here() !== path) {
        await page.goto(config.baseUrl + path, { waitUntil: 'domcontentloaded', timeout: 20_000 }).catch(() => {});
        await settle(page);
      }

      let pops = [];
      if (action) {
        const el = await locateAction(page, action);
        if (!el) return { steps, out: [], variant, submitText, opened: false, dirty: true, skipped: 'element not found' };

        if (action.kind === 'type') {
          steps.push(`Type into "${action.name}" and press Enter`);
          await el.fill(`QA ${stamp.slice(11)}`, { timeout: 3000 });
          await el.press('Enter');
        } else if (action.kind === 'select') {
          steps.push(`Select last option in "${action.name}"`);
          const vals = await el.locator('option').evaluateAll((os) => os.map((x) => x.value));
          if (vals.length) await el.selectOption(vals.at(-1));
        } else {
          steps.push(`Click "${action.name || '(unlabeled)'}"${action.nth ? ` (#${action.nth + 1})` : ''}`);
          await el.click({ timeout: 3000 });
        }

        await settle(page);
        pops = await page.evaluate(checkFloating);

        const scope = page.locator('dialog[open], [role=dialog]').last();
        if (variant && (await scope.count())) {
          const submit = scope.getByRole('button').filter({ hasText: config.submitPattern }).last();
          if (await submit.count()) {
            if (variant === 'filled') {
              const done = await fillForm(page, scope, stamp);
              steps.push(`Fill form: ${done.join('; ') || 'no editable fields'}`);
              pops.push(...(await page.evaluate(checkFloating)));
            }
            submitText = (await submit.innerText()).trim().slice(0, 40);
            steps.push(`${variant === 'empty' ? 'Without filling, click' : 'Click'} "${submitText}"`);
            await submit.click({ timeout: 3000 }).catch(() => {});
            await settle(page);
          } else {
            return { steps, out: [], variant: null, submitText: null, opened: true, dirty: true, skipped: 'dialog has no submit button' };
          }
        }
      }

      let s = await page.evaluate(takeSnapshot, snapArg);
      if (s.blank) {
        // Give heavy SPAs (Nuxt/Next.js/Vue) a brief hydration window before flagging a blank screen.
        await page
          .waitForFunction(() => (document.body?.innerText.trim().length ?? 0) >= 5, null, { timeout: 4000 })
          .catch(() => {});
        await settle(page, 2000);
        s = await page.evaluate(takeSnapshot, snapArg);
      }
      if (config.ignoreToastPattern) {
        s.toasts = s.toasts.filter((t) => !config.ignoreToastPattern.test(t));
      }

      const out = [];
      for (const n of net) {
        const body = await n.resp.text().catch(() => '');
        const expected = variant === 'empty' && n.status >= 400 && n.status < 500 && s.toasts.length > 0;
        if (!expected) {
          out.push({
            kind: n.status >= 500 ? 'server-5xx' : n.status === 403 ? 'forbidden' : 'http-4xx',
            detail: `${n.status} ${n.method} ${n.url}`,
            evidence: body.slice(0, 400),
            toast: s.toasts.at(-1),
          });
        }
      }
      for (const e of errs) out.push({ kind: 'js-error', detail: e });
      if (s.blank) out.push({ kind: 'blank-screen', detail: 'Screen became blank after action' });
      for (const j of s.junk) out.push({ kind: 'junk-text', detail: `UI rendered "${j}"` });
      if (s.toasts.length && variant !== 'empty' && !net.length) {
        out.push({ kind: 'error-toast', detail: `Error toast: "${s.toasts.at(-1).slice(0, 160)}"` });
      }
      for (const p of new Set(pops)) out.push({ kind: 'popup-layout', detail: p });
      if (!action && s.hscroll) {
        out.push({ kind: 'page-layout', detail: `Horizontal overflow at width ${config.viewport.width}` });
      }
      if (s.loading) {
        await page.waitForTimeout(loadingTimeoutMs);
        if ((await page.evaluate(takeSnapshot, snapArg)).loading) {
          out.push({ kind: 'stuck-loading', detail: `Loading state did not resolve within ${Math.round(loadingTimeoutMs / 1000)}s` });
        }
      }

      const dirty = !!(
        writes ||
        variant ||
        s.dialog ||
        s.toasts.length ||
        pops.length ||
        here() !== path ||
        (await page.evaluate(() => !!document.querySelector(':popover-open, [role=menu], [role=listbox]')))
      );

      return { steps, out, variant, submitText, opened: s.dialog, dirty };
    } catch (e) {
      return { steps, out: [], variant, submitText, opened: false, dirty: true, skipped: e.message.split('\n')[0] };
    } finally {
      page.off('request', onReq);
      page.off('response', onResp);
      page.off('pageerror', onErr);
      page.off('console', onConsole);
    }
  }

  async function record(page, user, path, action, result) {
    for (const f of result.out) {
      const shot = `shots/${findings.length + 1}.png`;
      await page.screenshot({ path: `${outDir}/${shot}` }).catch(() => {});
      findings.push({
        ...f,
        user: user.login,
        role: user.role,
        path,
        template: config.template(path),
        action: action ? { kind: action.kind, name: action.name, nth: action.nth, shell: !!action.shell } : null,
        submitText: result.submitText ?? null,
        steps: result.steps,
        variant: result.variant,
        shot,
        title: await page.title().catch(() => ''),
      });
      log(`x ${user.login} ${decodeURIComponent(path)} | ${result.steps.slice(1).join(' -> ') || 'open'} | ${f.detail}`);
    }
  }

  async function newRoleContext(browser, user) {
    const ctxOpts = {
      baseURL: config.baseUrl,
      viewport: config.viewport,
      locale: config.locale,
      timezoneId: config.timezone,
      ignoreHTTPSErrors: true,
      acceptDownloads: true,
      permissions: ['clipboard-read', 'clipboard-write'],
    };
    if (user.storageState) ctxOpts.storageState = user.storageState;
    const ctx = await browser.newContext(ctxOpts);
    ctx.setDefaultTimeout(8000);
    return ctx;
  }

  async function exploreRole(browser, user, remainingWaves = 1) {
    const ctx = await newRoleContext(browser, user);
    const page = await ctx.newPage();
    trackNetwork(page, config);
    page.on('dialog', (d) => d.accept().catch(() => {}));
    await config.login(page, user);

    const queue = [...(user.startPaths ?? config.startPaths)];
    const seenPath = new Set();
    const perTemplate = new Map();
    const reloginAttempted = new Set();
    const slice = Date.now() + Math.max(0, deadline - Date.now()) / Math.max(1, remainingWaves);

    while (queue.length && Date.now() < Math.min(slice, deadline)) {
      const path = queue.shift();
      const tpl = config.template(path);
      if (seenPath.has(path) || (perTemplate.get(tpl) ?? 0) >= 2) continue;

      const visit = await act(page, path, null, null);
      if (config.sessionExpiredPattern?.test(page.url()) && !reloginAttempted.has(path)) {
        reloginAttempted.add(path);
        await config.login(page, user);
        queue.unshift(path);
        continue;
      }

      seenPath.add(path);
      perTemplate.set(tpl, (perTemplate.get(tpl) ?? 0) + 1);
      await record(page, user, path, null, visit);

      const hrefs = await page.$$eval('a[href]', (as) => as.map((a) => a.href));
      for (const h of hrefs) {
        if (!h.startsWith(config.baseUrl)) continue;
        const p = h.slice(config.baseUrl.length).split('#')[0] || '/';
        if (!seenPath.has(p) && !config.skipPathPattern?.test(p)) queue.push(p);
      }

      const all = await page.evaluate(collectControls);
      observations.push({
        user: user.login,
        role: user.role,
        path,
        template: tpl,
        controls: [...new Set(all.map((a) => a.name).filter(Boolean))],
        links: await page.$$eval('a[href]', (as) => [
          ...new Set(
            as
              .map((a) => (a.getAttribute('aria-label') || a.innerText).trim().replace(/\s+/g, ' ').slice(0, 60))
              .filter(Boolean)
          ),
        ]),
        nav: await page.$$eval(config.navSelector, (as) => [
          ...new Set(as.map((a) => a.innerText.trim().replace(/\s+/g, ' ').slice(0, 60)).filter(Boolean)),
        ]),
      });

      const actions = all.filter(
        (a) => !config.neverPattern.test(a.name) && !config.skipActionPattern?.test(a.name) && !a.inDialog
      );
      actions.sort((a, b) => Number(config.destructivePattern.test(a.name)) - Number(config.destructivePattern.test(b.name)));

      let count = 0;
      let dirty = false;
      for (const a of actions) {
        if (count >= perPage || Date.now() > Math.min(slice, deadline)) break;
        const key = `${user.login}|${a.shell ? '*' : tpl}|${a.kind}|${a.name}|${a.nth}`;
        if (doneActions.has(key)) continue;
        doneActions.add(key);
        count++;

        const r = await act(page, path, a, null, dirty);
        dirty = r.dirty;
        await record(page, user, path, a, r);

        if (r.opened && a.kind === 'click') {
          for (const v of ['empty', 'filled']) {
            const subRes = await act(page, path, a, v);
            await record(page, user, path, a, subRes);
          }
          dirty = true;
        }
      }
      log(`- ${user.login} ${decodeURIComponent(path)}: ${count} actions, ${queue.length} queued`);
    }

    await ctx.close();
  }

  async function verifyCleanState(browser) {
    if (config.resetCommand) {
      log(`running resetCommand: ${config.resetCommand}`);
      execSync(config.resetCommand, { stdio: 'inherit' });
    }

    const groups = new Map();
    for (const f of findings) {
      const sig = tasks.signature(f);
      if (!groups.has(sig)) groups.set(sig, f);
    }

    for (const f of groups.values()) {
      if (Date.now() > deadline + 15 * 60_000) {
        f.reproduced = null;
        continue;
      }
      const user = config.roles.find((u) => u.login === f.user);
      if (!user) {
        f.reproduced = false;
        continue;
      }

      const ctx = await newRoleContext(browser, user);
      const page = await ctx.newPage();
      trackNetwork(page, config);
      page.on('dialog', (d) => d.accept().catch(() => {}));

      try {
        await config.login(page, user);
        const r = await act(page, f.path, f.action ?? null, f.variant ?? null);
        const targetSig = tasks.signature(f);
        f.reproduced = !!r?.out.some((o) => tasks.signature({ ...f, ...o }) === targetSig);
      } catch {
        f.reproduced = false;
      }

      await ctx.close();
      log(`${f.reproduced ? 'REPRODUCED' : 'FILTERED'}: ${f.detail}`);
    }

    for (const f of findings) {
      f.reproduced = groups.get(tasks.signature(f)).reproduced;
    }
  }

  const { chromium } = await loadPlaywright();
  const browser = await chromium.launch({ args: [`--lang=${config.locale}`] });

  try {
    if (verifyDir) {
      const prevFindings = JSON.parse(readFileSync(`${outDir}/findings.json`, 'utf8')).filter((f) => f.kind !== 'spec');
      findings.push(...prevFindings);
      observations.push(...JSON.parse(readFileSync(`${outDir}/observations.json`, 'utf8')));
      for (const k of JSON.parse(readFileSync(`${outDir}/meta.json`, 'utf8')).actions ?? []) doneActions.add(k);
    } else {
      const pool = [...selectedUsers];
      await Promise.all(
        Array.from({ length: Math.min(parallel, pool.length) }, async () => {
          for (let u; (u = pool.shift()); ) {
            const remainingWaves = Math.ceil((pool.length + 1) / Math.min(parallel, selectedUsers.length));
            await exploreRole(browser, u, remainingWaves).catch((e) => log(`! ${u.login}: ${e.message.split('\n')[0]}`));
          }
        })
      );
      log(`crawl finished: ${findings.length} raw findings`);
    }

    writeFileSync(`${outDir}/meta.json`, JSON.stringify({ actions: [...doneActions] }, null, 2));

    if (!noVerify) {
      log('re-verifying unique findings on clean sessions');
      await verifyCleanState(browser);
    } else {
      for (const f of findings) f.reproduced = undefined;
    }
  } finally {
    await browser.close();
  }

  if (config.spec) {
    const seen = new Map(selectedUsers.map((u) => [u.login, new Set()]));
    for (const o of observations) {
      for (const t of o.nav ?? []) seen.get(o.user)?.add(t);
    }
    for (const f of config.spec(seen)) {
      const u = selectedUsers.find((x) => x.login === f.user) ?? { login: f.user, role: f.user };
      findings.push({
        kind: 'spec',
        ...f,
        role: u.role,
        path: '(navigation)',
        template: 'navigation',
        action: null,
        steps: [`Log in as ${u.login} (${u.role})`, 'Inspect primary navigation'],
        variant: null,
        shot: '',
        reproduced: true,
      });
    }
  }

  const taskList = tasks.build(findings, config);
  const reproFiles = writeReproTests(taskList, config, outDir);

  const meta = {
    target: config.name,
    stamp,
    users: selectedUsers,
    minutes,
    actions: doneActions.size,
    findings: findings.length,
    reproFiles,
  };

  const reportMd = renderReport(taskList, meta);
  const prCommentMd = renderPrComment(taskList, meta);

  writeFileSync(`${outDir}/findings.json`, JSON.stringify(findings, null, 2));
  writeFileSync(`${outDir}/observations.json`, JSON.stringify(observations, null, 2));
  writeFileSync(`${outDir}/tasks.json`, JSON.stringify(taskList, null, 2));
  writeFileSync(`${outDir}/report.md`, reportMd);
  writeFileSync(`${outDir}/pr-comment.md`, prCommentMd);

  const verified = taskList.filter((t) => t.reproduced === true);
  return {
    outDir,
    tasks: taskList,
    verified,
    reproFiles,
    reportMd,
    prCommentMd,
    meta,
  };
}
