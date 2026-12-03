# Case Study: Grafana OSS v13.0.2 (3-Role React SPA Sweep)

Observed on **2026-12-03** against a stock local Docker container of `grafana/grafana-oss:latest` (**v13.0.2**, commit `3fcdbc5a`).

## Setup
- Roles tested: `Admin` (`admin`), `Editor` (`editor`), and `Viewer` (`viewer`)
- Seeded one folder (`Engineering`) and one dashboard (`Production SLO Overview` at `/d/slo-overview/production-slo-overview`), with no external datasources configured (clean stock OSS install)
- Starter config: [examples/oss-targets/grafana.config.mjs](../../oss-targets/grafana.config.mjs) (filtering expected Kubernetes-style GET-before-create `userstorage.grafana.app` 404 lookups and optional uninstalled plugin probes `grafana-irm-app` / `grafana-oncall-app`)
- Command: `npx cleanrepro --config examples/oss-targets/grafana.config.mjs --minutes 3 --parallel 3 --per-page 20`

## Observed Result
- **Actions executed:** 29 across 3 roles (30 raw findings across hundreds of queued sidebar links)
- **LLM API calls:** 0
- **Transient flakes filtered automatically:** 2 (`Horizontal overflow at width 1440` on `/dashboard/recently-deleted` and folder view did not reproduce on clean-session replay)
- **Verified findings (reproduced on clean session):** 13 total (3 High, 10 Medium)

### Triage Breakdown

#### Confirmed Real Issues (3 distinct root-cause classes)

1. **Six first-party sidebar navigation routes return HTTP `404 Not Found` on direct navigation or page reload** (while serving the SPA shell HTML):
   - `GET /bookmarks` -> `404` (Admin, Editor, Viewer)
   - `GET /dashboard/recently-deleted` -> `404` (Admin, Editor, Viewer)
   - `GET /dashboard/public` -> `404` (Admin, Editor, Viewer)
   - `GET /admin/general` -> `404` (Admin)
   - `GET /admin/plugins` -> `404` (Admin)
   - `GET /admin/access` -> `404` (Admin)
   - Verified directly with `curl` against authenticated Grafana v13.0.2 (`/dashboards` returns `200`, while all six sidebar routes above return `404`). Behind reverse proxies or SLO probes that intercept `404` HTML responses, deep-linking or refreshing these first-party screens emits genuine HTTP 404 errors.

2. **Built-in Traces Drilldown (`/a/grafana-exploretraces-app/`) fires failing queries and throws uncaught runtime errors on a clean OSS install without a Tempo datasource:**
   - `400 POST /api/ds/query?ds_type=datasource&requestId=SQR100` returning `{"results":{"issueDetectorQuery":{"error":"unknown query type","errorSource":"plugin","status":500}}}`
   - `Console error: PanelQueryRunner Error {message: Datasource  was not found}` (empty datasource name)
   - Uncaught `JS exception: Object` (`pageerror`)

3. **Opening New Alert Rule (`/alerting/new/alerting`) logs a reproducible DAG parsing console error (Admin and Editor):**
   - `Console error: Failed to parse thresholds c: failed to create DAG from queries` (4 occurrences across both roles)

*(Plus `/explore` displayed an `"Unknown error"` alert banner on Admin and Editor.)*

#### Expected Empty-State Items (Documented for Transparency)
- `/dashboards?starred`: Grafana renders its empty-search notice (`"No results found for your query"`) inside `[role=alert]`.
- `/alerting/admin`: `404 GET /api/v1/ngalert/admin_config` (`{"message":"no admin configuration available"}`) when no Alertmanager admin config has been saved yet.
- Both patterns are now pre-filtered in [examples/oss-targets/grafana.config.mjs](../../oss-targets/grafana.config.mjs) via `ignoreToastPattern` and `ignoreResponse`.

## Generated Artifacts
- Deduplicated PR comment: [pr-comment.md](./pr-comment.md)
- Full report: [report.md](./report.md)
- Representative auto-generated Playwright repro tests:
  - [01-js-error-alerting-new-alerting.spec.ts](./01-js-error-alerting-new-alerting.spec.ts)
  - [02-js-error-a-grafana-exploretraces-app.spec.ts](./02-js-error-a-grafana-exploretraces-app.spec.ts)
  - [04-http-4xx-bookmarks.spec.ts](./04-http-4xx-bookmarks.spec.ts)
  - [06-http-4xx-dashboard-recently-deleted.spec.ts](./06-http-4xx-dashboard-recently-deleted.spec.ts)
  - [10-http-4xx-a-grafana-exploretraces-app.spec.ts](./10-http-4xx-a-grafana-exploretraces-app.spec.ts)
  - [11-http-4xx-admin-general.spec.ts](./11-http-4xx-admin-general.spec.ts)
