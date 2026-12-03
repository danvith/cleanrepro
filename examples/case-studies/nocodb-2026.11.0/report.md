# CleanRepro Report: nocodb-local (2026-12-03T09-32-40)

Roles: admin (Super Admin), viewer (Viewer). Budget: 2m. Actions executed: 20. Raw findings: 8.

**Verified bugs: 2** (reproduced on a clean session) — High: 0, Medium: 2, Low: 0. Filtered out (not reproduced / unverified): 0.

## 1. [nocodb-local] /nc/phpdnuyzjgfz9t4/mz5ssukx9dkayf4: open screen -> Request rejected by server (4xx) (404 GET /api/v1/auth/user/me)

Severity: **medium** · Repro test: `repro/01-http-4xx-nc-phpdnuyzjgfz9t4-mz5ssukx9dkayf4.spec.ts`

**Symptom:** Request rejected by server (4xx) — 404 GET /api/v1/auth/user/me?workspace_id=nc.

**Steps to reproduce** (as `viewer (Viewer)`):
1. Open /nc/phpdnuyzjgfz9t4/mz5ssukx9dkayf4

**Expected:** Action succeeds cleanly or is hidden/disabled for unauthorized roles.
**Actual:** 404 GET /api/v1/auth/user/me?workspace_id=nc

Server response:
```
{"error":"ERR_WORKSPACE_NOT_FOUND","message":"Workspace 'nc' not found"}
```

**Impact:** Screens: /nc/phpdnuyzjgfz9t4/mz5ssukx9dkayf4. Roles: viewer (Viewer), admin (Super Admin). Occurrences: 5.

**Clean-state check:** Reproduced on a fresh clean session.
Screenshot: `shots/1.png`. Signature: `http-4xx|GET /api/v1/auth/user/me|404`.

## 2. [nocodb-local] /nc/phpdnuyzjgfz9t4/mz5ssukx9dkayf4: open screen -> Request rejected by server (4xx) (404 GET /api/v2/meta/workspaces/nc/integrations)

Severity: **medium** · Repro test: `repro/02-http-4xx-nc-phpdnuyzjgfz9t4-mz5ssukx9dkayf4.spec.ts`

**Symptom:** Request rejected by server (4xx) — 404 GET /api/v2/meta/workspaces/nc/integrations.

**Steps to reproduce** (as `admin (Super Admin)`):
1. Open /nc/phpdnuyzjgfz9t4/mz5ssukx9dkayf4

**Expected:** Action succeeds cleanly or is hidden/disabled for unauthorized roles.
**Actual:** 404 GET /api/v2/meta/workspaces/nc/integrations

Server response:
```
{"error":"ERR_WORKSPACE_NOT_FOUND","message":"Workspace 'nc' not found"}
```

**Impact:** Screens: /nc/phpdnuyzjgfz9t4/mz5ssukx9dkayf4. Roles: admin (Super Admin). Occurrences: 3.

**Clean-state check:** Reproduced on a fresh clean session.
Screenshot: `shots/3.png`. Signature: `http-4xx|GET /api/v2/meta/workspaces/nc/integrations|404`.

