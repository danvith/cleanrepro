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
  // Grafana renders empty search states inside [role=alert].
  ignoreToastPattern: /no results found for your query/i,
  sessionExpiredPattern: /\/login(\?|$)/i,
  skipPathPattern: /\/(login|logout|signup)/i,
  skipActionPattern: /^(sign out|log out|delete user|delete organization)$/i,
  navSelector: 'nav a',
};
