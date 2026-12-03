# CleanRepro

[![CI](https://github.com/danvith/cleanrepro/actions/workflows/ci.yml/badge.svg)](https://github.com/danvith/cleanrepro/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

**Zero-LLM, zero-flake exploratory QA & RBAC gate for web apps.**

Website & Pricing: [danvith.github.io/cleanrepro](https://danvith.github.io/cleanrepro/)

CleanRepro crawls every screen of your staging or PR preview environment under **every user role**, clicks every visible button, tab, and form (empty and filled), **re-verifies every unique bug on a fresh clean session**, and exports a ready-to-run Playwright `repro.spec.ts` test for every confirmed failure.

No prompt engineering. No LLM token bill. No flaky alert fatigue.

## What CleanRepro Catches Automatically

- **Server crashes (`server-5xx`):** Any HTTP 5xx from your origin.
- **RBAC leaks (`forbidden`):** A button or action is visible to a role, yet clicking it returns `403 Forbidden`.
- **Broken submissions (`http-4xx`):** Filled forms rejected by your backend (while cleanly ignoring expected validation toasts on empty submissions).
- **Runtime errors (`js-error`):** Uncaught `pageerror` exceptions and console errors.
- **UI corruption (`blank-screen`, `junk-text`, `error-toast`):** Blank screens, leaked `undefined` / `NaN` / `[object Object]` / `Invalid Date`, and unexpected error alerts.
- **Layout defects (`popup-layout`, `page-layout`):** Open dialogs/menus overflowing the viewport or occluded by overlapping layers; horizontal page overflow.
- **Hung states (`stuck-loading`):** Loading spinners or `[aria-busy="true"]` states that never resolve.
- **Role spec drift (`spec`):** Optional programmatic assertions over navigation items visible to each role.

## Why Zero-Flake?

Every unique root-cause signature found during exploration is **replayed from scratch in a brand-new browser context** (and optionally after running your `resetCommand` to reset the ephemeral stand).

- Reproduced on clean state -> included in `report.md`, `pr-comment.md`, and exported as `repro/<id>.spec.ts`.
- Did not reproduce -> separated into **Filtered Out** so it never breaks CI or spams developers.

## Try the 30-Second Local Demo

Run CleanRepro against a built-in multi-role SaaS demo app with 7 planted defects (6 deterministic bugs + 1 one-shot flaky 500 that CleanRepro automatically filters out):

```bash
git clone https://github.com/danvith/cleanrepro
cd cleanrepro
npm install && npx playwright install chromium
node examples/demo-run.mjs
```

See real generated output:
- Real-world OSS case study #1 (**Directus v12.7.0**, Vue 3, 2 roles, 121 actions, 0 false positives, 1 reproduced 403 RBAC modal + screenshot): [examples/case-studies/directus-12.7.0/](examples/case-studies/directus-12.7.0/README.md)
- Real-world OSS case study #2 (**NocoDB v2026.11.0 CE**, Nuxt, 2 roles, 20 actions, 0 false positives, 2 reproduced `ERR_WORKSPACE_NOT_FOUND` 404 API bugs): [examples/case-studies/nocodb-2026.11.0/](examples/case-studies/nocodb-2026.11.0/README.md)
- Real-world OSS case study #3 (**Grafana OSS v13.0.2**, React, 3 roles, 149 actions, 0 false positives after `ignoreResponse`/`ignoreToastPattern` tuning, 2 flakes filtered automatically, 4 verified bugs — uncaught JS exceptions + 404 SPA sidebar routes): [examples/case-studies/grafana-13.0.2/](examples/case-studies/grafana-13.0.2/README.md)
- Sample PR comment: [examples/sample-output/pr-comment.md](examples/sample-output/pr-comment.md)
- Sample generated Playwright repro test: [examples/sample-output/04-forbidden-projects.spec.ts](examples/sample-output/04-forbidden-projects.spec.ts)
- Starter configs for open-source B2B apps (Directus, NocoDB, Grafana, Plane, Cal.com, Langfuse): `examples/oss-targets/`

## Quickstart

```bash
npm install -D cleanrepro playwright
npx playwright install chromium
cp node_modules/cleanrepro/cleanrepro.config.example.mjs cleanrepro.config.mjs
npx cleanrepro --config cleanrepro.config.mjs --minutes 10
```

### Two-Phase Verification (with Ephemeral Stand Reset)

```bash
# Phase 1: crawl without verifying
npx cleanrepro --config cleanrepro.config.mjs --no-verify --out .cleanrepro/run

# Reset your ephemeral container / database here
./scripts/reset-qa-stand.sh

# Phase 2: replay unique findings against the clean stand
npx cleanrepro --config cleanrepro.config.mjs --verify .cleanrepro/run --fail-on any
```

## GitHub Actions Usage

```yaml
name: CleanRepro QA Gate
on:
  pull_request:

jobs:
  cleanrepro:
    runs-on: ubuntu-latest
    permissions:
      pull-requests: write
    steps:
      - uses: actions/checkout@v4
      - name: Start preview server
        run: docker compose -f compose.preview.yml up -d
      - uses: danvith/cleanrepro@v0.1.1
        with:
          config: cleanrepro.config.mjs
          minutes: '10'
          fail-on: 'any'
          post-pr-comment: 'true'
```

## Output Artifacts

Each run writes to `runs/<target>-<timestamp>/` (or `--out`):

- `report.md` — Human-readable report grouped by root cause and severity.
- `pr-comment.md` — Deduplicated GitHub Pull Request summary table.
- `repro/*.spec.ts` — Standalone runnable Playwright tests (fail while the bug exists, pass once fixed).
- `shots/*.png` — Screenshots captured at the moment of each failure.
- `tasks.json`, `findings.json`, `observations.json` — Structured machine-readable output.

## License

MIT
