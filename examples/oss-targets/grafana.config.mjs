// CleanRepro starter config for a local Grafana OSS (grafana/grafana-oss) Docker instance.
// Start Grafana on port 13000, seed Admin/Editor/Viewer accounts, then run:
//   npx cleanrepro --config examples/oss-targets/grafana.config.mjs --minutes 4
export default {
  name: 'grafana-local',
  baseUrl: process.env.GRAFANA_URL || 'http://127.0.0.1:13000',
  auth: {
    loginPath: '/login',
    usernameSelector: 'input[name="user"]',
    passwordSelector: 'input[name="password"]',
    submitSelector: 'button[type="submit"]',
    waitForUrl: (url) => !url.pathname.includes('/login'),
  },
  async login(page, user) {
    const base = (process.env.GRAFANA_URL || 'http://127.0.0.1:13000').replace(/\/+$/, '');
    await page.goto(`${base}/login`, { waitUntil: 'networkidle', timeout: 25_000 }).catch(() => {});
    await page.locator('input[name="user"]').first().fill(user.username, { timeout: 20_000 });
    await page.locator('input[name="password"]').first().fill(user.password, { timeout: 20_000 });
    await page.locator('button[type="submit"]').first().click({ timeout: 20_000 });
    await page.waitForURL((url) => !url.pathname.includes('/login'), { timeout: 30_000 });
    await page.waitForLoadState('networkidle', { timeout: 10_000 }).catch(() => {});
    // Wait briefly for the one-time "Grafana Assistant is now available to OSS users" splash modal and dismiss it so it persists in user-storage.
    const splashHeading = page.getByText(/Grafana Assistant is now available/i).first();
    if (await splashHeading.waitFor({ state: 'visible', timeout: 3500 }).then(() => true).catch(() => false)) {
      const closeBtn = page.locator('[role="dialog"] button[aria-label*="Close" i], [aria-modal="true"] button[aria-label*="Close" i]').first();
      if (await closeBtn.isVisible().catch(() => false)) {
        await closeBtn.click().catch(() => {});
      } else {
        await page.keyboard.press('Escape').catch(() => {});
      }
      await splashHeading.waitFor({ state: 'hidden', timeout: 5_000 }).catch(() => {});
    }
  },
  roles: [
    {
      login: 'admin',
      role: 'Admin',
      username: process.env.GRAFANA_ADMIN_USER || 'admin',
      password: process.env.GRAFANA_ADMIN_PASSWORD || 'AdminPassword123!',
    },
    {
      login: 'editor',
      role: 'Editor',
      username: process.env.GRAFANA_EDITOR_USER || 'editor',
      password: process.env.GRAFANA_EDITOR_PASSWORD || 'EditorPassword123!',
    },
    {
      login: 'viewer',
      role: 'Viewer',
      username: process.env.GRAFANA_VIEWER_USER || 'viewer',
      password: process.env.GRAFANA_VIEWER_PASSWORD || 'ViewerPassword123!',
    },
  ],
  startPaths: [
    '/dashboards',
    '/d/slo-overview/production-slo-overview',
    '/alerting/list',
    '/connections/datasources',
    '/admin/users',
  ],
  // Filter expected Kubernetes-style GET-before-create user-storage lookups, uninitialized alert admin config, and optional uninstalled plugin probes.
  ignoreResponse: (url, status) =>
    status === 404 &&
    (/\/apis\/userstorage\.grafana\.app\//.test(url) ||
      /\/api\/plugins\/grafana-(irm|oncall)-app\/settings/.test(url) ||
      /\/api\/v1\/ngalert\/admin_config/.test(url)),
  // Grafana renders empty search states and custom date-picker validation inside [role=alert].
  ignoreToastPattern: /no results found for your query|please enter a past date/i,
  sessionExpiredPattern: /\/login(\?|$)/i,
  skipPathPattern: /\/(login|logout|signup)/i,
  skipActionPattern: /^(sign out|log out|delete user|delete organization)$/i,
  navSelector: 'nav a',
};
