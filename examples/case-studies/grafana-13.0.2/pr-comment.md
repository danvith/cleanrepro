<!-- cleanrepro-pr-report -->
## CleanRepro QA Gate — FAIL (High severity)

**Target:** `grafana-local` · **Roles:** `Admin`, `Editor`, `Viewer` · **Actions:** 29 · **Verified bugs:** **13** (High: 3, Medium: 10, Low: 0) · **Flaky/unreproduced filtered:** 2

| # | Severity | Kind | Screen | Role(s) | Detail | Repro |
|---|---|---|---|---|---|---|
| 1 | **high** | `js-error` | `/alerting/new/alerting` | admin (Admin), editor (Editor) | Console error: Failed to parse thresholds c: failed to create DAG from queries     at l (h | `repro/01-js-error-alerting-new-alerting.spec.ts` |
| 2 | **high** | `js-error` | `/a/grafana-exploretraces-app/` | editor (Editor) | Console error: PanelQueryRunner Error {message: Datasource  was not found} | `repro/02-js-error-a-grafana-exploretraces-app.spec.ts` |
| 3 | **high** | `js-error` | `/a/grafana-exploretraces-app/` | editor (Editor) | JS exception: Object | `repro/03-js-error-a-grafana-exploretraces-app.spec.ts` |
| 4 | **medium** | `http-4xx` | `/bookmarks` | admin (Admin), viewer (Viewer), editor (Editor) | 404 GET /bookmarks | `repro/04-http-4xx-bookmarks.spec.ts` |
| 5 | **medium** | `error-toast` | `/dashboards` | admin (Admin), viewer (Viewer), editor (Editor) | Error toast: "No results found for your query Clear search and filters" | `repro/05-error-toast-dashboards.spec.ts` |
| 6 | **medium** | `http-4xx` | `/dashboard/recently-deleted` | editor (Editor), viewer (Viewer), admin (Admin) | 404 GET /dashboard/recently-deleted | `repro/06-http-4xx-dashboard-recently-deleted.spec.ts` |
| 7 | **medium** | `http-4xx` | `/dashboard/public` | viewer (Viewer), editor (Editor), admin (Admin) | 404 GET /dashboard/public | `repro/07-http-4xx-dashboard-public.spec.ts` |
| 8 | **medium** | `error-toast` | `/explore` | admin (Admin), editor (Editor) | Error toast: "Unknown error" | `repro/08-error-toast-explore.spec.ts` |
| 9 | **medium** | `http-4xx` | `/alerting/admin` | admin (Admin) | 404 GET /api/v1/ngalert/admin_config | `repro/09-http-4xx-alerting-admin.spec.ts` |
| 10 | **medium** | `http-4xx` | `/a/grafana-exploretraces-app/` | editor (Editor) | 400 POST /api/ds/query?ds_type=datasource&requestId=SQR100 | `repro/10-http-4xx-a-grafana-exploretraces-app.spec.ts` |
| 11 | **medium** | `http-4xx` | `/admin/general` | admin (Admin) | 404 GET /admin/general | `repro/11-http-4xx-admin-general.spec.ts` |
| 12 | **medium** | `http-4xx` | `/admin/plugins` | admin (Admin) | 404 GET /admin/plugins | `repro/12-http-4xx-admin-plugins.spec.ts` |
| 13 | **medium** | `http-4xx` | `/admin/access` | admin (Admin) | 404 GET /admin/access | `repro/13-http-4xx-admin-access.spec.ts` |

<details>
<summary>Reproduction steps</summary>

### 1. [grafana-local] /alerting/new/alerting: open screen -> Uncaught browser exception

**Symptom:** Uncaught browser exception — Console error: Failed to parse thresholds c: failed to create DAG from queries
    at l (http://127.0.0.1:13000/public/build/7457.4455c81525be8fb26b46.js:195:142506)
    at http://127.0.0.1:13000/public/build/7457.4.

**Steps to reproduce** (as `admin (Admin)`):
1. Open /alerting/new/alerting

**Expected:** Action succeeds cleanly or is hidden/disabled for unauthorized roles.
**Actual:** Console error: Failed to parse thresholds c: failed to create DAG from queries
    at l (http://127.0.0.1:13000/public/build/7457.4455c81525be8fb26b46.js:195:142506)
    at http://127.0.0.1:13000/public/build/7457.4

**Impact:** Screens: /alerting/new/alerting. Roles: admin (Admin), editor (Editor). Occurrences: 4.

**Clean-state check:** Reproduced on a fresh clean session.
Screenshot: `shots/16.png`. Signature: `js-error|Console error: Failed to parse thresholds c: failed to create DAG from queries
    at l (http://N.N.N.N:N/public/build/N.NcNbeNfbNbN.js:N:N)
    at http://N.N.N.N:N/public/build/N.N`.

### 2. [grafana-local] /a/grafana-exploretraces-app/: open screen -> Uncaught browser exception

**Symptom:** Uncaught browser exception — Console error: PanelQueryRunner Error {message: Datasource  was not found}.

**Steps to reproduce** (as `editor (Editor)`):
1. Open /a/grafana-exploretraces-app/

**Expected:** Action succeeds cleanly or is hidden/disabled for unauthorized roles.
**Actual:** Console error: PanelQueryRunner Error {message: Datasource  was not found}

**Impact:** Screens: /a/grafana-exploretraces-app/. Roles: editor (Editor). Occurrences: 3.

**Clean-state check:** Reproduced on a fresh clean session.
Screenshot: `shots/21.png`. Signature: `js-error|Console error: PanelQueryRunner Error {message: Datasource  was not found}`.

### 3. [grafana-local] /a/grafana-exploretraces-app/: open screen -> Uncaught browser exception

**Symptom:** Uncaught browser exception — JS exception: Object.

**Steps to reproduce** (as `editor (Editor)`):
1. Open /a/grafana-exploretraces-app/

**Expected:** Action succeeds cleanly or is hidden/disabled for unauthorized roles.
**Actual:** JS exception: Object

**Impact:** Screens: /a/grafana-exploretraces-app/. Roles: editor (Editor). Occurrences: 1.

**Clean-state check:** Reproduced on a fresh clean session.
Screenshot: `shots/22.png`. Signature: `js-error|JS exception: Object`.

### 4. [grafana-local] /bookmarks: open screen -> Request rejected by server (4xx) (404 GET /bookmarks)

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

**Impact:** Screens: /bookmarks. Roles: admin (Admin), viewer (Viewer), editor (Editor). Occurrences: 3.

**Clean-state check:** Reproduced on a fresh clean session.
Screenshot: `shots/1.png`. Signature: `http-4xx|GET /bookmarks|404`.

### 5. [grafana-local] /dashboards: open screen -> Error toast displayed

**Symptom:** Error toast displayed — Error toast: "No results found for your query
Clear search and filters".

**Steps to reproduce** (as `admin (Admin)`):
1. Open /dashboards?starred

**Expected:** Action succeeds cleanly or is hidden/disabled for unauthorized roles.
**Actual:** Error toast: "No results found for your query
Clear search and filters"

**Impact:** Screens: /dashboards. Roles: admin (Admin), viewer (Viewer), editor (Editor). Occurrences: 3.

**Clean-state check:** Reproduced on a fresh clean session.
Screenshot: `shots/4.png`. Signature: `error-toast|/dashboards||Error toast: "..."`.

### 6. [grafana-local] /dashboard/recently-deleted: open screen -> Request rejected by server (4xx) (404 GET /dashboard/recently-deleted)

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

**Impact:** Screens: /dashboard/recently-deleted. Roles: editor (Editor), viewer (Viewer), admin (Admin). Occurrences: 3.

**Clean-state check:** Reproduced on a fresh clean session.
Screenshot: `shots/9.png`. Signature: `http-4xx|GET /dashboard/recently-deleted|404`.

### 7. [grafana-local] /dashboard/public: open screen -> Request rejected by server (4xx) (404 GET /dashboard/public)

**Symptom:** Request rejected by server (4xx) — 404 GET /dashboard/public.

**Steps to reproduce** (as `viewer (Viewer)`):
1. Open /dashboard/public

**Expected:** Action succeeds cleanly or is hidden/disabled for unauthorized roles.
**Actual:** 404 GET /dashboard/public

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

**Impact:** Screens: /dashboard/public. Roles: viewer (Viewer), editor (Editor), admin (Admin). Occurrences: 3.

**Clean-state check:** Reproduced on a fresh clean session.
Screenshot: `shots/27.png`. Signature: `http-4xx|GET /dashboard/public|404`.

### 8. [grafana-local] /explore: open screen -> Error toast displayed

**Symptom:** Error toast displayed — Error toast: "Unknown error".

**Steps to reproduce** (as `admin (Admin)`):
1. Open /explore

**Expected:** Action succeeds cleanly or is hidden/disabled for unauthorized roles.
**Actual:** Error toast: "Unknown error"

**Impact:** Screens: /explore. Roles: admin (Admin), editor (Editor). Occurrences: 2.

**Clean-state check:** Reproduced on a fresh clean session.
Screenshot: `shots/6.png`. Signature: `error-toast|/explore||Error toast: "Unknown error"`.

### 9. [grafana-local] /alerting/admin: open screen -> Request rejected by server (4xx) (404 GET /api/v1/ngalert/admin_config)

**Symptom:** Request rejected by server (4xx) — 404 GET /api/v1/ngalert/admin_config.

**Steps to reproduce** (as `admin (Admin)`):
1. Open /alerting/admin

**Expected:** Action succeeds cleanly or is hidden/disabled for unauthorized roles.
**Actual:** 404 GET /api/v1/ngalert/admin_config

Server response:
```
{"message":"no admin configuration available"}
```

**Impact:** Screens: /alerting/admin. Roles: admin (Admin). Occurrences: 1.

**Clean-state check:** Reproduced on a fresh clean session.
Screenshot: `shots/15.png`. Signature: `http-4xx|GET /api/v1/ngalert/admin_config|404`.

### 10. [grafana-local] /a/grafana-exploretraces-app/: open screen -> Request rejected by server (4xx) (400 POST /api/ds/query)

**Symptom:** Request rejected by server (4xx) — 400 POST /api/ds/query?ds_type=datasource&requestId=SQR100.

**Steps to reproduce** (as `editor (Editor)`):
1. Open /a/grafana-exploretraces-app/

**Expected:** Action succeeds cleanly or is hidden/disabled for unauthorized roles.
**Actual:** 400 POST /api/ds/query?ds_type=datasource&requestId=SQR100

Server response:
```
{"results":{"issueDetectorQuery":{"error":"unknown query type","errorSource":"plugin","status":500}}}

```

**Impact:** Screens: /a/grafana-exploretraces-app/. Roles: editor (Editor). Occurrences: 1.

**Clean-state check:** Reproduced on a fresh clean session.
Screenshot: `shots/20.png`. Signature: `http-4xx|POST /api/ds/query|400`.

### 11. [grafana-local] /admin/general: open screen -> Request rejected by server (4xx) (404 GET /admin/general)

**Symptom:** Request rejected by server (4xx) — 404 GET /admin/general.

**Steps to reproduce** (as `admin (Admin)`):
1. Open /admin/general

**Expected:** Action succeeds cleanly or is hidden/disabled for unauthorized roles.
**Actual:** 404 GET /admin/general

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

**Impact:** Screens: /admin/general. Roles: admin (Admin). Occurrences: 1.

**Clean-state check:** Reproduced on a fresh clean session.
Screenshot: `shots/24.png`. Signature: `http-4xx|GET /admin/general|404`.

### 12. [grafana-local] /admin/plugins: open screen -> Request rejected by server (4xx) (404 GET /admin/plugins)

**Symptom:** Request rejected by server (4xx) — 404 GET /admin/plugins.

**Steps to reproduce** (as `admin (Admin)`):
1. Open /admin/plugins

**Expected:** Action succeeds cleanly or is hidden/disabled for unauthorized roles.
**Actual:** 404 GET /admin/plugins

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

**Impact:** Screens: /admin/plugins. Roles: admin (Admin). Occurrences: 1.

**Clean-state check:** Reproduced on a fresh clean session.
Screenshot: `shots/26.png`. Signature: `http-4xx|GET /admin/plugins|404`.

### 13. [grafana-local] /admin/access: open screen -> Request rejected by server (4xx) (404 GET /admin/access)

**Symptom:** Request rejected by server (4xx) — 404 GET /admin/access.

**Steps to reproduce** (as `admin (Admin)`):
1. Open /admin/access

**Expected:** Action succeeds cleanly or is hidden/disabled for unauthorized roles.
**Actual:** 404 GET /admin/access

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

**Impact:** Screens: /admin/access. Roles: admin (Admin). Occurrences: 1.

**Clean-state check:** Reproduced on a fresh clean session.
Screenshot: `shots/28.png`. Signature: `http-4xx|GET /admin/access|404`.

</details>

> Filtered 2 finding(s) that did not reproduce on a clean session.