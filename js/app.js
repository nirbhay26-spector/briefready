/**
 * BriefReady — Application Controller & Safe DOM Renderer
 * All pasted content is treated strictly as plain text (XSS-safe).
 */
(function (root) {
  'use strict';

  const BR = root.BriefReady;
  if (!BR) return;

  const VIEW_META = {
    'new-analysis': {
      title: 'New Analysis',
      subtitle: 'Paste a client message to extract confirmed, unclear, and missing requirements.'
    },
    'requirements': {
      title: 'Requirements Breakdown',
      subtitle: 'Click any Confirmed or Unclear item to highlight its exact supporting quote.'
    },
    'two-builders': {
      title: 'Two-Builders View',
      subtitle: 'Compare how two developers could interpret ambiguous requirements before committing.'
    },
    'project-brief': {
      title: 'Project Brief & Deliverables',
      subtitle: 'Edit your structured brief and manage confirmed deliverables.'
    },
    'client-questions': {
      title: 'Prioritised Client Questions',
      subtitle: 'Send high-impact clarification questions to close scope gaps early.'
    },
    'client-reply': {
      title: 'Client Reply Analyser',
      subtitle: 'Review new confirmations, resolved ambiguities, and conflicts before updating the brief.'
    }
  };

  const state = {
    activeView: 'new-analysis',
    analysis: null,
    interpretations: [],
    acceptedDecisions: [],
    questions: [],
    briefSections: [],
    checklistConfirmed: [],
    checklistProposed: [],
    replyResult: null,
    activeHighlight: null, // { start, end, reqId }
    exampleIndex: 0
  };

  // DOM helpers
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function clearNode(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  let toastTimer = null;
  function showToast(msg) {
    const toast = document.getElementById('toast');
    toast.textContent = msg;
    toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toast.classList.add('hidden');
    }, 2600);
  }

  function copyToClipboard(text, successMsg) {
    if (!text) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        showToast(successMsg || 'Copied to clipboard');
      }).catch(function () {
        fallbackCopy(text, successMsg);
      });
    } else {
      fallbackCopy(text, successMsg);
    }
  }

  function fallbackCopy(text, successMsg) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast(successMsg || 'Copied to clipboard');
    } catch (e) {
      showToast('Copy failed — please select and copy manually.');
    }
    document.body.removeChild(ta);
  }

  // Theme
  function initTheme() {
    const saved = localStorage.getItem('briefready_theme') || 'light';
    applyTheme(saved);
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('briefready_theme', theme);
    const label = document.getElementById('theme-label');
    if (label) label.textContent = theme === 'dark' ? 'Light Mode' : 'Dark Mode';
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme') || 'light';
    applyTheme(current === 'dark' ? 'light' : 'dark');
  }

  // Navigation
  function switchView(viewId) {
    state.activeView = viewId;
    document.querySelectorAll('.nav-item').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-view') === viewId);
    });
    document.querySelectorAll('.view-panel').forEach(function (panel) {
      panel.classList.toggle('active', panel.id === 'view-' + viewId);
    });

    const meta = VIEW_META[viewId] || VIEW_META['new-analysis'];
    document.getElementById('view-title').textContent = meta.title;
    document.getElementById('view-subtitle').textContent = meta.subtitle;

    // Close mobile sidebar if open
    const sidebar = document.getElementById('sidebar');
    if (sidebar.classList.contains('open')) {
      sidebar.classList.remove('open');
      document.getElementById('mobile-menu-btn').setAttribute('aria-expanded', 'false');
    }
  }

  // Core Analysis Pipeline
  function runAnalysis() {
    const textarea = document.getElementById('request-textarea');
    const errBox = document.getElementById('input-error');
    const rawText = textarea.value;

    if (!rawText || !rawText.trim()) {
      errBox.textContent = 'Please paste or enter a client project request before analysing.';
      errBox.classList.remove('hidden');
      return;
    }

    errBox.classList.add('hidden');
    state.analysis = BR.analyzeRequest(rawText);
    state.interpretations = BR.generateInterpretations(state.analysis);
    state.acceptedDecisions = [];
    state.questions = BR.generateQuestions(state.analysis);
    state.briefSections = BR.generateBrief(state.analysis, state.acceptedDecisions);
    const deliverables = BR.buildDeliverablesList(state.analysis, state.acceptedDecisions);
    state.checklistConfirmed = deliverables.confirmed;
    state.checklistProposed = deliverables.proposed;
    state.replyResult = null;
    state.activeHighlight = null;

    document.getElementById('reply-results').classList.add('hidden');
    document.getElementById('reply-textarea').value = '';

    renderAll();
    if (state.activeView === 'new-analysis') {
      switchView('requirements');
    }
    showToast('Analysis complete');
  }

  function clearAll() {
    document.getElementById('request-textarea').value = '';
    document.getElementById('input-error').classList.add('hidden');
    document.getElementById('reply-textarea').value = '';
    document.getElementById('reply-results').classList.add('hidden');

    state.analysis = null;
    state.interpretations = [];
    state.acceptedDecisions = [];
    state.questions = [];
    state.briefSections = [];
    state.checklistConfirmed = [];
    state.checklistProposed = [];
    state.replyResult = null;
    state.activeHighlight = null;

    renderAll();
    switchView('new-analysis');
  }

  // Rendering
  function renderAll() {
    renderSummary();
    renderSourceViewer();
    renderOverviewState();
    renderRequirements();
    renderTwoBuilders();
    renderBriefAndChecklist();
    renderQuestions();
    renderReplyState();
  }

  function renderSummary() {
    const a = state.analysis;
    const c = a ? a.counts.confirmed : 0;
    const u = a ? a.counts.unclear : 0;
    const m = a ? a.counts.missing : 0;

    document.getElementById('count-confirmed').textContent = String(c);
    document.getElementById('count-unclear').textContent = String(u);
    document.getElementById('count-missing').textContent = String(m);

    document.getElementById('nav-badge-reqs').textContent = String(c + u + m);
    document.getElementById('nav-badge-builders').textContent = String(state.interpretations.length);
    document.getElementById('nav-badge-questions').textContent = String(state.questions.length);
  }

  function renderOverviewState() {
    const ready = Boolean(state.analysis && !state.analysis.isEmpty);
    document.getElementById('quick-overview-empty').classList.toggle('hidden', ready);
    document.getElementById('quick-overview-ready').classList.toggle('hidden', !ready);
  }

  function renderSourceViewer() {
    const viewer = document.getElementById('source-viewer');
    const clearBtn = document.getElementById('btn-clear-highlight');
    clearNode(viewer);

    if (!state.analysis || state.analysis.isEmpty) {
      viewer.appendChild(el('span', 'empty-inline', 'Run an analysis to inspect exact supporting quotes here.'));
      clearBtn.classList.add('hidden');
      return;
    }

    const text = state.analysis.rawText;
    const hl = state.activeHighlight;

    if (hl && hl.start >= 0 && hl.end <= text.length && hl.start < hl.end) {
      clearBtn.classList.remove('hidden');
      viewer.appendChild(document.createTextNode(text.slice(0, hl.start)));
      const mark = el('mark', 'source-highlight', text.slice(hl.start, hl.end));
      mark.id = 'active-source-mark';
      viewer.appendChild(mark);
      viewer.appendChild(document.createTextNode(text.slice(hl.end)));
      mark.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else {
      clearBtn.classList.add('hidden');
      viewer.appendChild(document.createTextNode(text));
    }
  }

  function highlightRequirement(item) {
    if (typeof item.start !== 'number' || typeof item.end !== 'number') return;
    state.activeHighlight = { start: item.start, end: item.end, reqId: item.id };
    renderSourceViewer();
    renderRequirements();
  }

  function renderRequirements() {
    const hasData = Boolean(state.analysis && !state.analysis.isEmpty);
    document.getElementById('requirements-empty').classList.toggle('hidden', hasData);
    document.getElementById('requirements-content').classList.toggle('hidden', !hasData);
    if (!hasData) return;

    renderReqList('list-confirmed', state.analysis.confirmed, 'confirmed');
    renderReqList('list-unclear', state.analysis.unclear, 'unclear');
    renderReqList('list-missing', state.analysis.missing, 'missing');
  }

  function renderReqList(containerId, items, type) {
    const container = document.getElementById(containerId);
    clearNode(container);

    if (!items.length) {
      container.appendChild(el('div', 'req-item empty-inline', 'No items in this category.'));
      return;
    }

    items.forEach(function (item) {
      const isClickable = typeof item.start === 'number' && typeof item.end === 'number';
      const isSelected = state.activeHighlight && state.activeHighlight.reqId === item.id;
      const card = el('div', 'req-item' + (isClickable ? ' clickable' : '') + (isSelected ? ' selected-req' : ''));

      if (isClickable) {
        card.setAttribute('tabindex', '0');
        card.setAttribute('role', 'button');
        card.setAttribute('aria-label', item.label + '. Click to highlight source quote.');
        card.addEventListener('click', function () { highlightRequirement(item); });
        card.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            highlightRequirement(item);
          }
        });
      }

      const top = el('div', 'req-item-top');
      top.appendChild(el('span', 'req-label', item.label));
      const catMeta = BR.CATEGORIES[item.category];
      top.appendChild(el('span', 'req-category', catMeta ? catMeta.label : item.category));
      card.appendChild(top);

      if (item.quote) {
        card.appendChild(el('div', 'req-quote', 'Quote: "' + item.quote + '"'));
      }
      if (item.reason) {
        card.appendChild(el('div', 'req-reason', item.reason));
      }

      container.appendChild(card);
    });
  }

  function renderTwoBuilders() {
    const hasCards = Boolean(state.analysis && !state.analysis.isEmpty && state.interpretations.length > 0);
    document.getElementById('builders-empty').classList.toggle('hidden', hasCards);
    document.getElementById('builders-content').classList.toggle('hidden', !hasCards);

    const list = document.getElementById('builders-list');
    clearNode(list);
    if (!hasCards) return;

    state.interpretations.forEach(function (cardData) {
      const card = el('div', 'card');

      const header = el('div', 'builder-card-header');
      const titleWrap = el('div');
      titleWrap.appendChild(el('h3', '', cardData.title));
      titleWrap.appendChild(el('div', 'req-quote', 'Triggered by: "' + cardData.triggerQuote + '"'));
      header.appendChild(titleWrap);

      const impactBadge = el('span', 'status-badge badge-impact-' + cardData.impact.toLowerCase(), cardData.impact + ' Impact');
      header.appendChild(impactBadge);
      card.appendChild(header);

      card.appendChild(el('p', 'muted-text', cardData.ambiguityExplanation));
      card.appendChild(el('p', 'card-hint', 'Effort difference: ' + cardData.effortDifference));

      const cols = el('div', 'builder-columns');
      cols.appendChild(buildOptionColumn(cardData, 'A', cardData.builderA));
      cols.appendChild(buildOptionColumn(cardData, 'B', cardData.builderB));
      card.appendChild(cols);

      // Something Else option
      const customRow = el('div', 'custom-interp-box');
      const customBtn = el('button', 'btn btn-ghost btn-sm', 'Something Else…');
      customBtn.type = 'button';
      const customInput = el('input', 'text-input');
      customInput.type = 'text';
      customInput.placeholder = 'Describe your own proposed scope interpretation…';
      customInput.value = cardData.customNote || '';
      customInput.style.flex = '1';
      customInput.classList.toggle('hidden', cardData.selectedOption !== 'custom');

      const saveCustomBtn = el('button', 'btn btn-secondary btn-sm', 'Propose Custom');
      saveCustomBtn.type = 'button';
      saveCustomBtn.classList.toggle('hidden', cardData.selectedOption !== 'custom');

      customBtn.addEventListener('click', function () {
        cardData.selectedOption = 'custom';
        cardData.decisionStatus = 'proposed';
        renderTwoBuilders();
      });

      saveCustomBtn.addEventListener('click', function () {
        if (!customInput.value.trim()) {
          showToast('Enter a custom interpretation first.');
          return;
        }
        cardData.customNote = customInput.value.trim();
        cardData.decisionStatus = 'proposed';
        renderTwoBuilders();
        showToast('Custom option proposed for review.');
      });

      customRow.appendChild(customBtn);
      customRow.appendChild(customInput);
      customRow.appendChild(saveCustomBtn);
      card.appendChild(customRow);

      // Proposed decision banner (never silently confirmed)
      if (cardData.selectedOption) {
        const box = el('div', 'proposed-decision-box');
        const descText = cardData.selectedOption === 'A'
          ? 'Proposed: ' + cardData.builderA.label
          : cardData.selectedOption === 'B'
            ? 'Proposed: ' + cardData.builderB.label
            : 'Proposed (Custom): ' + (cardData.customNote || 'Pending note');

        const statusLabel = cardData.decisionStatus === 'accepted' ? ' [Confirmed in Brief]' : ' [Possibility — Needs Confirmation]';
        box.appendChild(el('span', 'req-label', descText + statusLabel));

        const btns = el('div', 'btn-group');
        if (cardData.decisionStatus !== 'accepted') {
          const confirmBtn = el('button', 'btn btn-accept btn-xs', 'Confirm into Brief');
          confirmBtn.type = 'button';
          confirmBtn.addEventListener('click', function () {
            confirmInterpretation(cardData);
          });
          btns.appendChild(confirmBtn);
        }
        const discardBtn = el('button', 'btn btn-ghost btn-xs', 'Clear Selection');
        discardBtn.type = 'button';
        discardBtn.addEventListener('click', function () {
          cardData.selectedOption = null;
          cardData.decisionStatus = 'unselected';
          state.acceptedDecisions = state.acceptedDecisions.filter(function (d) { return d.id !== cardData.id; });
          rebuildBriefFromState();
          renderTwoBuilders();
        });
        btns.appendChild(discardBtn);
        box.appendChild(btns);
        card.appendChild(box);
      }

      list.appendChild(card);
    });
  }

  function buildOptionColumn(cardData, optionKey, optionObj) {
    const col = el('div', 'builder-option' + (cardData.selectedOption === optionKey ? ' selected' : ''));
    const top = el('div');
    top.appendChild(el('h4', '', optionObj.label));
    top.appendChild(el('p', 'card-hint', optionObj.summary));
    const ul = el('ul');
    optionObj.bullets.forEach(function (b) {
      ul.appendChild(el('li', '', b));
    });
    top.appendChild(ul);
    col.appendChild(top);

    const btn = el('button', 'btn btn-secondary btn-sm', cardData.selectedOption === optionKey ? 'Selected (Proposed)' : 'Select Builder ' + optionKey);
    btn.type = 'button';
    btn.addEventListener('click', function () {
      cardData.selectedOption = optionKey;
      cardData.decisionStatus = 'proposed';
      renderTwoBuilders();
      showToast('Proposed Builder ' + optionKey + ' — confirm to add to brief.');
    });
    col.appendChild(btn);
    return col;
  }

  function confirmInterpretation(cardData) {
    let summary = '';
    let deliverables = [];
    if (cardData.selectedOption === 'A') {
      summary = cardData.builderA.label;
      deliverables = cardData.builderA.bullets.slice();
    } else if (cardData.selectedOption === 'B') {
      summary = cardData.builderB.label;
      deliverables = cardData.builderB.bullets.slice();
    } else {
      if (!cardData.customNote.trim()) {
        showToast('Please enter a custom note before confirming.');
        return;
      }
      summary = cardData.customNote.trim();
      deliverables = [summary];
    }

    cardData.decisionStatus = 'accepted';
    state.acceptedDecisions = state.acceptedDecisions.filter(function (d) { return d.id !== cardData.id; });
    state.acceptedDecisions.push({
      id: cardData.id,
      summary: summary,
      deliverables: deliverables
    });

    rebuildBriefFromState();
    renderTwoBuilders();
    showToast('Confirmed decision added to Project Brief.');
  }

  function rebuildBriefFromState() {
    if (!state.analysis) return;
    state.briefSections = BR.generateBrief(state.analysis, state.acceptedDecisions);
    const deliverables = BR.buildDeliverablesList(state.analysis, state.acceptedDecisions);
    state.checklistConfirmed = deliverables.confirmed;
    state.checklistProposed = deliverables.proposed;
    renderBriefAndChecklist();
  }

  function renderBriefAndChecklist() {
    const hasData = Boolean(state.analysis && !state.analysis.isEmpty);
    document.getElementById('brief-empty').classList.toggle('hidden', hasData);
    document.getElementById('brief-content').classList.toggle('hidden', !hasData);
    if (!hasData) return;

    const sectionsWrap = document.getElementById('brief-sections');
    clearNode(sectionsWrap);

    state.briefSections.forEach(function (sec) {
      const field = el('div', 'brief-field');
      const lbl = el('label', '', sec.title);
      lbl.setAttribute('for', 'brief-sec-' + sec.id);
      const ta = el('textarea', 'textarea-input');
      ta.id = 'brief-sec-' + sec.id;
      ta.rows = Math.min(6, Math.max(2, sec.content.split('\n').length));
      ta.value = sec.content;
      ta.addEventListener('input', function () {
        sec.content = ta.value;
      });
      field.appendChild(lbl);
      field.appendChild(ta);
      sectionsWrap.appendChild(field);
    });

    renderChecklist();
  }

  function renderChecklist() {
    const confUl = document.getElementById('checklist-confirmed');
    const propUl = document.getElementById('checklist-proposed');
    const propWrap = document.getElementById('checklist-proposed-wrap');
    clearNode(confUl);
    clearNode(propUl);

    if (!state.checklistConfirmed.length) {
      confUl.appendChild(el('li', 'checklist-item empty-inline', 'No confirmed deliverables yet. Add one above or confirm requirements.'));
    } else {
      state.checklistConfirmed.forEach(function (item) {
        const li = el('li', 'checklist-item' + (item.checked ? ' checked' : ''));
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = item.checked;
        cb.setAttribute('aria-label', 'Mark deliverable complete: ' + item.text);
        cb.addEventListener('change', function () {
          item.checked = cb.checked;
          renderChecklist();
        });

        const textSpan = el('span', 'checklist-text', item.text);

        const editBtn = el('button', 'btn btn-ghost btn-xs', 'Edit');
        editBtn.type = 'button';
        editBtn.addEventListener('click', function () {
          const updated = window.prompt('Edit deliverable:', item.text);
          if (updated !== null && updated.trim()) {
            item.text = updated.trim();
            renderChecklist();
          }
        });

        const delBtn = el('button', 'btn btn-ghost btn-xs', 'Remove');
        delBtn.type = 'button';
        delBtn.addEventListener('click', function () {
          state.checklistConfirmed = state.checklistConfirmed.filter(function (x) { return x.id !== item.id; });
          renderChecklist();
        });

        li.appendChild(cb);
        li.appendChild(textSpan);
        li.appendChild(editBtn);
        li.appendChild(delBtn);
        confUl.appendChild(li);
      });
    }

    if (state.checklistProposed.length) {
      propWrap.classList.remove('hidden');
      state.checklistProposed.forEach(function (item) {
        const li = el('li', 'checklist-item');
        li.appendChild(el('span', 'status-badge badge-unclear', 'Proposed'));
        li.appendChild(el('span', 'checklist-text', item.text));
        propUl.appendChild(li);
      });
    } else {
      propWrap.classList.add('hidden');
    }
  }

  function renderQuestions() {
    const hasData = Boolean(state.analysis && !state.analysis.isEmpty);
    document.getElementById('questions-empty').classList.toggle('hidden', hasData);
    document.getElementById('questions-content').classList.toggle('hidden', !hasData);
    if (!hasData) return;

    const list = document.getElementById('questions-list');
    clearNode(list);

    if (!state.questions.length) {
      list.appendChild(el('div', 'empty-state', 'No open questions — all key project details are confirmed.'));
      return;
    }

    state.questions.forEach(function (q, idx) {
      const card = el('div', 'question-card');
      const top = el('div', 'question-top');
      const badge = el('span', 'status-badge badge-impact-' + q.impact.toLowerCase(), q.impact + ' Priority');
      const copyBtn = el('button', 'btn btn-ghost btn-xs', 'Copy');
      copyBtn.type = 'button';
      copyBtn.addEventListener('click', function () {
        copyToClipboard(q.question, 'Question copied');
      });

      top.appendChild(badge);
      top.appendChild(copyBtn);
      card.appendChild(top);
      card.appendChild(el('div', 'question-text', (idx + 1) + '. ' + q.question));
      card.appendChild(el('div', 'card-hint', 'Why it matters: ' + q.reason));
      list.appendChild(card);
    });
  }

  function renderReplyState() {
    const hasBase = Boolean(state.analysis && !state.analysis.isEmpty);
    document.getElementById('reply-no-base').classList.toggle('hidden', hasBase);
    document.getElementById('reply-workspace').classList.toggle('hidden', !hasBase);
  }

  function runReplyAnalysis() {
    if (!state.analysis || state.analysis.isEmpty) return;
    const replyText = document.getElementById('reply-textarea').value;
    const errBox = document.getElementById('reply-error');

    if (!replyText || !replyText.trim()) {
      errBox.textContent = 'Please paste the client’s reply before analysing.';
      errBox.classList.remove('hidden');
      return;
    }

    errBox.classList.add('hidden');
    state.replyResult = BR.analyzeReply(state.analysis, replyText);
    renderReplyResults();
  }

  function renderReplyResults() {
    const res = state.replyResult;
    const wrap = document.getElementById('reply-results');
    if (!res || res.isEmpty) {
      wrap.classList.add('hidden');
      return;
    }
    wrap.classList.remove('hidden');

    const sugList = document.getElementById('reply-suggestions-list');
    clearNode(sugList);

    if (!res.suggestions.length) {
      sugList.appendChild(el('p', 'muted-text', 'No new brief updates detected from this reply.'));
    } else {
      res.suggestions.forEach(function (sug) {
        const card = el('div', 'suggestion-card' + (sug.kind === 'conflict' ? ' conflict' : ''));
        card.appendChild(el('div', 'req-label', sug.title));
        card.appendChild(el('div', 'req-reason', sug.detail));

        const actions = el('div', 'action-row');
        if (sug.status === 'pending') {
          const acceptBtn = el('button', 'btn btn-accept btn-xs', 'Accept Update');
          acceptBtn.type = 'button';
          acceptBtn.addEventListener('click', function () { applySuggestion(sug); });

          const rejectBtn = el('button', 'btn btn-reject btn-xs', 'Reject');
          rejectBtn.type = 'button';
          rejectBtn.addEventListener('click', function () {
            sug.status = 'rejected';
            renderReplyResults();
          });

          actions.appendChild(acceptBtn);
          actions.appendChild(rejectBtn);
        } else {
          actions.appendChild(el('span', 'status-badge ' + (sug.status === 'accepted' ? 'badge-confirmed' : 'badge-missing'),
            sug.status === 'accepted' ? 'Accepted' : 'Rejected'));
        }
        card.appendChild(actions);
        sugList.appendChild(card);
      });
    }

    renderMiniList('reply-newly-confirmed', res.newlyConfirmed.map(function (c) { return c.label; }), 'None detected');
    renderMiniList('reply-resolved', res.resolvedAmbiguities.map(function (r) {
      return r.unclearItem.label + ' → ' + r.resolvedBy.label;
    }), 'None resolved');
    renderMiniList('reply-conflicts', res.conflicts.map(function (c) { return c.reason; }), 'No conflicts');
    renderMiniList('reply-remaining-missing', res.remainingMissing.map(function (m) { return m.label; }), 'All missing items addressed');
  }

  function renderMiniList(id, items, emptyText) {
    const container = document.getElementById(id);
    clearNode(container);
    if (!items.length) {
      container.appendChild(el('p', 'empty-inline', emptyText));
      return;
    }
    const ul = el('ul', 'workflow-list');
    items.forEach(function (text) {
      ul.appendChild(el('li', '', text));
    });
    container.appendChild(ul);
  }

  function applySuggestion(sug) {
    if (!state.analysis || sug.status !== 'pending') return;

    if (sug.kind === 'conflict' && sug.replacesItemId) {
      state.analysis.confirmed = state.analysis.confirmed.filter(function (c) {
        return c.id !== sug.replacesItemId;
      });
    }
    if (sug.resolvesIds && sug.resolvesIds.length) {
      const idSet = new Set(sug.resolvesIds);
      state.analysis.unclear = state.analysis.unclear.filter(function (u) {
        return !idSet.has(u.id);
      });
    }

    // Remove matching missing category if now confirmed
    state.analysis.missing = state.analysis.missing.filter(function (m) {
      return m.category !== sug.newItem.category;
    });

    state.analysis.confirmed.push(sug.newItem);
    state.analysis.counts = {
      confirmed: state.analysis.confirmed.length,
      unclear: state.analysis.unclear.length,
      missing: state.analysis.missing.length
    };

    sug.status = 'accepted';
    state.interpretations = BR.generateInterpretations(state.analysis);
    state.questions = BR.generateQuestions(state.analysis);
    rebuildBriefFromState();
    renderSummary();
    renderRequirements();
    renderTwoBuilders();
    renderQuestions();
    renderReplyResults();
    showToast('Brief updated with accepted change');
  }

  // Initialization
  function init() {
    initTheme();

    // Populate example dropdown
    const exSelect = document.getElementById('example-select');
    BR.EXAMPLE_REQUESTS.forEach(function (ex) {
      const opt = document.createElement('option');
      opt.value = ex.id;
      opt.textContent = ex.title;
      exSelect.appendChild(opt);
    });

    exSelect.addEventListener('change', function () {
      const found = BR.EXAMPLE_REQUESTS.find(function (e) { return e.id === exSelect.value; });
      if (found) {
        document.getElementById('request-textarea').value = found.text;
        runAnalysis();
      }
    });

    // Populate sample reply dropdown
    const repSelect = document.getElementById('sample-reply-select');
    BR.SAMPLE_REPLIES.forEach(function (sr) {
      const opt = document.createElement('option');
      opt.value = sr.id;
      opt.textContent = sr.title;
      repSelect.appendChild(opt);
    });
    repSelect.addEventListener('change', function () {
      const found = BR.SAMPLE_REPLIES.find(function (r) { return r.id === repSelect.value; });
      if (found) {
        document.getElementById('reply-textarea').value = found.text;
      }
    });

    // Navigation clicks
    document.querySelectorAll('.nav-item').forEach(function (btn) {
      btn.addEventListener('click', function () {
        switchView(btn.getAttribute('data-view'));
      });
    });

    document.querySelectorAll('[data-jump]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        switchView(btn.getAttribute('data-jump'));
      });
    });

    // Mobile menu
    const mobileBtn = document.getElementById('mobile-menu-btn');
    mobileBtn.addEventListener('click', function () {
      const sidebar = document.getElementById('sidebar');
      const isOpen = sidebar.classList.toggle('open');
      mobileBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    });

    // Theme toggles
    document.getElementById('theme-toggle').addEventListener('click', toggleTheme);
    document.getElementById('theme-toggle-mobile').addEventListener('click', toggleTheme);

    // Request actions
    document.getElementById('btn-analyse').addEventListener('click', runAnalysis);
    document.getElementById('btn-clear').addEventListener('click', clearAll);
    document.getElementById('btn-try-example').addEventListener('click', function () {
      const ex = BR.EXAMPLE_REQUESTS[state.exampleIndex % BR.EXAMPLE_REQUESTS.length];
      state.exampleIndex += 1;
      document.getElementById('request-textarea').value = ex.text;
      exSelect.value = ex.id;
      runAnalysis();
    });

    document.getElementById('btn-clear-highlight').addEventListener('click', function () {
      state.activeHighlight = null;
      renderSourceViewer();
      renderRequirements();
    });

    // Brief & Checklist actions
    document.getElementById('btn-copy-brief').addEventListener('click', function () {
      copyToClipboard(BR.formatBriefAsText(state.briefSections), 'Project brief copied');
    });
    document.getElementById('btn-reset-brief').addEventListener('click', function () {
      rebuildBriefFromState();
      showToast('Brief regenerated from confirmed items');
    });
    document.getElementById('btn-copy-checklist').addEventListener('click', function () {
      copyToClipboard(BR.formatChecklistAsText(state.checklistConfirmed, state.checklistProposed), 'Checklist copied');
    });
    document.getElementById('btn-add-deliverable').addEventListener('click', function () {
      const input = document.getElementById('new-deliverable-input');
      const val = input.value.trim();
      if (!val) return;
      state.checklistConfirmed.push({
        id: 'del_user_' + Date.now(),
        text: val,
        checked: false,
        source: 'Manual entry'
      });
      input.value = '';
      renderChecklist();
    });

    // Questions copy
    document.getElementById('btn-copy-all-questions').addEventListener('click', function () {
      copyToClipboard(BR.formatQuestionsForCopy(state.questions), 'All questions copied');
    });

    // Reply actions
    document.getElementById('btn-analyse-reply').addEventListener('click', runReplyAnalysis);
    document.getElementById('btn-clear-reply').addEventListener('click', function () {
      document.getElementById('reply-textarea').value = '';
      document.getElementById('reply-results').classList.add('hidden');
      document.getElementById('reply-error').classList.add('hidden');
      state.replyResult = null;
    });

    renderAll();
  }

  document.addEventListener('DOMContentLoaded', init);
})(typeof window !== 'undefined' ? window : this);
