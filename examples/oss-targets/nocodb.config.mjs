// CleanRepro starter config for a local NocoDB (nocodb/nocodb) Docker instance.
// Start NocoDB on port 18080, create an Admin and Viewer account, then run:
//   npx cleanrepro --config examples/oss-targets/nocodb.config.mjs --minutes 4
export default {
  name: 'nocodb-local',
  baseUrl: process.env.NOCODB_URL || 'http://127.0.0.1:18080',
  async login(page, user) {
    const base = process.env.NOCODB_URL || 'http://127.0.0.1:18080';
    await page.goto(`${base}/signin`, { waitUntil: 'domcontentloaded', timeout: 25_000 });
    await page.locator('input[type="email"]').first().fill(user.username, { timeout: 20_000 });
    await page.locator('input[type="password"]').first().fill(user.password, { timeout: 20_000 });
    await page.locator('button[type="submit"]').first().click({ timeout: 20_000 });
    await page.waitForURL((u) => !u.pathname.includes('/signin'), { timeout: 25_000 });
    await page.waitForFunction(() => (document.body?.innerText?.trim().length ?? 0) > 20, null, { timeout: 20_000 }).catch(() => {});
    // Dismiss optional first-run onboarding modal if present
    const skipBtn = page.getByRole('button', { name: /^skip$/i }).first();
    if (await skipBtn.isVisible().catch(() => false)) {
      await skipBtn.click().catch(() => {});
      await page.waitForTimeout(1000);
    }
  },
  roles: [
    {
      login: 'admin',
      role: 'Super Admin',
      username: process.env.NOCODB_ADMIN_EMAIL || 'admin@example.com',
      password: process.env.NOCODB_ADMIN_PASSWORD || 'AdminPassword123!',
    },
    {
      login: 'viewer',
      role: 'Viewer',
      username: process.env.NOCODB_VIEWER_EMAIL || 'viewer@example.com',
      password: process.env.NOCODB_VIEWER_PASSWORD || 'ViewerPassword123!',
    },
  ],
  startPaths: (process.env.NOCODB_START_PATHS || '/').split(','),
  sessionExpiredPattern: /\/signin(\?|$)/i,
  skipPathPattern: /\/(signin|signup|signout|logout)/i,
  skipActionPattern: /^(sign out|log out|delete account|delete workspace|try nocodb cloud)$/i,
  navSelector: 'nav a, aside a',
};
