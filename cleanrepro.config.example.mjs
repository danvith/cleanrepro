export default {
  name: 'my-saas-app',
  baseUrl: process.env.PREVIEW_URL || 'http://127.0.0.1:3000',

  // Declarative form login (or provide a custom async login(page, user) function,
  // or set storageState per role).
  auth: {
    loginPath: '/login',
    usernameSelector: 'input[name="email"]',
    passwordSelector: 'input[name="password"]',
    submitSelector: 'button[type="submit"]',
    waitForUrl: /\/dashboard/,
  },

  roles: [
    { login: 'admin', role: 'Admin', username: 'admin@example.test', password: 'demo-password' },
    { login: 'viewer', role: 'Viewer', username: 'viewer@example.test', password: 'demo-password' },
  ],

  startPaths: ['/dashboard'],
  navSelector: 'nav a',

  // Optional: reset your staging DB/container right before clean-state re-verification.
  // resetCommand: 'docker compose -f compose.qa.yml restart api',

  // Optional: assert what navigation items each role must or must not see.
  spec(seenNavByRole) {
    const issues = [];
    if (seenNavByRole.get('viewer')?.has('Billing Admin')) {
      issues.push({
        user: 'viewer',
        detail: 'Viewer role can see "Billing Admin" in primary navigation',
        source: 'RBAC policy section 2.1',
      });
    }
    return issues;
  },
};
