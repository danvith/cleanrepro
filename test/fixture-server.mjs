import http from 'node:http';

/**
 * Self-contained multi-role web app with intentionally planted bugs for CleanRepro E2E tests.
 */
export function startFixtureServer() {
  let flakySyncHits = 0;

  const parseCookies = (req) => {
    const out = {};
    for (const part of (req.headers.cookie || '').split(';')) {
      const [k, v] = part.trim().split('=');
      if (k) out[k] = decodeURIComponent(v || '');
    }
    return out;
  };

  const readBody = (req) =>
    new Promise((resolve) => {
      let data = '';
      req.on('data', (c) => (data += c));
      req.on('end', () => resolve(data));
    });

  const layout = (role, title, body) => `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${title}</title>
  <style>
    body { font-family: sans-serif; margin: 0; padding: 16px; }
    nav { display: flex; gap: 16px; padding: 12px; background: #111; color: #fff; }
    nav a { color: #fff; text-decoration: none; }
    .toast-error { color: #b91c1c; background: #fee2e2; padding: 8px; margin-top: 8px; }
    dialog.overflowing { position: fixed; left: 1320px; top: 80px; width: 400px; height: 200px; margin: 0; }
  </style>
</head>
<body>
  <nav>
    <a href="/dashboard">Dashboard</a>
    <a href="/projects">Projects</a>
    <a href="/reports">Reports</a>
    ${role === 'viewer' ? '<a href="/billing-admin">Billing Admin</a>' : ''}
  </nav>
  <main id="root">
    <h1>${title}</h1>
    ${body}
    <div id="toast-root"></div>
  </main>
  <script>
    function showToast(msg) {
      const d = document.createElement('div');
      d.className = 'toast-error';
      d.setAttribute('role', 'alert');
      d.textContent = msg;
      document.getElementById('toast-root').appendChild(d);
    }
  </script>
</body>
</html>`;

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    const cookies = parseCookies(req);
    const role = cookies.role || null;

    if (req.method === 'GET' && url.pathname === '/login') {
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(`<!doctype html><html><body>
        <h1>Sign In</h1>
        <form method="POST" action="/login">
          <input name="email" type="email" />
          <input name="password" type="password" />
          <button type="submit">Sign In</button>
        </form>
      </body></html>`);
      return;
    }

    if (req.method === 'POST' && url.pathname === '/login') {
      const raw = await readBody(req);
      const params = new URLSearchParams(raw);
      const email = params.get('email') || '';
      const assigned = email.includes('admin') ? 'admin' : 'viewer';
      res.writeHead(302, {
        'Set-Cookie': `role=${assigned}; Path=/; HttpOnly`,
        Location: '/dashboard',
      });
      res.end();
      return;
    }

    if (!role && !url.pathname.startsWith('/api/')) {
      res.writeHead(302, { Location: '/login' });
      res.end();
      return;
    }

    if (req.method === 'GET' && url.pathname === '/dashboard') {
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(
        layout(
          role,
          'Dashboard',
          `
          <button id="btn-invoice" onclick="document.getElementById('dlg-invoice').showModal()">New Invoice</button>
          <button id="btn-crash" onclick="window.nonExistentFn()">Crash Widget</button>
          <button id="btn-wide" onclick="document.getElementById('dlg-wide').showModal()">Wide Dialog</button>
          <button id="btn-flaky" onclick="fetch('/api/flaky-sync', { method: 'POST' })">Flaky Sync</button>

          <dialog id="dlg-invoice" aria-label="New Invoice Dialog">
            <h2>Create Invoice</h2>
            <input name="title" placeholder="Invoice title" />
            <button type="button" onclick="(async () => {
              const title = document.querySelector('#dlg-invoice input[name=title]').value;
              const r = await fetch('/api/invoices', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ title }) });
              if (!r.ok) { const t = await r.text(); showToast(t); }
              else document.getElementById('dlg-invoice').close();
            })()">Save</button>
          </dialog>

          <dialog id="dlg-wide" class="overflowing" aria-label="Wide Settings Dialog">
            <h2>Wide Settings</h2>
            <p>This dialog intentionally overflows the 1440px viewport.</p>
          </dialog>
          `
        )
      );
      return;
    }

    if (req.method === 'GET' && url.pathname === '/projects') {
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(
        layout(
          role,
          'Projects',
          `
          <p>Active workspace projects</p>
          <button id="btn-delete-project" onclick="fetch('/api/projects/42/delete', { method: 'POST' })">Delete Project</button>
          `
        )
      );
      return;
    }

    if (req.method === 'GET' && url.pathname === '/reports') {
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(layout(role, 'Reports', `<p>Total revenue: NaN</p>`));
      return;
    }

    if (req.method === 'GET' && url.pathname === '/billing-admin') {
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(layout(role, 'Billing Admin', `<p>Billing controls</p>`));
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/invoices') {
      const raw = await readBody(req);
      let body = {};
      try {
        body = JSON.parse(raw);
      } catch {}
      if (!body.title) {
        res.writeHead(400, { 'Content-Type': 'text/plain' });
        res.end('Title is required');
        return;
      }
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Database write failed' }));
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/projects/42/delete') {
      if (role !== 'admin') {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Forbidden: admin role required' }));
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/flaky-sync') {
      flakySyncHits++;
      if (flakySyncHits === 1) {
        res.writeHead(500, { 'Content-Type': 'text/plain' });
        res.end('Transient one-shot failure');
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not found');
  });

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({
        baseUrl: `http://127.0.0.1:${port}`,
        close: () => new Promise((r) => server.close(r)),
      });
    });
  });
}
