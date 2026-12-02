// CleanRepro starter config for a local Directus (directus/directus) Docker instance.
// Start Directus locally on port 18055, seed Admin and Editor/Viewer accounts, then run:
//   npx cleanrepro --config examples/oss-targets/directus.config.mjs --minutes 5
export default {
  name: 'directus-local',
  baseUrl: process.env.DIRECTUS_URL || 'http://127.0.0.1:18055',
  auth: {
    loginPath: '/admin/login',
    usernameSelector: 'input[type="email"]',
    passwordSelector: 'input[type="password"]',
    submitSelector: 'button[type="submit"]',
    waitForUrl: /\/admin\/content/,
  },
  roles: [
    {
      login: 'admin',
      role: 'Administrator',
      username: process.env.DIRECTUS_ADMIN_EMAIL || 'admin@example.com',
      password: process.env.DIRECTUS_ADMIN_PASSWORD || 'AdminPassword123!',
    },
    {
      login: 'editor',
      role: 'Editor',
      username: process.env.DIRECTUS_EDITOR_EMAIL || 'editor@example.com',
      password: process.env.DIRECTUS_EDITOR_PASSWORD || 'EditorPassword123!',
    },
  ],
  startPaths: ['/admin/content/projects', '/admin/content', '/admin/files', '/admin/users'],
  sessionExpiredPattern: /\/admin\/login(\?|$)/i,
  skipPathPattern: /\/admin\/(login|logout)/i,
  skipActionPattern: /^(sign out|log out|delete account)$/i,
  navSelector: 'nav a, .module-bar a',
};
