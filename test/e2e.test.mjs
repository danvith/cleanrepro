import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { startFixtureServer } from './fixture-server.mjs';
import { loadConfig, runCleanRepro, upsertPrComment, PR_COMMENT_MARKER } from '../src/index.mjs';

const REPO_ROOT = resolve(new URL('..', import.meta.url).pathname);
const CLI_PATH = join(REPO_ROOT, 'bin', 'cleanrepro.mjs');

function runCliAsync(args, env = process.env) {
  return new Promise((resolvePromise, rejectPromise) => {
    const child = spawn(process.execPath, [CLI_PATH, ...args], { env, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => (stdout += d));
    child.stderr.on('data', (d) => (stderr += d));
    child.on('error', rejectPromise);
    child.on('close', (status) => resolvePromise({ status, stdout, stderr }));
  });
}

test('CLI --help and --version exit 0', () => {
  const help = spawnSync(process.execPath, [CLI_PATH, '--help'], { encoding: 'utf8' });
  assert.equal(help.status, 0);
  assert.match(help.stdout, /Zero-LLM, zero-flake exploratory QA/);

  const ver = spawnSync(process.execPath, [CLI_PATH, '--version'], { encoding: 'utf8' });
  assert.equal(ver.status, 0);
  assert.match(ver.stdout.trim(), /^\d+\.\d+\.\d+$/);

  const badMin = spawnSync(process.execPath, [CLI_PATH, '--minutes', 'abc'], { encoding: 'utf8' });
  assert.equal(badMin.status, 2);
  const badPar = spawnSync(process.execPath, [CLI_PATH, '--parallel', '0'], { encoding: 'utf8' });
  assert.equal(badPar.status, 2);
});

test('End-to-end crawl, clean-state verification, flaky filtering, and repro.spec.ts generation', async () => {
  const fixture = await startFixtureServer();
  const workDir = mkdtempSync(join(tmpdir(), 'cleanrepro-e2e-'));
  const cfgPath = join(workDir, 'cleanrepro.config.mjs');
  const outDir = join(workDir, 'out');

  writeFileSync(
    cfgPath,
    `export default {
      name: 'fixture-saas',
      baseUrl: ${JSON.stringify(fixture.baseUrl)},
      auth: {
        loginPath: '/login',
        usernameSelector: 'input[name="email"]',
        passwordSelector: 'input[name="password"]',
        submitSelector: 'button[type="submit"]',
        waitForUrl: /\\/dashboard/,
      },
      roles: [
        { login: 'admin', role: 'Admin', username: 'admin@example.test', password: 'pw' },
        { login: 'viewer', role: 'Viewer', username: 'viewer@example.test', password: 'pw' },
      ],
      startPaths: ['/dashboard'],
      spec(seen) {
        const out = [];
        if (seen.get('viewer')?.has('Billing Admin')) {
          out.push({ user: 'viewer', detail: 'Viewer should not see Billing Admin', source: 'RBAC spec' });
        }
        return out;
      },
    };`
  );

  try {
    const config = await loadConfig(cfgPath);
    const res = await runCleanRepro(config, {
      minutes: 2,
      parallel: 1,
      perPage: 20,
      outDir,
      silent: true,
    });

    const verifiedKinds = new Set(res.verified.map((t) => t.kind));
    assert.ok(verifiedKinds.has('server-5xx'), `Expected verified server-5xx, got: ${[...verifiedKinds]}`);
    assert.ok(verifiedKinds.has('forbidden'), `Expected verified forbidden (403 RBAC), got: ${[...verifiedKinds]}`);
    assert.ok(verifiedKinds.has('js-error'), `Expected verified js-error, got: ${[...verifiedKinds]}`);
    assert.ok(verifiedKinds.has('junk-text'), `Expected verified junk-text, got: ${[...verifiedKinds]}`);
    assert.ok(verifiedKinds.has('popup-layout'), `Expected verified popup-layout, got: ${[...verifiedKinds]}`);
    assert.equal(res.verified.filter((t) => t.kind === 'popup-layout').length, 1, 'Dialog without submit button must not produce duplicate popup-layout tasks');
    assert.ok(verifiedKinds.has('spec'), `Expected verified spec mismatch, got: ${[...verifiedKinds]}`);

    // One-shot flaky sync must be filtered out on clean-session re-verification
    const flakyTask = res.tasks.find((t) => t.signature.includes('/api/flaky-sync'));
    assert.ok(flakyTask, 'Expected flaky sync to be observed during crawl');
    assert.equal(flakyTask.reproduced, false, 'Flaky one-shot bug must NOT reproduce on clean state');

    // Empty invoice submission returns 400 + toast — must be ignored as expected validation
    const empty400 = res.tasks.find((t) => t.kind === 'http-4xx' && t.signature.includes('/api/invoices'));
    assert.equal(empty400, undefined, 'Expected empty-form 400 with validation toast to be ignored');

    // Artifacts and repro tests exist
    assert.ok(existsSync(join(outDir, 'report.md')));
    assert.ok(existsSync(join(outDir, 'pr-comment.md')));
    assert.ok(existsSync(join(outDir, 'tasks.json')));
    assert.ok(res.reproFiles.length >= 5, `Expected >=5 repro tests, got ${res.reproFiles.length}`);
    for (const rel of res.reproFiles) {
      const content = readFileSync(join(outDir, rel), 'utf8');
      assert.match(content, /import \{ test, expect/);
      assert.match(content, /test\(/);
    }

    // PR comment includes marker and table
    assert.ok(res.prCommentMd.includes(PR_COMMENT_MARKER));
    assert.match(res.prCommentMd, /Filtered 1 finding\(s\) that did not reproduce/);

    // CLI exit codes (async so fixture server event loop stays responsive):
    // --fail-on any -> exit 1; --fail-on none -> exit 0; two-phase --no-verify + --verify
    const cliFail = await runCliAsync([
      '--config', cfgPath, '--minutes', '1', '--parallel', '2',
      '--out', join(workDir, 'cli1'), '--fail-on', 'any',
    ]);
    assert.equal(cliFail.status, 1, `Expected exit 1 on verified bugs, stdout: ${cliFail.stdout}, stderr: ${cliFail.stderr}`);

    const cliPass = await runCliAsync([
      '--config', cfgPath, '--minutes', '1', '--parallel', '2',
      '--out', join(workDir, 'cli2'), '--fail-on', 'none',
    ]);
    assert.equal(cliPass.status, 0, `Expected exit 0 with --fail-on none, stderr: ${cliPass.stderr}`);

    const twoPhaseDir = join(workDir, 'two-phase');
    const phase1 = await runCliAsync([
      '--config', cfgPath, '--minutes', '1', '--parallel', '2',
      '--out', twoPhaseDir, '--no-verify', '--fail-on', 'none',
    ]);
    assert.equal(phase1.status, 0, `Expected phase1 exit 0, stderr: ${phase1.stderr}`);
    const phase2 = await runCliAsync([
      '--config', cfgPath, '--minutes', '1', '--verify', twoPhaseDir, '--fail-on', 'high',
    ]);
    assert.equal(phase2.status, 1, `Expected phase2 --fail-on high exit 1, stdout: ${phase2.stdout}, stderr: ${phase2.stderr}`);
  } finally {
    await fixture.close();
    rmSync(workDir, { recursive: true, force: true });
  }
});

test('upsertPrComment creates then updates a single deduplicated PR comment', async () => {
  const comments = [];
  let nextId = 100;

  const mockGh = http.createServer(async (req, res) => {
    let raw = '';
    for await (const c of req) raw += c;
    const body = raw ? JSON.parse(raw) : null;

    if (req.method === 'GET' && req.url.startsWith('/repos/acme/app/issues/7/comments')) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(comments));
      return;
    }
    if (req.method === 'POST' && req.url === '/repos/acme/app/issues/7/comments') {
      const created = { id: nextId++, body: body.body, html_url: 'https://github.com/acme/app/pull/7#issuecomment-100' };
      comments.push(created);
      res.writeHead(201, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(created));
      return;
    }
    if (req.method === 'PATCH' && req.url.startsWith('/repos/acme/app/issues/comments/')) {
      const id = Number(req.url.split('/').pop());
      const target = comments.find((c) => c.id === id);
      target.body = body.body;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(target));
      return;
    }
    res.writeHead(404);
    res.end();
  });

  await new Promise((r) => mockGh.listen(0, '127.0.0.1', r));
  const { port } = mockGh.address();
  const apiBase = `http://127.0.0.1:${port}`;

  try {
    const first = await upsertPrComment({
      token: 'ghs_test',
      repo: 'acme/app',
      prNumber: 7,
      body: `${PR_COMMENT_MARKER}\nFirst run`,
      apiBase,
    });
    assert.equal(first.action, 'created');
    assert.equal(comments.length, 1);

    const second = await upsertPrComment({
      token: 'ghs_test',
      repo: 'acme/app',
      prNumber: 7,
      body: `${PR_COMMENT_MARKER}\nSecond run`,
      apiBase,
    });
    assert.equal(second.action, 'updated');
    assert.equal(second.id, first.id);
    assert.equal(comments.length, 1);
    assert.match(comments[0].body, /Second run/);
  } finally {
    await new Promise((r) => mockGh.close(r));
  }
});
