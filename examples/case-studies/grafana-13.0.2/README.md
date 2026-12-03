# Case Study: Grafana OSS v13.0.2 (3-Role React SPA Sweep)

Observed on **2026-12-03** against a stock local Docker container of `grafana/grafana-oss:latest` (**v13.0.2**, commit `3fcdbc5a`).

## Setup
- Roles tested: `Admin` (`admin`), `Editor` (`editor`), and `Viewer` (`viewer`)
- Seeded one folder (`Engineering`) and one dashboard (`Production SLO Overview` at `/d/slo-overview/production-slo-overview`), with no external datasources configured (clean stock OSS install)
- Starter config: [examples/oss-targets/grafana.config.mjs](../../oss-targets/grafana.config.mjs)
  - Dismisses Grafana's one-time *"Grafana Assistant"* splash modal during login so CleanRepro interacts directly with application screens
  - Uses `ignoreResponse` to skip Grafana's expected Kubernetes-style GET-before-create 404 lookups (`userstorage.grafana.app`, uninitialized `ngalert/admin_config`, and optional uninstalled plugin probes)
  - Uses `ignoreToastPattern` to skip Grafana's empty-search and custom date-picker validation notices rendered inside `[role=alert]`
- Command: `npx cleanrepro --config examples/oss-targets/grafana.config.mjs --minutes 4 --parallel 2 --per-page 6`

## Observed Result
- **Actions executed:** 149 interactive actions across all 3 roles (`Admin`, `Editor`, `Viewer`)
- **LLM API calls:** 0
- **False positives in verified report:** 0
- **Transient / state-dependent findings filtered automatically:** 2 (did not reproduce on clean-session replay)
- **Verified bugs (reproduced on clean session):** 4 (collapsed from 17 raw occurrences)

### Confirmed Findings

1. **`HIGH` (`js-error`) `/alerting/new/alerting` — Threshold DAG parser console error (8 occurrences):**
   Opening `New alert rule` (and clicking `Preview alert rule condition`) consistently logs:
   `Console error: Failed to parse thresholds c: failed to create DAG from queries`
2. **`HIGH` (`js-error`) `/a/grafana-lokiexplore-app/explore` — Uncaught `JS exception: Invalid datasource!` (`pageerror`):**
   Opening built-in `Drilldown -> Logs` on a stock OSS install renders the friendly empty-state page (*"We noticed there is no Loki datasource configured"*) while still throwing an uncaught runtime exception in the background.
3. **`MEDIUM` (`http-4xx`) `/bookmarks` — First-party sidebar route returns HTTP `404 Not Found` (all 3 roles):**
   Direct navigation or browser refresh to `/bookmarks` returns HTTP `404` from Grafana's Go server (alongside the SPA HTML shell, so the page still renders in a browser, but breaks strict reverse proxies with `proxy_intercept_errors on` and pollutes 4xx metrics).
4. **`MEDIUM` (`http-4xx`) `/dashboard/recently-deleted` — First-party sidebar route returns HTTP `404 Not Found` (3 occurrences):**
   Same Go-router omission as `/bookmarks` (direct `curl` also confirmed `/dashboards -> 200`, while `/bookmarks`, `/dashboard/recently-deleted`, `/dashboard/public`, `/admin/general`, `/admin/plugins`, and `/admin/access` all return HTTP `404`).

> **Scope note:** As expected on a mature OSS codebase with extensive internal test suites, none of these are catastrophic server crashes — they are real medium/minor defects (uncaught empty-state exceptions and HTTP 404 SPA route status codes) that slip past happy-path E2E tests.

## Clean Screenshots (No Splash Overlay)

![Grafana Logs Drilldown uncaught JS exception on empty state](./loki-drilldown-exception.png)

![Grafana Bookmarks screen served with HTTP 404 Not Found](./bookmarks-404.png)

## Generated Artifacts
- Deduplicated PR comment: [pr-comment.md](./pr-comment.md)
- Full report: [report.md](./report.md)
- Auto-generated Playwright repro tests:
  - [01-js-error-alerting-new-alerting.spec.ts](./01-js-error-alerting-new-alerting.spec.ts)
  - [02-js-error-a-grafana-lokiexplore-app-explore.spec.ts](./02-js-error-a-grafana-lokiexplore-app-explore.spec.ts)
  - [03-http-4xx-bookmarks.spec.ts](./03-http-4xx-bookmarks.spec.ts)
  - [04-http-4xx-dashboard-recently-deleted.spec.ts](./04-http-4xx-dashboard-recently-deleted.spec.ts)
