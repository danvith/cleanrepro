#!/usr/bin/env node
/**
 * Self-contained 30-second CleanRepro demo.
 * Starts a local multi-role SaaS app with 7 planted defects (6 deterministic bugs + 1 flaky one-shot 500),
 * runs CleanRepro crawl + clean-state verification, and writes report.md, pr-comment.md,
 * screenshots, and runnable Playwright repro/*.spec.ts files.
 */
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { startFixtureServer } from '../test/fixture-server.mjs';
import { loadConfig, runCleanRepro } from '../src/index.mjs';

const outArgIdx = process.argv.indexOf('--out');
const outDir = resolve(outArgIdx >= 0 && process.argv[outArgIdx + 1] ? process.argv[outArgIdx + 1] : 'runs/demo');

const fixture = await startFixtureServer();
const tmp = mkdtempSync(join(tmpdir(), 'cleanrepro-demo-cfg-'));
const cfgPath = join(tmp, 'demo.config.mjs');

writeFileSync(
  cfgPath,
  `export default {
  name: 'acme-saas-demo',
  baseUrl: ${JSON.stringify(fixture.baseUrl)},
  auth: {
    loginPath: '/login',
    usernameSelector: 'input[name="email"]',
    passwordSelector: 'input[name="password"]',
    submitSelector: 'button[type="submit"]',
    waitForUrl: '/dashboard',
  },
  roles: [
    { login: 'admin', role: 'Admin', username: 'admin@example.test', password: 'demo-password' },
    { login: 'viewer', role: 'Viewer', username: 'viewer@example.test', password: 'demo-password' },
  ],
  startPaths: ['/dashboard'],
  spec(seen) {
    const out = [];
    if (seen.get('viewer')?.has('Billing Admin')) {
      out.push({
        user: 'viewer',
        detail: 'Viewer role can see "Billing Admin" in primary navigation',
        source: 'RBAC policy section 2.1',
      });
    }
    return out;
  },
};
`
);

try {
  console.log(`Started local demo SaaS at ${fixture.baseUrl}`);
  const config = await loadConfig(cfgPath);
  const res = await runCleanRepro(config, {
    minutes: 2,
    parallel: 2,
    perPage: 20,
    outDir,
  });

  console.log('\n--- CleanRepro Demo Summary ---');
  console.log(`Actions executed:    ${res.meta.actions}`);
  console.log(`Raw findings:        ${res.meta.findings}`);
  console.log(`Verified bugs:       ${res.verified.length}`);
  console.log(`Flaky filtered out:  ${res.tasks.filter((t) => t.reproduced === false).length}`);
  console.log(`Repro tests written: ${res.reproFiles.length}`);
  console.log(`Report:              ${join(outDir, 'report.md')}`);
  console.log(`PR comment:          ${join(outDir, 'pr-comment.md')}`);
} finally {
  await fixture.close();
  rmSync(tmp, { recursive: true, force: true });
}
