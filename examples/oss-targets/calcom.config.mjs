// CleanRepro starter config for a local Cal.com / Cal.diy Docker instance.
// Start Cal locally, seed an Owner and a Member account, then run:
//   npx cleanrepro --config examples/oss-targets/calcom.config.mjs --minutes 10
export default {
  name: 'cal-local',
  baseUrl: process.env.CAL_URL || 'http://127.0.0.1:3000',
  auth: {
    loginPath: '/auth/login',
    usernameSelector: 'input[name="email"]',
    passwordSelector: 'input[name="password"]',
    submitSelector: 'button[type="submit"]',
    waitForUrl: /\/(event-types|bookings)/,
  },
  roles: [
    {
      login: 'owner',
      role: 'Owner',
      username: process.env.CAL_OWNER_EMAIL || 'owner@example.test',
      password: process.env.CAL_OWNER_PASSWORD || 'change-me',
    },
    {
      login: 'member',
      role: 'Member',
      username: process.env.CAL_MEMBER_EMAIL || 'member@example.test',
      password: process.env.CAL_MEMBER_PASSWORD || 'change-me',
    },
  ],
  startPaths: ['/event-types', '/bookings/upcoming'],
  skipPathPattern: /\/auth\/(logout|login)/i,
  navSelector: 'nav a',
};
