#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { loadConfig } from '../src/config.mjs';
import { runCleanRepro } from '../src/crawler.mjs';
import { upsertPrComment } from '../src/github-pr.mjs';
import { checkLicense } from '../src/license.mjs';

const __dir = dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(readFileSync(join(__dir, '..', 'package.json'), 'utf8'));

function printHelp() {
  console.log(`cleanrepro v${pkg.version} — Zero-LLM, zero-flake exploratory QA & RBAC gate

Usage:
  cleanrepro --config <path> [options]

Options:
  -c, --config <path>      Path to cleanrepro.config.mjs / .js / .json (default: cleanrepro.config.mjs)
  -m, --minutes <N>        Crawl time budget in minutes (default: 15)
  -p, --parallel <N>       Parallel role workers (default: 3)
      --per-page <N>       Max actions per screen template (default: 30)
      --users <a,b>        Comma-separated subset of role logins to run
  -o, --out <dir>          Output directory (default: runs/<name>-<timestamp>)
      --no-verify          Skip clean-session verification (for external DB/stand reset)
      --verify <runDir>    Re-verify findings from a previous --no-verify run directory
      --fail-on <level>    Exit with code 1 on verified bugs: any | high | none (default: any)
      --post-pr-comment    Upsert PR summary comment via GitHub REST API
      --repo <owner/name>  GitHub repo (fallback: GITHUB_REPOSITORY)
      --pr <number>        GitHub PR number (fallback: GITHUB_PR_NUMBER)
  -h, --help               Show this help
  -v, --version            Show version
`);
}

function parseArgs(argv) {
  const args = {
    config: 'cleanrepro.config.mjs',
    minutes: 15,
    parallel: 3,
    perPage: 30,
    users: null,
    out: null,
    noVerify: false,
    verifyDir: null,
    failOn: 'any',
    postPrComment: false,
    repo: process.env.GITHUB_REPOSITORY || null,
    pr: process.env.GITHUB_PR_NUMBER || null,
    help: false,
    version: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => {
      if (i + 1 >= argv.length) throw new Error(`Missing value for ${a}`);
      return argv[++i];
    };
    if (a === '-h' || a === '--help') args.help = true;
    else if (a === '-v' || a === '--version') args.version = true;
    else if (a === '-c' || a === '--config') args.config = next();
    else if (a === '-m' || a === '--minutes') args.minutes = Number(next());
    else if (a === '-p' || a === '--parallel') args.parallel = Number(next());
    else if (a === '--per-page') args.perPage = Number(next());
    else if (a === '--users') args.users = next().split(',').map((s) => s.trim()).filter(Boolean);
    else if (a === '-o' || a === '--out') args.out = next();
    else if (a === '--no-verify') args.noVerify = true;
    else if (a === '--verify') args.verifyDir = next();
    else if (a === '--fail-on') args.failOn = next();
    else if (a === '--post-pr-comment') args.postPrComment = true;
    else if (a === '--repo') args.repo = next();
    else if (a === '--pr') args.pr = next();
    else if (a === 'run') continue;
    else throw new Error(`Unknown argument: ${a}`);
  }

  if (!['any', 'high', 'none'].includes(args.failOn)) {
    throw new Error(`Invalid --fail-on value "${args.failOn}". Expected: any | high | none.`);
  }
  for (const [flag, val] of [
    ['--minutes', args.minutes],
    ['--parallel', args.parallel],
    ['--per-page', args.perPage],
  ]) {
    if (!Number.isFinite(val) || val <= 0) {
      throw new Error(`Invalid ${flag} value "${val}". Expected a positive number.`);
    }
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    process.exit(0);
  }
  if (args.version) {
    console.log(pkg.version);
    process.exit(0);
  }

  const lic = await checkLicense();
  if (process.env.CLEANREPRO_LICENSE_KEY && !lic.valid) {
    console.error('Warning: CLEANREPRO_LICENSE_KEY failed validation; continuing in OSS mode.');
  }

  const config = await loadConfig(args.config);
  const result = await runCleanRepro(config, {
    minutes: args.minutes,
    parallel: args.parallel,
    perPage: args.perPage,
    users: args.users,
    outDir: args.out,
    noVerify: args.noVerify,
    verifyDir: args.verifyDir,
  });

  console.log(
    `\nCleanRepro finished: ${result.meta.actions} actions, ${result.meta.findings} raw findings, ${result.verified.length} verified bug(s), ${result.reproFiles.length} repro test(s) -> ${result.outDir}/report.md`
  );

  if (args.postPrComment) {
    const token = process.env.GITHUB_TOKEN;
    const res = await upsertPrComment({
      token,
      repo: args.repo,
      prNumber: args.pr,
      body: result.prCommentMd,
    });
    console.log(`PR comment ${res.action}: ${res.url || res.id}`);
  }

  const highCount = result.verified.filter((t) => t.severity === 'high').length;
  if (args.failOn === 'any' && result.verified.length > 0) process.exit(1);
  if (args.failOn === 'high' && highCount > 0) process.exit(1);
}

main().catch((err) => {
  console.error(`CleanRepro error: ${err.message}`);
  process.exit(2);
});
