/**
 * BriefReady — Interactive Enhancements Layer
 * Powers the live hero phrase tester, real-time typing analysis,
 * Scope Clarity score ring, breakdown bar, requirements search/filter,
 * Markdown download, and keyboard shortcuts.
 */
(function () {
  'use strict';

  const BR = window.BriefReady;
  const RING_CIRCUMFERENCE = 2 * Math.PI * 36; // ~226.19

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function clearNode(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  // ------------------------------------------------------------------
  // 1. Hero Interactive Live Phrase Tester (uses real analyzer engine)
  // ------------------------------------------------------------------
  const SANDBOX_PHRASES = {
    modern: {
      text: 'Build a modern website quickly.',
      note: 'Vague words like "modern" and "quickly" are flagged Unclear rather than assumed.'
    },
    negation: {
      text: 'I need an e-commerce website, but no online payments.',
      note: 'Negation is respected — payments are recorded as excluded, not requested.'
    },
    uncertain: {
      text: 'Maybe add a blog if the budget allows.',
      note: 'Tentative phrasing is kept Unclear so it never leaks into Confirmed scope.'
    },
    clear: {
      text: 'Create a five-page portfolio website with a contact form within 10 days.',
      note: 'Explicit type, page count, feature, and deadline are extracted with exact quotes.'
    }
  };

  function renderSandboxPhrase(key) {
    const out = document.getElementById('sandbox-output');
    if (!out || !BR || !SANDBOX_PHRASES[key]) return;
    const entry = SANDBOX_PHRASES[key];
    const res = BR.analyzeRequest(entry.text);
    clearNode(out);

    const pills = [
      { label: 'Confirmed', count: res.counts.confirmed, cls: 'badge-confirmed' },
      { label: 'Unclear', count: res.counts.unclear, cls: 'badge-unclear' },
      { label: 'Missing', count: res.counts.missing, cls: 'badge-missing' }
    ];

    const row = el('div', 'sandbox-out-row');
    const summary = el('span', 'req-label', 'Live result:');
    const group = el('div', 'btn-group');
    pills.forEach(function (p) {
      group.appendChild(el('span', 'status-badge ' + p.cls, p.count + ' ' + p.label));
    });
    row.appendChild(summary);
    row.appendChild(group);
    out.appendChild(row);

    const sampleItem = res.confirmed[0] || res.unclear[0];
    if (sampleItem) {
      out.appendChild(el('div', 'req-quote', sampleItem.label + ' — "' + sampleItem.quote + '"'));
    }
    out.appendChild(el('p', 'sandbox-out-note', entry.note));
  }

  document.querySelectorAll('#sandbox-chips .sandbox-chip').forEach(function (chip) {
    chip.addEventListener('click', function () {
      document.querySelectorAll('#sandbox-chips .sandbox-chip').forEach(function (c) {
        c.classList.remove('active');
      });
      chip.classList.add('active');
      renderSandboxPhrase(chip.getAttribute('data-phrase'));
    });
  });
  renderSandboxPhrase('modern');

  // ------------------------------------------------------------------
  // 2. Hero CTAs
  // ------------------------------------------------------------------
  const launchBtn = document.getElementById('hero-launch-btn');
  const workspace = document.getElementById('workspace');
  const textarea = document.getElementById('request-textarea');
  if (launchBtn && workspace) {
    launchBtn.addEventListener('click', function () {
      workspace.scrollIntoView({ behavior: 'smooth', block: 'start' });
      if (textarea) setTimeout(function () { textarea.focus({ preventScroll: true }); }, 350);
    });
  }

  const heroExBtn = document.getElementById('hero-example-btn');
  if (heroExBtn) {
    heroExBtn.addEventListener('click', function () {
      const tryBtn = document.getElementById('btn-try-example');
      if (tryBtn) tryBtn.click();
      if (workspace) workspace.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  // ------------------------------------------------------------------
  // 3. Word/Char Stats + Live Debounced Analysis
  // ------------------------------------------------------------------
  const statsEl = document.getElementById('input-stats');
  const liveToggle = document.getElementById('live-mode-toggle');
  const analyseBtn = document.getElementById('btn-analyse');
  let debounceTimer = null;

  function updateInputStats() {
    if (!textarea || !statsEl) return;
    const val = textarea.value;
    const chars = val.length;
    const words = val.trim() ? val.trim().split(/\s+/).length : 0;
    statsEl.textContent = words + (words === 1 ? ' word' : ' words') + ' · ' + chars + ' characters';
  }

  if (textarea) {
    textarea.addEventListener('input', function () {
      updateInputStats();
      if (liveToggle && liveToggle.checked && textarea.value.trim().length >= 12) {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(function () {
          // Run analysis in-place without jumping away from New Analysis view
          const activeNav = document.querySelector('.nav-item.active');
          const activeView = activeNav ? activeNav.getAttribute('data-view') : 'new-analysis';
          if (analyseBtn) analyseBtn.click();
          if (activeView === 'new-analysis') {
            const firstNav = document.querySelector('.nav-item[data-view="new-analysis"]');
            if (firstNav) firstNav.click();
          }
        }, 550);
      }
    });
    updateInputStats();
  }

  // Keep stats synced when examples load or clear is clicked
  ['btn-try-example', 'btn-clear', 'example-select'].forEach(function (id) {
    const node = document.getElementById(id);
    if (node) {
      node.addEventListener('click', function () { setTimeout(updateInputStats, 30); });
      node.addEventListener('change', function () { setTimeout(updateInputStats, 30); });
    }
  });

  // ------------------------------------------------------------------
  // 4. Scope Clarity Score Ring & Breakdown Progress Bar
  // ------------------------------------------------------------------
  const cEl = document.getElementById('count-confirmed');
  const uEl = document.getElementById('count-unclear');
  const mEl = document.getElementById('count-missing');
  const scoreVal = document.getElementById('clarity-score-value');
  const ringFill = document.getElementById('clarity-ring-fill');
  const statusText = document.getElementById('clarity-status-text');
  const clarityNote = document.getElementById('clarity-note');
  const barC = document.getElementById('bar-confirmed');
  const barU = document.getElementById('bar-unclear');
  const barM = document.getElementById('bar-missing');

  function updateClarityMetrics() {
    const c = parseInt((cEl && cEl.textContent) || '0', 10) || 0;
    const u = parseInt((uEl && uEl.textContent) || '0', 10) || 0;
    const m = parseInt((mEl && mEl.textContent) || '0', 10) || 0;
    const total = c + u + m;

    if (total === 0) {
      if (scoreVal) scoreVal.textContent = '—';
      if (ringFill) ringFill.style.strokeDashoffset = String(RING_CIRCUMFERENCE);
      if (statusText) statusText.textContent = 'Waiting';
      if (clarityNote) clarityNote.textContent = 'Analyse a request to measure how ready it is for development.';
      if (barC) barC.style.width = '0%';
      if (barU) barU.style.width = '0%';
      if (barM) barM.style.width = '0%';
      return;
    }

    const score = Math.round(((c + u * 0.35) / total) * 100);
    const offset = RING_CIRCUMFERENCE * (1 - score / 100);
    if (scoreVal) scoreVal.textContent = score + '%';
    if (ringFill) {
      ringFill.style.strokeDashoffset = offset.toFixed(2);
      ringFill.style.stroke = score >= 70 ? 'var(--green)' : score >= 40 ? 'var(--amber)' : 'var(--red)';
    }
    if (statusText) {
      statusText.textContent = score >= 70 ? 'Ready' : score >= 40 ? 'Gaps' : 'Vague';
    }
    if (clarityNote) {
      clarityNote.textContent =
        score >= 70
          ? 'Most key decisions are confirmed and quote-backed.'
          : score >= 40
            ? 'Clarify remaining questions before starting build work.'
            : 'High risk of scope creep — send client questions first.';
    }

    if (barC) barC.style.width = ((c / total) * 100).toFixed(1) + '%';
    if (barU) barU.style.width = ((u / total) * 100).toFixed(1) + '%';
    if (barM) barM.style.width = ((m / total) * 100).toFixed(1) + '%';
  }

  if (cEl && uEl && mEl && window.MutationObserver) {
    const observer = new MutationObserver(updateClarityMetrics);
    [cEl, uEl, mEl].forEach(function (node) {
      observer.observe(node, { childList: true, characterData: true, subtree: true });
    });
    updateClarityMetrics();
  }

  // ------------------------------------------------------------------
  // 5. Requirements Status Filter & Live Search
  // ------------------------------------------------------------------
  let activeReqFilter = 'all';
  const searchInput = document.getElementById('req-search-input');

  function applyReqFilters() {
    const q = searchInput ? searchInput.value.trim().toLowerCase() : '';
    document.querySelectorAll('#requirements-content .req-group').forEach(function (group) {
      const status = group.getAttribute('data-group-status');
      const groupAllowed = activeReqFilter === 'all' || activeReqFilter === status;
      if (!groupAllowed) {
        group.classList.add('hidden');
        return;
      }
      group.classList.remove('hidden');
      group.querySelectorAll('.req-item').forEach(function (item) {
        if (item.classList.contains('empty-inline')) return;
        const match = !q || item.textContent.toLowerCase().includes(q);
        item.classList.toggle('hidden', !match);
      });
    });
  }

  document.querySelectorAll('[data-req-filter]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      document.querySelectorAll('[data-req-filter]').forEach(function (b) { b.classList.remove('active'); });
      btn.classList.add('active');
      activeReqFilter = btn.getAttribute('data-req-filter');
      applyReqFilters();
    });
  });

  if (searchInput) {
    searchInput.addEventListener('input', applyReqFilters);
  }

  // Re-apply search whenever requirements list re-renders
  const reqContent = document.getElementById('requirements-content');
  if (reqContent && window.MutationObserver) {
    const reqObserver = new MutationObserver(function () {
      if (activeReqFilter !== 'all' || (searchInput && searchInput.value.trim())) {
        applyReqFilters();
      }
    });
    ['list-confirmed', 'list-unclear', 'list-missing'].forEach(function (id) {
      const n = document.getElementById(id);
      if (n) reqObserver.observe(n, { childList: true });
    });
  }

  // ------------------------------------------------------------------
  // 6. Export Editable Brief as Markdown (.md)
  // ------------------------------------------------------------------
  const downloadBtn = document.getElementById('btn-download-brief');
  if (downloadBtn) {
    downloadBtn.addEventListener('click', function () {
      const fields = document.querySelectorAll('#brief-sections .brief-field');
      if (!fields.length) return;
      const lines = ['# BriefReady — Project Brief', ''];
      fields.forEach(function (f) {
        const lbl = f.querySelector('label');
        const ta = f.querySelector('textarea');
        if (lbl && ta) {
          lines.push('## ' + lbl.textContent.trim());
          lines.push(ta.value.trim() || 'To be confirmed.');
          lines.push('');
        }
      });
      const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'project-brief.md';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    });
  }

  // ------------------------------------------------------------------
  // 7. Keyboard Shortcuts (Cmd/Ctrl+Enter to analyse, 1-6 to switch views)
  // ------------------------------------------------------------------
  const VIEW_ORDER = [
    'new-analysis',
    'requirements',
    'two-builders',
    'project-brief',
    'client-questions',
    'client-reply'
  ];

  document.addEventListener('keydown', function (e) {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      if (analyseBtn) {
        e.preventDefault();
        analyseBtn.click();
      }
      return;
    }

    const tag = (document.activeElement && document.activeElement.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.metaKey || e.ctrlKey || e.altKey) {
      return;
    }

    const num = parseInt(e.key, 10);
    if (num >= 1 && num <= 6) {
      const targetView = VIEW_ORDER[num - 1];
      const navBtn = document.querySelector('.nav-item[data-view="' + targetView + '"]');
      if (navBtn) navBtn.click();
    }
  });
})();
