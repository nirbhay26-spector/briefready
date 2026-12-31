/**
 * BriefReady — Supabase Cloud UI Controller
 * Wires the Cloud modal, connection tester, Save to Cloud, and Saved Briefs list.
 */
(function () {
  'use strict';

  const SB = window.BriefReadySupabase;
  if (!SB) return;

  const openBtn = document.getElementById('open-cloud-btn');
  const modal = document.getElementById('cloud-modal');
  const closeBtn = document.getElementById('cloud-modal-close');
  const statusDot = document.getElementById('cloud-status-dot');
  const statusLabel = document.getElementById('cloud-status-label');

  const urlInput = document.getElementById('sb-url-input');
  const keyInput = document.getElementById('sb-key-input');
  const feedback = document.getElementById('sb-feedback');
  const saveConnectBtn = document.getElementById('sb-save-connect-btn');
  const disconnectBtn = document.getElementById('sb-disconnect-btn');

  const briefsStatus = document.getElementById('cloud-briefs-status');
  const briefsList = document.getElementById('cloud-briefs-list');
  const refreshBtn = document.getElementById('cloud-refresh-btn');
  const saveCloudBtn = document.getElementById('btn-save-cloud');

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function clearNode(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function showToast(msg) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.remove('hidden');
    setTimeout(function () { toast.classList.add('hidden'); }, 2600);
  }

  function updateBadge() {
    const connected = SB.isConfigured();
    if (statusDot) statusDot.style.background = connected ? 'var(--green)' : 'var(--text-muted)';
    if (statusLabel) statusLabel.textContent = connected ? 'Cloud Ready' : 'Supabase';
  }

  function switchTab(tab) {
    document.querySelectorAll('[data-cloud-tab]').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-cloud-tab') === tab);
    });
    const bTab = document.getElementById('cloud-tab-briefs');
    const sTab = document.getElementById('cloud-tab-settings');
    if (bTab) bTab.classList.toggle('hidden', tab !== 'briefs');
    if (sTab) sTab.classList.toggle('hidden', tab !== 'settings');
  }

  async function refreshBriefsList() {
    if (!briefsList || !briefsStatus) return;
    clearNode(briefsList);

    if (!SB.isConfigured()) {
      briefsStatus.textContent = 'Connect your Supabase project in the Connection tab to save and load briefs.';
      return;
    }

    briefsStatus.textContent = 'Loading saved briefs…';
    try {
      const rows = await SB.listBriefs();
      briefsStatus.textContent = rows.length + ' saved ' + (rows.length === 1 ? 'brief' : 'briefs');
      if (!rows.length) {
        briefsList.appendChild(el('p', 'empty-inline', 'No briefs saved yet. Analyse a request and click "Save to Cloud".'));
        return;
      }

      rows.forEach(function (row) {
        const card = el('div', 'cloud-brief-row');
        const info = el('div');
        info.appendChild(el('div', 'req-label', row.title || 'Untitled Brief'));
        info.appendChild(el('div', 'meta-text',
          row.confirmed_count + ' confirmed · ' +
          row.unclear_count + ' unclear · ' +
          row.missing_count + ' missing · ' +
          row.clarity_score + '% clarity'
        ));
        card.appendChild(info);

        const btns = el('div', 'btn-group');
        const loadBtn = el('button', 'btn btn-outline btn-xs', 'Load');
        loadBtn.type = 'button';
        loadBtn.addEventListener('click', function () {
          const ta = document.getElementById('request-textarea');
          if (ta) {
            ta.value = row.original_request || '';
            const analyseBtn = document.getElementById('btn-analyse');
            if (analyseBtn) analyseBtn.click();
          }
          if (modal) modal.classList.add('hidden');
          showToast('Loaded brief from Supabase');
        });

        const delBtn = el('button', 'btn btn-ghost btn-xs', 'Delete');
        delBtn.type = 'button';
        delBtn.addEventListener('click', async function () {
          try {
            await SB.deleteBrief(row.id);
            showToast('Brief deleted');
            refreshBriefsList();
          } catch (err) {
            showToast('Delete failed: ' + err.message);
          }
        });

        btns.appendChild(loadBtn);
        btns.appendChild(delBtn);
        card.appendChild(btns);
        briefsList.appendChild(card);
      });
    } catch (err) {
      briefsStatus.textContent = 'Error: ' + err.message;
    }
  }

  function openModal(initialTab) {
    const cfg = SB.getStoredConfig();
    if (urlInput) urlInput.value = cfg.url || '';
    if (keyInput) keyInput.value = cfg.anonKey || '';
    if (modal) modal.classList.remove('hidden');
    switchTab(initialTab || (SB.isConfigured() ? 'briefs' : 'settings'));
    if (SB.isConfigured()) refreshBriefsList();
  }

  if (openBtn) openBtn.addEventListener('click', function () { openModal(); });
  if (closeBtn) closeBtn.addEventListener('click', function () { if (modal) modal.classList.add('hidden'); });
  if (modal) {
    modal.addEventListener('click', function (e) {
      if (e.target === modal) modal.classList.add('hidden');
    });
  }

  document.querySelectorAll('[data-cloud-tab]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      const tab = btn.getAttribute('data-cloud-tab');
      switchTab(tab);
      if (tab === 'briefs') refreshBriefsList();
    });
  });

  if (refreshBtn) refreshBtn.addEventListener('click', refreshBriefsList);

  if (saveConnectBtn) {
    saveConnectBtn.addEventListener('click', async function () {
      const url = urlInput ? urlInput.value.trim() : '';
      const key = keyInput ? keyInput.value.trim() : '';
      if (!url || !key) {
        if (feedback) feedback.textContent = 'Please enter both your Project URL and Anon Key.';
        return;
      }
      SB.saveConfig(url, key);
      if (feedback) feedback.textContent = 'Testing connection…';
      try {
        await SB.testConnection();
        if (feedback) feedback.textContent = 'Connected to Supabase successfully.';
        updateBadge();
        showToast('Supabase connected');
        switchTab('briefs');
        refreshBriefsList();
      } catch (err) {
        if (feedback) feedback.textContent = 'Connection failed: ' + err.message;
        updateBadge();
      }
    });
  }

  if (disconnectBtn) {
    disconnectBtn.addEventListener('click', function () {
      SB.saveConfig('', '');
      if (urlInput) urlInput.value = '';
      if (keyInput) keyInput.value = '';
      if (feedback) feedback.textContent = 'Disconnected. BriefReady is now local-only.';
      updateBadge();
      showToast('Supabase disconnected');
    });
  }

  if (saveCloudBtn) {
    saveCloudBtn.addEventListener('click', async function () {
      if (!SB.isConfigured()) {
        openModal('settings');
        showToast('Connect Supabase first to save briefs.');
        return;
      }
      const ta = document.getElementById('request-textarea');
      const rawText = ta ? ta.value.trim() : '';
      if (!rawText) {
        showToast('Analyse a request before saving.');
        return;
      }

      const c = parseInt((document.getElementById('count-confirmed') || {}).textContent || '0', 10) || 0;
      const u = parseInt((document.getElementById('count-unclear') || {}).textContent || '0', 10) || 0;
      const m = parseInt((document.getElementById('count-missing') || {}).textContent || '0', 10) || 0;
      const total = c + u + m;
      const score = total ? Math.round(((c + u * 0.35) / total) * 100) : 0;

      const sections = [];
      document.querySelectorAll('#brief-sections .brief-field').forEach(function (f) {
        const lbl = f.querySelector('label');
        const st = f.querySelector('textarea');
        if (lbl && st) sections.push({ title: lbl.textContent.trim(), content: st.value });
      });

      const title = rawText.split(/[\n.!?]/)[0].slice(0, 60) || 'Untitled Project Brief';

      try {
        await SB.saveBrief({
          title: title,
          originalRequest: rawText,
          confirmedCount: c,
          unclearCount: u,
          missingCount: m,
          clarityScore: score,
          briefSections: sections
        });
        showToast('Brief saved to Supabase');
      } catch (err) {
        showToast('Save failed: ' + err.message);
      }
    });
  }

  updateBadge();
})();
