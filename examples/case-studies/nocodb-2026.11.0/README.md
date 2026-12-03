# Case Study: NocoDB v2026.11.0 (CE Multi-Role Sweep)

Observed on **2026-12-03** against a stock local Docker container of `nocodb/nocodb:latest` (**v2026.11.0**, Community Edition).

## Setup
- Roles tested: `Super Admin` (`admin`) and invited `Viewer` (`viewer`)
- Seeded a `Tasks` table inside the default base (`Getting Started`) with 2 sample rows
- Command: `npx cleanrepro --config examples/oss-targets/nocodb.config.mjs --minutes 2 --parallel 2 --per-page 15`

## Observed Result
- **Actions executed:** 20 across both roles
- **LLM API calls:** 0
- **False positives:** 0
- **Verified bugs (reproduced on clean session):** 2 (8 raw occurrences collapsed to 2 root causes)

In Community Edition (single-workspace mode), table URLs use the `/nc/<baseId>/<tableId>` prefix. Opening a table or interacting with sidebar controls causes the NocoDB frontend to send the literal route segment `nc` as a workspace identifier, resulting in repeatable `404` responses (`{"error":"ERR_WORKSPACE_NOT_FOUND","message":"Workspace 'nc' not found"}`):

1. `404 GET /api/v1/auth/user/me?workspace_id=nc` (5 occurrences across `Viewer` and `Super Admin`)
2. `404 GET /api/v2/meta/workspaces/nc/integrations` (3 occurrences on `Super Admin`)

## Generated Artifacts
- Deduplicated PR comment: [pr-comment.md](./pr-comment.md)
- Full report: [report.md](./report.md)
- Auto-generated Playwright repro tests:
  - [01-http-4xx-nc-phpdnuyzjgfz9t4-mz5ssukx9dkayf4.spec.ts](./01-http-4xx-nc-phpdnuyzjgfz9t4-mz5ssukx9dkayf4.spec.ts)
  - [02-http-4xx-nc-phpdnuyzjgfz9t4-mz5ssukx9dkayf4.spec.ts](./02-http-4xx-nc-phpdnuyzjgfz9t4-mz5ssukx9dkayf4.spec.ts)
