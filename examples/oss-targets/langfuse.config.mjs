// CleanRepro starter config for a local Langfuse Docker Compose instance.
// Start Langfuse locally, seed Owner and Viewer accounts, then run:
//   npx cleanrepro --config examples/oss-targets/langfuse.config.mjs --minutes 10
export default {
  name: 'langfuse-local',
  baseUrl: process.env.LANGFUSE_URL || 'http://127.0.0.1:3000',
  auth: {
    loginPath: '/auth/sign-in',
    usernameSelector: 'input[name="email"]',
    passwordSelector: 'input[name="password"]',
    submitSelector: 'button[type="submit"]',
  },
  roles: [
    {
      login: 'owner',
      role: 'Owner',
      username: process.env.LANGFUSE_OWNER_EMAIL || 'owner@example.test',
      password: process.env.LANGFUSE_OWNER_PASSWORD || 'change-me',
    },
    {
      login: 'viewer',
      role: 'Viewer',
      username: process.env.LANGFUSE_VIEWER_EMAIL || 'viewer@example.test',
      password: process.env.LANGFUSE_VIEWER_PASSWORD || 'change-me',
    },
  ],
  startPaths: ['/'],
  skipPathPattern: /\/auth\//i,
  navSelector: 'nav a, aside a',
};
