# CleanRepro Report: directus-local (2026-12-02T19-04-06)

Roles: admin (Administrator), editor (Editor). Budget: 4m. Actions executed: 121. Raw findings: 3.

**Verified bugs: 1** (reproduced on a clean session) — High: 0, Medium: 1, Low: 0. Filtered out (not reproduced / unverified): 0.

## 1. [directus-local] /admin/files: open screen -> Visible action returns 403 Forbidden (RBAC mismatch) (403 GET /folders)

Severity: **medium** · Repro test: `repro/01-forbidden-admin-files.spec.ts`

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

