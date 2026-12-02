(() => {
  // Tabs (click + arrow-key navigation)
  const tabs = [...document.querySelectorAll('[role="tab"]')];
  const activateTab = (tab) => {
    for (const t of tabs) {
      const selected = t === tab;
      t.setAttribute('aria-selected', String(selected));
      const panel = document.getElementById(t.getAttribute('aria-controls'));
      if (panel) panel.hidden = !selected;
    }
  };
  tabs.forEach((tab, idx) => {
    tab.addEventListener('click', () => activateTab(tab));
    tab.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        const next = tabs[(idx + 1) % tabs.length];
        activateTab(next);
        next.focus();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        const prev = tabs[(idx - 1 + tabs.length) % tabs.length];
        activateTab(prev);
        prev.focus();
      }
    });
  });

  // Copy buttons
  document.querySelectorAll('.copy-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const target = document.querySelector(btn.getAttribute('data-copy'));
      if (!target) return;
      const orig = btn.textContent;
      try {
        await navigator.clipboard.writeText(target.textContent.trim());
        btn.textContent = 'Copied';
      } catch {
        btn.textContent = 'Select & copy';
      }
      setTimeout(() => { btn.textContent = orig; }, 1600);
    });
  });

  // Pricing CTA pre-selects the track in the handoff form
  document.querySelectorAll('[data-track]').forEach((link) => {
    link.addEventListener('click', () => {
      const sel = document.getElementById('f-track');
      const val = link.getAttribute('data-track');
      if (sel && val) sel.value = val;
    });
  });

  // Honest static-site handoff form (no fake backend submit)
  const form = document.getElementById('handoff-form');
  const errEl = document.getElementById('form-error');
  const resEl = document.getElementById('form-result');
  const briefEl = document.getElementById('brief-output');
  const ghLink = document.getElementById('gh-prefill-link');

  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      errEl.hidden = true;

      const track = document.getElementById('f-track').value.trim();
      const email = document.getElementById('f-email').value.trim();
      const stack = document.getElementById('f-stack').value.trim();
      const roles = document.getElementById('f-roles').value.trim();

      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        errEl.textContent = 'Please enter a valid work email address.';
        errEl.hidden = false;
        return;
      }
      if (!stack || !roles) {
        errEl.textContent = 'Please fill in your app stack and user roles so we can scope the run.';
        errEl.hidden = false;
        return;
      }

      const brief = [
        `Track: ${track}`,
        `Work email: ${email}`,
        `Stack & preview: ${stack}`,
        `Roles / RBAC: ${roles}`,
      ].join('\n');

      briefEl.textContent = brief;
      const title = encodeURIComponent(`[Inquiry] ${track}`);
      const body = encodeURIComponent(brief);
      ghLink.href = `https://github.com/danvith/cleanrepro/issues/new?title=${title}&body=${body}`;
      resEl.hidden = false;
    });
  }
})();
