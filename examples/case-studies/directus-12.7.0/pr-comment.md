<!-- cleanrepro-pr-report -->
## CleanRepro QA Gate — FAIL

**Target:** `directus-local` · **Roles:** `Administrator`, `Editor` · **Actions:** 121 · **Verified bugs:** **1** (High: 0, Medium: 1, Low: 0) · **Flaky/unreproduced filtered:** 0

| # | Severity | Kind | Screen | Role(s) | Detail | Repro |
|---|---|---|---|---|---|---|
| 1 | **medium** | `forbidden` | `/admin/files` | editor (Editor) | 403 GET /folders?sort=name&filter%5Btype%5D%5B_eq%5D=files&limit=-1 | `repro/01-forbidden-admin-files.spec.ts` |

<details>
<summary>Reproduction steps</summary>

### 1. [directus-local] /admin/files: open screen -> Visible action returns 403 Forbidden (RBAC mismatch) (403 GET /folders)

**Symptom:** Visible action returns 403 Forbidden (RBAC mismatch) — 403 GET /folders?sort=name&filter%5Btype%5D%5B_eq%5D=files&limit=-1.

**Steps to reproduce** (as `editor (Editor)`):
1. Open /admin/files

**Expected:** Action succeeds cleanly or is hidden/disabled for unauthorized roles.
**Actual:** 403 GET /folders?sort=name&filter%5Btype%5D%5B_eq%5D=files&limit=-1

Server response:
```
{"errors":[{"message":"You don't have permission to access collection \"directus_folders\" or it does not exist. Queried in root.","extensions":{"reason":"You don't have permission to access collection \"directus_folders\" or it does not exist. Queried in root.","code":"FORBIDDEN"}}]}
```

**Impact:** Screens: /admin/files. Roles: editor (Editor). Occurrences: 3.

**Clean-state check:** Reproduced on a fresh clean session.
Screenshot: `shots/1.png`. Signature: `forbidden|GET /folders|403`.

</details>