// CleanRepro starter config for a local Plane (makeplane/plane) Docker Compose instance.
// Start Plane locally first, create two test accounts (Admin and Guest/Member), then run:
//   npx cleanrepro --config examples/oss-targets/plane.config.mjs --minutes 10
export default {
  name: 'plane-local',
  baseUrl: process.env.PLANE_URL || 'http://127.0.0.1:8080',
  auth: {
    loginPath: '/',
    usernameSelector: 'input[type="email"]',
    passwordSelector: 'input[type="password"]',
    submitSelector: 'button[type="submit"]',
  },
  roles: [
    {
      login: 'workspace-admin',
      role: 'Admin',
      username: process.env.PLANE_ADMIN_EMAIL || 'admin@example.test',
      password: process.env.PLANE_ADMIN_PASSWORD || 'change-me',
    },
    {
      login: 'workspace-guest',
      role: 'Guest',
      username: process.env.PLANE_GUEST_EMAIL || 'guest@example.test',
      password: process.env.PLANE_GUEST_PASSWORD || 'change-me',
    },
  ],
  startPaths: ['/'],
  skipPathPattern: /\/(sign-out|logout|auth\/)/i,
  navSelector: 'nav a, aside a',
};
