# CleanRepro Report: grafana-local (2026-12-03T18-46-20)

Roles: admin (Admin), editor (Editor), viewer (Viewer). Budget: 4m. Actions executed: 149. Raw findings: 17.

**Verified bugs: 4** (reproduced on a clean session) — High: 2, Medium: 2, Low: 0. Filtered out (not reproduced / unverified): 2.

## 1. [grafana-local] /alerting/new/alerting: open screen -> Uncaught browser exception

Severity: **high** · Repro test: `repro/01-js-error-alerting-new-alerting.spec.ts`

**Symptom:** Uncaught browser exception — Console error: Failed to parse thresholds c: failed to create DAG from queries
    at l (http://127.0.0.1:13000/public/build/7457.4455c81525be8fb26b46.js:195:142506)
    at http://127.0.0.1:13000/public/build/7457.4.

**Steps to reproduce** (as `editor (Editor)`):
1. Open /alerting/new/alerting

**Expected:** Action succeeds cleanly or is hidden/disabled for unauthorized roles.
**Actual:** Console error: Failed to parse thresholds c: failed to create DAG from queries
    at l (http://127.0.0.1:13000/public/build/7457.4455c81525be8fb26b46.js:195:142506)
    at http://127.0.0.1:13000/public/build/7457.4

**Impact:** Screens: /alerting/new/alerting. Roles: editor (Editor). Occurrences: 8.

**Clean-state check:** Reproduced on a fresh clean session.
Screenshot: `shots/6.png`. Signature: `js-error|Console error: Failed to parse thresholds c: failed to create DAG from queries
    at l (http://N.N.N.N:N/public/build/N.NcNbeNfbNbN.js:N:N)
    at http://N.N.N.N:N/public/build/N.N`.

## 2. [grafana-local] /a/grafana-lokiexplore-app/explore: open screen -> Uncaught browser exception

Severity: **high** · Repro test: `repro/02-js-error-a-grafana-lokiexplore-app-explore.spec.ts`

**Symptom:** Uncaught browser exception — JS exception: Invalid datasource!.

**Steps to reproduce** (as `editor (Editor)`):
1. Open /a/grafana-lokiexplore-app/explore

**Expected:** Action succeeds cleanly or is hidden/disabled for unauthorized roles.
**Actual:** JS exception: Invalid datasource!

**Impact:** Screens: /a/grafana-lokiexplore-app/explore. Roles: editor (Editor). Occurrences: 1.

**Clean-state check:** Reproduced on a fresh clean session.
Screenshot: `shots/15.png`. Signature: `js-error|JS exception: Invalid datasource!`.

## 3. [grafana-local] /bookmarks: open screen -> Request rejected by server (4xx) (404 GET /bookmarks)

Severity: **medium** · Repro test: `repro/03-http-4xx-bookmarks.spec.ts`

**Symptom:** Request rejected by server (4xx) — 404 GET /bookmarks.

**Steps to reproduce** (as `admin (Admin)`):
1. Open /bookmarks

**Expected:** Action succeeds cleanly or is hidden/disabled for unauthorized roles.
**Actual:** 404 GET /bookmarks

Server response:
```
<!DOCTYPE html>
<html lang="en-US">
  <head>
    
    <meta charset="utf-8" />
    <meta http-equiv="X-UA-Compatible" content="IE=edge,chrome=1" />
    <meta name="viewport" content="width=device-width" />
    <meta name="theme-color" content="#000" />

    <title>Grafana</title>

    <base href="/" />

    <link rel="icon" type="image/png" href="public/build/img/fav32.png" />
    <link rel="apple
```

**Impact:** Screens: /bookmarks. Roles: admin (Admin), editor (Editor), viewer (Viewer). Occurrences: 3.

**Clean-state check:** Reproduced on a fresh clean session.
Screenshot: `shots/1.png`. Signature: `http-4xx|GET /bookmarks|404`.

## 4. [grafana-local] /dashboard/recently-deleted: open screen -> Request rejected by server (4xx) (404 GET /dashboard/recently-deleted)

Severity: **medium** · Repro test: `repro/04-http-4xx-dashboard-recently-deleted.spec.ts`

**Symptom:** Request rejected by server (4xx) — 404 GET /dashboard/recently-deleted.

**Steps to reproduce** (as `editor (Editor)`):
1. Open /dashboard/recently-deleted

**Expected:** Action succeeds cleanly or is hidden/disabled for unauthorized roles.
**Actual:** 404 GET /dashboard/recently-deleted; UI toast: "You haven't deleted any dashboards recently.
When you delete a dashboard, it will be kept in the history for up to 12 months before being permanently deleted. Users with delete permissions can restore the dashboards they deleted, and admins can restore dashboards deleted by any user."

Server response:
```
<!DOCTYPE html>
<html lang="en-US">
  <head>
    
    <meta charset="utf-8" />
    <meta http-equiv="X-UA-Compatible" content="IE=edge,chrome=1" />
    <meta name="viewport" content="width=device-width" />
    <meta name="theme-color" content="#000" />

    <title>Grafana</title>

    <base href="/" />

    <link rel="icon" type="image/png" href="public/build/img/fav32.png" />
    <link rel="apple
```

**Impact:** Screens: /dashboard/recently-deleted. Roles: editor (Editor). Occurrences: 3.

**Clean-state check:** Reproduced on a fresh clean session.
Screenshot: `shots/3.png`. Signature: `http-4xx|GET /dashboard/recently-deleted|404`.

## Filtered Out (Not Reproduced on Clean State)

- **[grafana-local] /a/grafana-lokiexplore-app/explore: open screen -> Uncaught browser exception** — 1x, roles: editor (Editor) (status: false)
- **[grafana-local] /a/grafana-pyroscope-app/explore: Click "×" -> Error toast displayed** — 1x, roles: editor (Editor) (status: false)