# Case Study: Directus v12.7.0 (Multi-Role RBAC Sweep)

Observed on **2026-12-02** against a stock local Docker container of `directus/directus:latest` (**v12.7.0**).

## Setup
- Roles tested: `Administrator` (`admin`) and non-admin `Editor` (`editor`)
- `Editor` policy: `app_access: true`, `read/create/update` on a `projects` collection, and `read` on `directus_files` (without `directus_folders:read`)
- Command: `npx cleanrepro --config examples/oss-targets/directus.config.mjs --minutes 4 --parallel 2 --per-page 20`

## Observed Result
- **Actions executed:** 121 across both roles
- **LLM API calls:** 0
- **False positives:** 0
- **Verified bugs (reproduced on clean session):** 1 (`forbidden|GET /folders|403`, 3 raw occurrences collapsed to 1 issue)

When an `Editor` with `directus_files:read` opens the visible **File Library** (`/admin/files`), Directus immediately triggers a blocking `403 Forbidden` modal because the UI unconditionally queries `GET /folders?sort=name&filter[type][_eq]=files&limit=-1` without checking `directus_folders` permissions.

## Generated Artifacts
- Screenshot captured at failure: [forbidden-modal.png](./forbidden-modal.png)
- Deduplicated PR comment: [pr-comment.md](./pr-comment.md)
- Full report: [report.md](./report.md)
- Auto-generated Playwright repro test: [01-forbidden-admin-files.spec.ts](./01-forbidden-admin-files.spec.ts)
