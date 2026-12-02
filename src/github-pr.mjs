import { PR_COMMENT_MARKER } from './tasks.mjs';

/**
 * Create or update a single deduplicated CleanRepro comment on a GitHub Pull Request.
 */
export async function upsertPrComment({
  token,
  repo,
  prNumber,
  body,
  apiBase = process.env.GITHUB_API_URL || 'https://api.github.com',
}) {
  if (!token) throw new Error('GitHub token is required to post a PR comment.');
  if (!repo || !repo.includes('/')) throw new Error(`Invalid repository "${repo}". Expected "owner/name".`);
  if (!prNumber || Number.isNaN(Number(prNumber))) throw new Error(`Invalid PR number "${prNumber}".`);

  const base = apiBase.replace(/\/+$/, '');
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
    'User-Agent': 'cleanrepro-cli',
  };

  let existing = null;
  for (let page = 1; page <= 10; page++) {
    const listUrl = `${base}/repos/${repo}/issues/${prNumber}/comments?per_page=100&page=${page}`;
    const listRes = await fetch(listUrl, { headers });
    if (!listRes.ok) {
      const txt = await listRes.text().catch(() => '');
      throw new Error(`Failed to list PR comments (${listRes.status}): ${txt.slice(0, 200)}`);
    }
    const comments = await listRes.json();
    if (!Array.isArray(comments) || comments.length === 0) break;
    existing = comments.find((c) => typeof c.body === 'string' && c.body.includes(PR_COMMENT_MARKER)) ?? null;
    if (existing || comments.length < 100) break;
  }

  if (existing) {
    const patchUrl = `${base}/repos/${repo}/issues/comments/${existing.id}`;
    const patchRes = await fetch(patchUrl, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ body }),
    });
    if (!patchRes.ok) {
      const txt = await patchRes.text().catch(() => '');
      throw new Error(`Failed to update PR comment ${existing.id} (${patchRes.status}): ${txt.slice(0, 200)}`);
    }
    const updated = await patchRes.json();
    return { action: 'updated', id: updated.id, url: updated.html_url };
  }

  const createUrl = `${base}/repos/${repo}/issues/${prNumber}/comments`;
  const createRes = await fetch(createUrl, {
    method: 'POST',
    headers,
    body: JSON.stringify({ body }),
  });
  if (!createRes.ok) {
    const txt = await createRes.text().catch(() => '');
    throw new Error(`Failed to create PR comment (${createRes.status}): ${txt.slice(0, 200)}`);
  }
  const created = await createRes.json();
  return { action: 'created', id: created.id, url: created.html_url };
}
