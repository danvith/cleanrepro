<!-- cleanrepro-pr-report -->
## CleanRepro QA Gate — FAIL (High severity)

**Target:** `acme-saas-demo` · **Roles:** `Admin`, `Viewer` · **Actions:** 10 · **Verified bugs:** **6** (High: 2, Medium: 3, Low: 1) · **Flaky/unreproduced filtered:** 1

| # | Severity | Kind | Screen | Role(s) | Detail | Repro |
|---|---|---|---|---|---|---|
| 1 | **high** | `server-5xx` | `/dashboard` | viewer (Viewer), admin (Admin) | 500 POST /api/invoices | `repro/01-server-5xx-dashboard.spec.ts` |
| 2 | **high** | `js-error` | `/dashboard` | viewer (Viewer), admin (Admin) | JS exception: window.nonExistentFn is not a function | `repro/02-js-error-dashboard.spec.ts` |
| 3 | **medium** | `popup-layout` | `/dashboard` | viewer (Viewer), admin (Admin) | "Wide Settings Dialog" overflows viewport (1320,80-1758,318 in 1440x900) | `repro/03-popup-layout-dashboard.spec.ts` |
| 4 | **medium** | `forbidden` | `/projects` | viewer (Viewer) | 403 POST /api/projects/42/delete | `repro/04-forbidden-projects.spec.ts` |
| 5 | **medium** | `spec` | `navigation` | viewer (Viewer) | Viewer role can see "Billing Admin" in primary navigation | — |
| 6 | **low** | `junk-text` | `/reports` | admin (Admin), viewer (Viewer) | UI rendered "NaN" | `repro/05-junk-text-reports.spec.ts` |

<details>
<summary>Reproduction steps</summary>

### 1. [acme-saas-demo] /dashboard: Click "Save" -> Server error (5xx) (500 POST /api/invoices)

**Symptom:** Server error (5xx) — 500 POST /api/invoices.

**Steps to reproduce** (as `viewer (Viewer)`):
1. Open /dashboard
2. Click "New Invoice"
3. Fill form: Invoice title: QA 10-34-52
4. Click "Save"

**Expected:** Action succeeds cleanly or is hidden/disabled for unauthorized roles.
**Actual:** 500 POST /api/invoices; UI toast: "{"error":"Database write failed"}"

Server response:
```
{"error":"Database write failed"}
```

**Impact:** Screens: /dashboard. Roles: viewer (Viewer), admin (Admin). Occurrences: 2.

**Clean-state check:** Reproduced on a fresh clean session.
Screenshot: `shots/1.png`. Signature: `server-5xx|POST /api/invoices|500`.

### 4. [acme-saas-demo] /projects: Click "Delete Project" -> Visible action returns 403 Forbidden (RBAC mismatch) (403 POST /api/projects/:id/delete)

**Symptom:** Visible action returns 403 Forbidden (RBAC mismatch) — 403 POST /api/projects/42/delete.

**Steps to reproduce** (as `viewer (Viewer)`):
1. Open /projects
2. Click "Delete Project"

**Expected:** Action succeeds cleanly or is hidden/disabled for unauthorized roles.
**Actual:** 403 POST /api/projects/42/delete

Server response:
```
{"error":"Forbidden: admin role required"}
```

**Impact:** Screens: /projects. Roles: viewer (Viewer). Occurrences: 1.

**Clean-state check:** Reproduced on a fresh clean session.
Screenshot: `shots/8.png`. Signature: `forbidden|POST /api/projects/:id/delete|403`.

</details>

> Filtered 1 finding(s) that did not reproduce on a clean session.
