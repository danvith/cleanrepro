import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const DEFAULT_PATTERNS = {
  submit: /^(save|create|add|submit|done|ok|apply|confirm|approve|reject|assign|invite|move|upload|publish|start|run|connect|update|continue|next|sign in|log in|search)/i,
  never: /\b(log ?out|sign ?out)\b/i,
  destructive: /\b(delete|remove|archive|cancel|revoke|disable|block|reset|clear|purge|destroy)\b/i,
  loading: /\b(loading\.\.\.|loading…)\b/i,
};

const DEFAULT_TEMPLATE = (path) =>
  path
    .split('?')[0]
    .replace(/\/(?:[0-9a-f]{8}-[0-9a-f-]{27}|[0-9a-f]{12,}|\d+|[A-Z]{2,}-\d+)(?=\/|$)/gi, '/:id') || '/';

/**
 * Default form-based login handler when a role specifies credentials instead of a custom login().
 */
async function defaultLogin(page, user, config) {
  if (user.storageState) {
    // Loaded via browser.newContext({ storageState }); just navigate to baseUrl.
    await page.goto(config.baseUrl + (user.startPaths?.[0] ?? config.startPaths[0]), {
      waitUntil: 'domcontentloaded',
      timeout: 20_000,
    });
    return;
  }

  const auth = user.auth ?? config.auth;
  if (!auth) return;

  const loginPath = auth.loginPath ?? '/login';
  await page.goto(config.baseUrl + loginPath, { waitUntil: 'domcontentloaded', timeout: 20_000 });

  const userSel = auth.usernameSelector ?? 'input[name="email"], input[name="username"], input[type="email"], input[type="text"]';
  const passSel = auth.passwordSelector ?? 'input[name="password"], input[type="password"]';
  const submitSel = auth.submitSelector ?? 'button[type="submit"], input[type="submit"]';

  if (user.username !== undefined) {
    await page.locator(userSel).first().fill(String(user.username), { timeout: 20_000 });
  }
  if (user.password !== undefined) {
    await page.locator(passSel).first().fill(String(user.password), { timeout: 20_000 });
  }
  await page.locator(submitSel).first().click({ timeout: 20_000 });

  if (auth.waitForUrl) {
    await page.waitForURL(auth.waitForUrl, { timeout: 25_000 });
  } else {
    await page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => {});
  }
}

function toRegex(val, fallback) {
  if (!val) return fallback;
  if (val instanceof RegExp) return val;
  if (typeof val === 'string') return new RegExp(val, 'i');
  return fallback;
}

/**
 * Load and validate a CleanRepro config (.mjs, .js, or .json).
 */
export async function loadConfig(configPath) {
  const fullPath = resolve(configPath);
  if (!existsSync(fullPath)) {
    throw new Error(`Config file not found: ${fullPath}`);
  }

  let raw;
  if (fullPath.endsWith('.json')) {
    raw = JSON.parse(readFileSync(fullPath, 'utf8'));
  } else {
    const mod = await import(pathToFileURL(fullPath).href);
    raw = mod.default ?? mod;
  }

  if (!raw || typeof raw !== 'object') {
    throw new Error(`Config must export an object: ${fullPath}`);
  }
  if (!raw.baseUrl || typeof raw.baseUrl !== 'string') {
    throw new Error('Config requires a non-empty string "baseUrl" (e.g. "http://127.0.0.1:3000").');
  }

  const baseUrl = raw.baseUrl.replace(/\/+$/, '');
  const roles = raw.roles ?? raw.users;
  if (!Array.isArray(roles) || roles.length === 0) {
    throw new Error('Config requires a non-empty "roles" array (each entry needs at least { login, role }).');
  }

  const normalizedRoles = roles.map((u, idx) => {
    if (!u || typeof u !== 'object') {
      throw new Error(`roles[${idx}] must be an object.`);
    }
    const login = u.login ?? u.name ?? u.username ?? `role-${idx + 1}`;
    const role = u.role ?? login;
    return {
      ...u,
      login: String(login),
      role: String(role),
    };
  });

  const config = {
    name: raw.name ?? 'app',
    baseUrl,
    roles: normalizedRoles,
    startPaths: Array.isArray(raw.startPaths) && raw.startPaths.length ? raw.startPaths : ['/'],
    navSelector: raw.navSelector ?? 'nav a',
    viewport: raw.viewport ?? { width: 1440, height: 900 },
    locale: raw.locale ?? 'en-US',
    timezone: raw.timezone ?? 'UTC',
    auth: raw.auth ?? null,
    login: typeof raw.login === 'function' ? raw.login : (page, user) => defaultLogin(page, user, config),
    template: typeof raw.template === 'function' ? raw.template : DEFAULT_TEMPLATE,
    streamPattern: toRegex(raw.streamPattern, null),
    skipPathPattern: toRegex(raw.skipPathPattern, null),
    skipActionPattern: toRegex(raw.skipActionPattern, null),
    ignoreToastPattern: toRegex(raw.ignoreToastPattern, null),
    ignoreResponse: typeof raw.ignoreResponse === 'function' ? raw.ignoreResponse : null,
    sessionExpiredPattern: toRegex(raw.sessionExpiredPattern, /\/protocol\/openid-connect\/|\/login(\?|$)/i),
    submitPattern: toRegex(raw.submitPattern, DEFAULT_PATTERNS.submit),
    neverPattern: toRegex(raw.neverPattern, DEFAULT_PATTERNS.never),
    destructivePattern: toRegex(raw.destructivePattern, DEFAULT_PATTERNS.destructive),
    loadingPattern: toRegex(raw.loadingPattern, DEFAULT_PATTERNS.loading),
    spec: typeof raw.spec === 'function' ? raw.spec : null,
    resetCommand: raw.resetCommand ?? null,
    configPath: fullPath,
  };

  return config;
}
