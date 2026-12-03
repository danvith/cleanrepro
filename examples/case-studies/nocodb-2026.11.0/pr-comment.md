<!-- cleanrepro-pr-report -->
## CleanRepro QA Gate — FAIL

**Target:** `nocodb-local` · **Roles:** `Super Admin`, `Viewer` · **Actions:** 20 · **Verified bugs:** **2** (High: 0, Medium: 2, Low: 0) · **Flaky/unreproduced filtered:** 0

| # | Severity | Kind | Screen | Role(s) | Detail | Repro |
|---|---|---|---|---|---|---|
| 1 | **medium** | `http-4xx` | `/nc/phpdnuyzjgfz9t4/mz5ssukx9dkayf4` | viewer (Viewer), admin (Super Admin) | 404 GET /api/v1/auth/user/me?workspace_id=nc | `repro/01-http-4xx-nc-phpdnuyzjgfz9t4-mz5ssukx9dkayf4.spec.ts` |
| 2 | **medium** | `http-4xx` | `/nc/phpdnuyzjgfz9t4/mz5ssukx9dkayf4` | admin (Super Admin) | 404 GET /api/v2/meta/workspaces/nc/integrations | `repro/02-http-4xx-nc-phpdnuyzjgfz9t4-mz5ssukx9dkayf4.spec.ts` |

<details>
<summary>Reproduction steps</summary>

### 1. [nocodb-local] /nc/phpdnuyzjgfz9t4/mz5ssukx9dkayf4: open screen -> Request rejected by server (4xx) (404 GET /api/v1/auth/user/me)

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

### 2. [nocodb-local] /nc/phpdnuyzjgfz9t4/mz5ssukx9dkayf4: open screen -> Request rejected by server (4xx) (404 GET /api/v2/meta/workspaces/nc/integrations)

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

</details>