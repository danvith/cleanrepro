const SEVERITY_ORDER = ['high', 'medium', 'low'];

export const SEVERITY = {
  'server-5xx': 'high',
  'js-error': 'high',
  'blank-screen': 'high',
  forbidden: 'medium',
  'http-4xx': 'medium',
  'error-toast': 'medium',
  'stuck-loading': 'medium',
  'popup-layout': 'medium',
  spec: 'medium',
  'junk-text': 'low',
  'page-layout': 'low',
};

export const SYMPTOM = {
  'server-5xx': 'Server error (5xx)',
  'js-error': 'Uncaught browser exception',
  'blank-screen': 'Blank screen',
  forbidden: 'Visible action returns 403 Forbidden (RBAC mismatch)',
  'http-4xx': 'Request rejected by server (4xx)',
  'error-toast': 'Error toast displayed',
  'stuck-loading': 'Infinite loading state',
  'popup-layout': 'Popup/dialog clipped, occluded, or overflows viewport',
  spec: 'Role navigation mismatch vs spec',
  'junk-text': 'Raw junk literal rendered in UI',
  'page-layout': 'Horizontal page overflow',
};

/**
 * Normalize dynamic path segments so /api/items/42/comments/a1b2c3d4 -> /api/items/:id/comments/:id
 */
export function apiTemplate(url) {
  return url
    .split('?')[0]
    .replace(
      /\/(?:[0-9a-f]{8}-[0-9a-f-]{27}|[0-9a-f]{12,}|\d+|[^/]*%[0-9A-F]{2}[^/]*|[A-Z]{2,}-\d+)(?=\/|$)/gi,
      '/:id'
    );
}

const norm = (s) =>
  String(s ?? '')
    .replace(/\d+/g, 'N')
    .replace(/"[^"]{40,}"/g, '"..."')
    .slice(0, 300);

export const tasks = {
  signature(f) {
    const http =
      /^(server-5xx|http-4xx|forbidden)$/.test(f.kind) &&
      f.detail.match(/^(\d+) (\w+) (\S+)/);
    if (http) return `${f.kind}|${http[2]} ${apiTemplate(http[3])}|${http[1]}`;
    if (f.kind === 'js-error') return `${f.kind}|${norm(f.detail)}`;
    if (f.kind === 'popup-layout') return `${f.kind}|${f.template}|${norm(f.detail)}`;
    return `${f.kind}|${f.template}|${norm((f.steps ?? []).slice(1).join(' -> '))}|${norm(f.detail)}`;
  },

  build(findings, config) {
    const groups = new Map();
    for (const f of findings) {
      const sig = tasks.signature(f);
      if (!groups.has(sig)) groups.set(sig, []);
      groups.get(sig).push(f);
    }

    return [...groups.entries()]
      .map(([sig, fs]) => {
        const f = fs[0];
        const roles = [...new Set(fs.map((x) => `${x.user} (${x.role})`))];
        const screens = [...new Set(fs.map((x) => decodeURIComponent(x.template)))];
        const actionSummary = (f.steps ?? []).slice(1).join(' -> ') || 'open screen';
        const http = f.detail.match(/^(\d+) (\w+) (\S+)/);
        const title =
          f.kind === 'spec'
            ? `[${config.name}] Role spec mismatch: ${f.detail}`.slice(0, 200)
            : `[${config.name}] ${screens[0]}: ${actionSummary.split(' -> ').at(-1)} -> ${SYMPTOM[f.kind]}${
                http ? ` (${http[1]} ${http[2]} ${apiTemplate(http[3])})` : ''
              }`.slice(0, 200);

        const expected =
          f.kind === 'spec'
            ? 'UI navigation matches the role specification.'
            : f.variant === 'empty'
              ? 'Empty form submission is blocked client-side or rejected cleanly with a user-facing validation message, without server errors.'
              : 'Action succeeds cleanly or is hidden/disabled for unauthorized roles.';

        const verificationNote =
          f.kind === 'spec'
            ? 'Verified across all screens visited by this role.'
            : f.reproduced === true
              ? 'Reproduced on a fresh clean session.'
              : f.reproduced === null
                ? 'Verification skipped due to time budget.'
                : f.reproduced === undefined
                  ? 'Verification not run (--no-verify).'
                  : 'NOT reproduced on a clean session (likely state-dependent or flaky).';

        const description = [
          `**Symptom:** ${SYMPTOM[f.kind]} — ${f.detail}.`,
          '',
          `**Steps to reproduce** (as \`${roles[0]}\`):`,
          ...(f.steps ?? []).map((s, i) => `${i + 1}. ${s}`),
          '',
          `**Expected:** ${expected}`,
          `**Actual:** ${f.detail}${f.toast ? `; UI toast: "${f.toast}"` : ''}${
            f.evidence ? `\n\nServer response:\n\`\`\`\n${f.evidence}\n\`\`\`` : ''
          }`,
          '',
          `**Impact:** Screens: ${screens.join(', ')}. Roles: ${roles.join(', ')}. Occurrences: ${fs.length}.`,
          f.source ? `**Spec reference:** ${f.source}.` : '',
          `**Clean-state check:** ${verificationNote}`,
          `${f.shot ? `Screenshot: \`${f.shot}\`. ` : ''}Signature: \`${sig}\`.`,
        ]
          .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
          .join('\n');

        return {
          signature: sig,
          title,
          severity: SEVERITY[f.kind] ?? 'medium',
          kind: f.kind,
          reproduced: f.reproduced,
          count: fs.length,
          roles,
          screens,
          sample: f,
          description,
        };
      })
      .sort(
        (a, b) =>
          SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity) ||
          Number(b.reproduced === true) - Number(a.reproduced === true) ||
          b.count - a.count
      );
  },
};

export function renderReport(list, meta) {
  const verified = list.filter((t) => t.reproduced === true);
  const unverified = list.filter((t) => t.reproduced !== true);
  const sev = (s) => verified.filter((t) => t.severity === s).length;

  return [
    `# CleanRepro Report: ${meta.target} (${meta.stamp})`,
    '',
    `Roles: ${meta.users.map((u) => `${u.login} (${u.role})`).join(', ')}. Budget: ${meta.minutes}m. Actions executed: ${meta.actions}. Raw findings: ${meta.findings}.`,
    '',
    `**Verified bugs: ${verified.length}** (reproduced on a clean session) — High: ${sev('high')}, Medium: ${sev('medium')}, Low: ${sev('low')}. Filtered out (not reproduced / unverified): ${unverified.length}.`,
    '',
    ...verified.map(
      (t, i) =>
        `## ${i + 1}. ${t.title}\n\nSeverity: **${t.severity}**${
          t.reproFile ? ` · Repro test: \`${t.reproFile}\`` : ''
        }\n\n${t.description}\n`
    ),
    unverified.length ? '## Filtered Out (Not Reproduced on Clean State)\n' : '',
    ...unverified.map(
      (t) => `- **${t.title}** — ${t.count}x, roles: ${t.roles.join(', ')} (status: ${String(t.reproduced)})`
    ),
  ].join('\n');
}

export const PR_COMMENT_MARKER = '<!-- cleanrepro-pr-report -->';

export function renderPrComment(list, meta) {
  const verified = list.filter((t) => t.reproduced === true);
  const unverified = list.filter((t) => t.reproduced !== true);
  const sev = (s) => verified.filter((t) => t.severity === s).length;
  const badge = verified.length === 0 ? 'PASS' : sev('high') > 0 ? 'FAIL (High severity)' : 'FAIL';

  const lines = [
    PR_COMMENT_MARKER,
    `## CleanRepro QA Gate — ${badge}`,
    '',
    `**Target:** \`${meta.target}\` · **Roles:** ${meta.users.map((u) => `\`${u.role}\``).join(', ')} · **Actions:** ${meta.actions} · **Verified bugs:** **${verified.length}** (High: ${sev('high')}, Medium: ${sev('medium')}, Low: ${sev('low')}) · **Flaky/unreproduced filtered:** ${unverified.length}`,
    '',
  ];

  if (verified.length === 0) {
    lines.push('No reproducible bugs found across all tested screens and roles.');
  } else {
    lines.push('| # | Severity | Kind | Screen | Role(s) | Detail | Repro |');
    lines.push('|---|---|---|---|---|---|---|');
    verified.forEach((t, i) => {
      const detail = (t.sample?.detail ?? '').replace(/\r?\n/g, ' ').replace(/\|/g, '\\|').slice(0, 90);
      const reproCell = t.reproFile ? `\`${t.reproFile}\`` : '—';
      lines.push(
        `| ${i + 1} | **${t.severity}** | \`${t.kind}\` | \`${t.screens[0]}\` | ${t.roles.join(', ')} | ${detail} | ${reproCell} |`
      );
    });
    lines.push('');
    lines.push('<details>');
    lines.push('<summary>Reproduction steps</summary>');
    lines.push('');
    verified.forEach((t, i) => {
      lines.push(`### ${i + 1}. ${t.title}`);
      lines.push('');
      lines.push(t.description);
      lines.push('');
    });
    lines.push('</details>');
  }

  if (unverified.length > 0) {
    lines.push('');
    lines.push(
      `> Filtered ${unverified.length} finding(s) that did not reproduce on a clean session.`
    );
  }

  return lines.join('\n');
}
