import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  Columns2,
  Cloud,
  Download,
  FileText,
  HelpCircle,
  Layers,
  Menu,
  MessageSquareReply,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X
} from 'lucide-react';
import BR from './lib/engine.js';
import { isConfigured, saveBrief } from './lib/supabase.js';
import { ScopeModel3D } from './components/ScopeModel3D.jsx';
import { SpringCounter } from './components/SpringCounter.jsx';
import { WavePhrase } from './components/WavePhrase.jsx';
import { CloudModal } from './components/CloudModal.jsx';

const NAV_ITEMS = [
  { id: 'new-analysis', label: 'New Analysis', icon: Plus },
  { id: 'requirements', label: 'Requirements', icon: CheckCircle2, badgeKey: 'reqs' },
  { id: 'two-builders', label: 'Two-Builders View', icon: Columns2, badgeKey: 'builders' },
  { id: 'project-brief', label: 'Project Brief', icon: FileText },
  { id: 'client-questions', label: 'Client Questions', icon: HelpCircle, badgeKey: 'questions' },
  { id: 'client-reply', label: 'Client Reply', icon: MessageSquareReply }
];

const VIEW_META = {
  'new-analysis': { title: 'New Analysis', subtitle: 'Paste a client request to uncover confirmed facts, ambiguities, and missing decisions.' },
  'requirements': { title: 'Requirements Breakdown', subtitle: 'Click any Confirmed or Unclear card to highlight its quote and pulse its 3D sphere.' },
  'two-builders': { title: 'Two-Builders View', subtitle: 'Compare realistic developer interpretations before writing a line of code.' },
  'project-brief': { title: 'Project Brief & Deliverables', subtitle: 'Edit the structured brief, check off deliverables, or save to Supabase.' },
  'client-questions': { title: 'Prioritised Client Questions', subtitle: 'Copy targeted questions ranked by impact on scope, effort, and timeline.' },
  'client-reply': { title: 'Client Reply Analyser', subtitle: 'Review newly confirmed items and conflicts before updating your brief.' }
};

const QUICK_PHRASES = [
  { id: 'vague', label: 'Build a modern website quickly', text: 'Build a modern website quickly.' },
  { id: 'negation', label: 'E-commerce, no online payments', text: 'I need an e-commerce website, but no online payments.' },
  { id: 'uncertain', label: 'Maybe add a blog if budget allows', text: 'Maybe add a blog if the budget allows.' },
  { id: 'clear', label: '5-page portfolio within 10 days', text: 'Create a five-page portfolio website with a contact form within 10 days.' }
];

const RING_CIRC = 2 * Math.PI * 34;

export default function App() {
  const [showIntro, setShowIntro] = useState(true);
  const [activeView, setActiveView] = useState('new-analysis');
  const [hoveredNav, setHoveredNav] = useState(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Request & analysis state
  const [rawInput, setRawInput] = useState('');
  const [inputError, setInputError] = useState('');
  const [liveMode, setLiveMode] = useState(true);
  const [analysis, setAnalysis] = useState(null);
  const [interpretations, setInterpretations] = useState([]);
  const [acceptedDecisions, setAcceptedDecisions] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [briefSections, setBriefSections] = useState([]);
  const [checklistConfirmed, setChecklistConfirmed] = useState([]);
  const [checklistProposed, setChecklistProposed] = useState([]);
  const [newDeliverable, setNewDeliverable] = useState('');

  // Requirements filter & highlight
  const [reqFilter, setReqFilter] = useState('all');
  const [reqSearch, setReqSearch] = useState('');
  const [activeHighlight, setActiveHighlight] = useState(null);
  const [active3DTier, setActive3DTier] = useState(null);
  const [pulseKey, setPulseKey] = useState(1);

  // Hero interactive phrase state
  const [activePhraseId, setActivePhraseId] = useState('vague');
  const [waveKey, setWaveKey] = useState(1);

  // Client reply state
  const [replyText, setReplyText] = useState('');
  const [replyError, setReplyError] = useState('');
  const [replyResult, setReplyResult] = useState(null);

  // Cloud & UI state
  const [cloudOpen, setCloudOpen] = useState(false);
  const [cloudReady, setCloudReady] = useState(isConfigured());
  const [toast, setToast] = useState('');

  const workspaceRef = useRef(null);
  const textareaRef = useRef(null);
  const toastTimerRef = useRef(null);

  function showToast(msg) {
    setToast(msg);
    clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(''), 2600);
  }

  // Logo intro splash timeout
  useEffect(() => {
    const t = setTimeout(() => setShowIntro(false), 1100);
    return () => clearTimeout(t);
  }, []);

  // Pre-seed the 3D scene with the first quick phrase immediately
  useEffect(() => {
    const first = QUICK_PHRASES[0];
    setRawInput(first.text);
    const res = BR.analyzeRequest(first.text);
    setAnalysis(res);
    setInterpretations(BR.generateInterpretations(res));
    setQuestions(BR.generateQuestions(res));
    setBriefSections(BR.generateBrief(res, []));
    const deliv = BR.buildDeliverablesList(res, []);
    setChecklistConfirmed(deliv.confirmed);
    setChecklistProposed(deliv.proposed);
  }, []);

  function runPipeline(text, { jumpToReqs = false, toastMsg = '' } = {}) {
    if (!text || !text.trim()) {
      setInputError('Please enter or paste a client project request first.');
      return;
    }
    setInputError('');
    const res = BR.analyzeRequest(text);
    setAnalysis(res);
    setInterpretations(BR.generateInterpretations(res));
    setAcceptedDecisions([]);
    setQuestions(BR.generateQuestions(res));
    setBriefSections(BR.generateBrief(res, []));
    const deliv = BR.buildDeliverablesList(res, []);
    setChecklistConfirmed(deliv.confirmed);
    setChecklistProposed(deliv.proposed);
    setReplyResult(null);
    setActiveHighlight(null);
    setPulseKey((k) => k + 1);
    if (jumpToReqs) setActiveView('requirements');
    if (toastMsg) showToast(toastMsg);
  }

  function handlePhraseClick(phrase) {
    setActivePhraseId(phrase.id);
    setWaveKey((k) => k + 1);
    setRawInput(phrase.text);
    setActive3DTier(phrase.id === 'clear' ? 'confirmed' : phrase.id === 'vague' ? 'unclear' : null);
    runPipeline(phrase.text, { jumpToReqs: false });
  }

  // Debounced live analysis while typing
  useEffect(() => {
    if (!liveMode || !rawInput.trim() || rawInput.trim().length < 12) return;
    const t = setTimeout(() => {
      const res = BR.analyzeRequest(rawInput);
      setAnalysis(res);
      setInterpretations(BR.generateInterpretations(res));
      setQuestions(BR.generateQuestions(res));
      setBriefSections(BR.generateBrief(res, acceptedDecisions));
      const deliv = BR.buildDeliverablesList(res, acceptedDecisions);
      setChecklistConfirmed(deliv.confirmed);
      setChecklistProposed(deliv.proposed);
    }, 450);
    return () => clearTimeout(t);
  }, [rawInput, liveMode]); // eslint-disable-line react-hooks/exhaustive-deps

  const counts = analysis ? analysis.counts : { confirmed: 0, unclear: 0, missing: 0 };
  const totalReqs = counts.confirmed + counts.unclear + counts.missing;
  const clarityScore = totalReqs ? Math.round(((counts.confirmed + counts.unclear * 0.35) / totalReqs) * 100) : 0;
  const clarityOffset = RING_CIRC * (1 - clarityScore / 100);
  const clarityColor = clarityScore >= 70 ? 'var(--emerald)' : clarityScore >= 40 ? 'var(--amber)' : 'var(--coral)';
  const clarityStatus = !totalReqs ? 'Waiting' : clarityScore >= 70 ? 'Ready' : clarityScore >= 40 ? 'Gaps' : 'Vague';

  const activePhraseObj = QUICK_PHRASES.find((p) => p.id === activePhraseId) || QUICK_PHRASES[0];

  function copyText(str, msg) {
    if (!str) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(str).then(() => showToast(msg));
    } else {
      showToast(msg);
    }
  }

  function handleDownloadMd() {
    if (!briefSections.length) return;
    const lines = ['# BriefReady — Project Brief', ''];
    briefSections.forEach((s) => {
      lines.push(`## ${s.title}`, s.content.trim() || 'To be confirmed.', '');
    });
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'project-brief.md';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Downloaded project-brief.md');
  }

  async function handleSaveCloud() {
    if (!cloudReady) {
      setCloudOpen(true);
      showToast('Connect Supabase first.');
      return;
    }
    if (!rawInput.trim()) {
      showToast('Analyse a request before saving.');
      return;
    }
    const title = rawInput.split(/[\n.!?]/)[0].slice(0, 60) || 'Untitled Project Brief';
    try {
      await saveBrief({
        title,
        originalRequest: rawInput.trim(),
        confirmedCount: counts.confirmed,
        unclearCount: counts.unclear,
        missingCount: counts.missing,
        clarityScore,
        briefSections,
        checklistConfirmed,
        checklistProposed,
        acceptedDecisions
      });
      showToast('Saved to Supabase');
    } catch (err) {
      showToast(`Save failed: ${err.message}`);
    }
  }

  function handleSelectInterpretation(card, optionKey) {
    setInterpretations((prev) =>
      prev.map((c) => (c.id === card.id ? { ...c, selectedOption: optionKey, decisionStatus: 'proposed' } : c))
    );
    showToast(`Proposed Builder ${optionKey} — confirm to add to brief`);
  }

  function handleConfirmInterpretation(card) {
    const chosen = card.selectedOption === 'A' ? card.builderA : card.builderB;
    if (!chosen) return;
    const nextDecisions = [
      ...acceptedDecisions.filter((d) => d.id !== card.id),
      { id: card.id, summary: chosen.label, deliverables: chosen.bullets.slice() }
    ];
    setAcceptedDecisions(nextDecisions);
    setInterpretations((prev) =>
      prev.map((c) => (c.id === card.id ? { ...c, decisionStatus: 'accepted' } : c))
    );
    setBriefSections(BR.generateBrief(analysis, nextDecisions));
    const deliv = BR.buildDeliverablesList(analysis, nextDecisions);
    setChecklistConfirmed(deliv.confirmed);
    setChecklistProposed(deliv.proposed);
    showToast('Confirmed decision added to brief');
  }

  function handleAnalyseReply() {
    if (!analysis || analysis.isEmpty) return;
    if (!replyText.trim()) {
      setReplyError('Paste a client follow-up reply first.');
      return;
    }
    setReplyError('');
    setReplyResult(BR.analyzeReply(analysis, replyText));
  }

  function handleApplySuggestion(sug, accept) {
    if (!accept) {
      setReplyResult((prev) => ({
        ...prev,
        suggestions: prev.suggestions.map((s) => (s.id === sug.id ? { ...s, status: 'rejected' } : s))
      }));
      return;
    }
    const nextConfirmed = analysis.confirmed
      .filter((c) => !(sug.kind === 'conflict' && c.id === sug.replacesItemId))
      .concat([sug.newItem]);
    const nextUnclear = analysis.unclear.filter((u) => !(sug.resolvesIds || []).includes(u.id));
    const nextMissing = analysis.missing.filter((m) => m.category !== sug.newItem.category);
    const updatedAnalysis = {
      ...analysis,
      confirmed: nextConfirmed,
      unclear: nextUnclear,
      missing: nextMissing,
      counts: { confirmed: nextConfirmed.length, unclear: nextUnclear.length, missing: nextMissing.length }
    };
    setAnalysis(updatedAnalysis);
    setInterpretations(BR.generateInterpretations(updatedAnalysis));
    setQuestions(BR.generateQuestions(updatedAnalysis));
    setBriefSections(BR.generateBrief(updatedAnalysis, acceptedDecisions));
    const deliv = BR.buildDeliverablesList(updatedAnalysis, acceptedDecisions);
    setChecklistConfirmed(deliv.confirmed);
    setChecklistProposed(deliv.proposed);
    setPulseKey((k) => k + 1);
    setReplyResult((prev) => ({
      ...prev,
      suggestions: prev.suggestions.map((s) => (s.id === sug.id ? { ...s, status: 'accepted' } : s))
    }));
    showToast('Update accepted into brief');
  }

  const badges = {
    reqs: totalReqs,
    builders: interpretations.length,
    questions: questions.length
  };

  const filteredGroups = useMemo(() => {
    if (!analysis) return [];
    const q = reqSearch.trim().toLowerCase();
    return ['confirmed', 'unclear', 'missing']
      .filter((st) => reqFilter === 'all' || reqFilter === st)
      .map((st) => ({
        status: st,
        items: (analysis[st] || []).filter((item) =>
          !q ||
          item.label.toLowerCase().includes(q) ||
          (item.quote && item.quote.toLowerCase().includes(q)) ||
          (item.reason && item.reason.toLowerCase().includes(q))
        )
      }));
  }, [analysis, reqFilter, reqSearch]);

  const meta = VIEW_META[activeView] || VIEW_META['new-analysis'];

  return (
    <>
      <div className="bg-aurora" aria-hidden="true" />

      {/* Clean Logo Intro Splash */}
      <AnimatePresence>
        {showIntro && (
          <motion.div
            className="intro-splash"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.45, ease: 'easeOut' } }}
          >
            <motion.div
              className="intro-logo-wrap"
              initial={{ opacity: 0, scale: 0.86, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 210, damping: 20 }}
            >
              <div className="intro-mark">
                <Layers size={30} />
              </div>
              <div className="intro-wordmark">BriefReady</div>
              <div className="intro-sub">Assembling 3D Scope Model…</div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Sticky Glass Header */}
      <header className="site-header">
        <div className="header-inner">
          <a href="#workspace" className="brand-lockup">
            <span className="brand-mark"><Layers size={16} /></span>
            <span className="brand-name">BriefReady</span>
            <span className="brand-sep" aria-hidden="true" />
            <span className="brand-tagline">See the gap before you build it</span>
          </a>

          <div className="header-right">
            <button type="button" className="btn btn-glass btn-sm" onClick={() => setCloudOpen(true)}>
              <span className={`dot-indicator ${cloudReady ? 'dot-emerald' : 'dot-muted'}`} />
              <Cloud size={14} />
              <span>{cloudReady ? 'Cloud Ready' : 'Supabase'}</span>
            </button>
            <button
              type="button"
              className="btn btn-glass btn-sm mobile-menu-btn"
              onClick={() => setMobileOpen((o) => !o)}
              aria-label="Toggle navigation"
            >
              {mobileOpen ? <X size={16} /> : <Menu size={16} />}
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section with Interactive 3D Glass Plates Model */}
      <section className="hero-section">
        <div className="hero-grid">
          <motion.div
            className="glass-card hero-copy-card"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          >
            <div>
              <div className="hero-kicker">
                <Sparkles size={13} />
                <span>Interactive 3D Requirement Intelligence</span>
              </div>
              <h1 className="hero-title">
                See the <span className="title-accent">gap</span> before you build it.
              </h1>
              <p className="hero-lead">
                Convert vague client messages into quote-backed requirements, side-by-side Two-Builders interpretations, and editable project briefs — visualized live across three glossy 3D scope tiers.
              </p>
              <div className="hero-actions">
                <button
                  type="button"
                  className="btn btn-primary btn-lg"
                  onClick={() => {
                    workspaceRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    setTimeout(() => textareaRef.current?.focus({ preventScroll: true }), 420);
                  }}
                >
                  Open Workspace <ArrowRight size={16} />
                </button>
                <button
                  type="button"
                  className="btn btn-glass btn-lg"
                  onClick={() => {
                    const ex = BR.EXAMPLE_REQUESTS[0];
                    setRawInput(ex.text);
                    runPipeline(ex.text, { jumpToReqs: true, toastMsg: 'Loaded example brief' });
                    workspaceRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                >
                  Load Example Brief
                </button>
              </div>
            </div>

            {/* Try a Phrase Wave Parser */}
            <div className="phrase-tester">
              <div className="phrase-tester-head">
                <span className="phrase-tester-label">Try a Phrase</span>
                <span className="phrase-tester-hint">Updates 3D glass plates &amp; spheres live</span>
              </div>

              <div className="phrase-chips">
                {QUICK_PHRASES.map((phrase) => (
                  <button
                    key={phrase.id}
                    type="button"
                    className={`phrase-chip ${activePhraseId === phrase.id ? 'active' : ''}`}
                    onClick={() => handlePhraseClick(phrase)}
                  >
                    {phrase.label}
                  </button>
                ))}
              </div>

              <WavePhrase text={activePhraseObj.text} triggerKey={waveKey} />

              <div className="live-trio">
                <div className="trio-pill trio-confirmed">
                  <span>Confirmed</span>
                  <span className="trio-num"><SpringCounter value={counts.confirmed} /></span>
                </div>
                <div className="trio-pill trio-unclear">
                  <span>Unclear</span>
                  <span className="trio-num"><SpringCounter value={counts.unclear} /></span>
                </div>
                <div className="trio-pill trio-missing">
                  <span>Missing</span>
                  <span className="trio-num"><SpringCounter value={counts.missing} /></span>
                </div>
              </div>
            </div>
          </motion.div>

          {/* High-Fidelity React Three Fiber 3D Scope Model */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
          >
            <ScopeModel3D counts={counts} activeTier={active3DTier} pulseKey={pulseKey} />
          </motion.div>
        </div>
      </section>

      {/* Main Dashboard Shell */}
      <div className="dashboard-shell" id="workspace" ref={workspaceRef}>
        {/* Responsive Sidebar with Fluid Sliding Highlight */}
        <aside className={`glass-card sidebar ${mobileOpen ? 'open' : ''}`} aria-label="Workspace navigation">
          <div>
            <div className="sidebar-label">Workflow</div>
            <nav className="nav-stack" onMouseLeave={() => setHoveredNav(null)}>
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeView === item.id;
                const isHovered = hoveredNav === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`nav-btn ${isActive ? 'active' : ''}`}
                    onMouseEnter={() => setHoveredNav(item.id)}
                    onClick={() => {
                      setActiveView(item.id);
                      setMobileOpen(false);
                    }}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="sidebarActivePill"
                        className="nav-pill-bg nav-pill-active"
                        transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                      />
                    )}
                    {isHovered && !isActive && (
                      <motion.span
                        layoutId="sidebarHoverPill"
                        className="nav-pill-bg nav-pill-hover"
                        transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                      />
                    )}
                    <span className="nav-btn-content">
                      <Icon size={15} />
                      <span>{item.label}</span>
                    </span>
                    {item.badgeKey && <span className="nav-badge">{badges[item.badgeKey]}</span>}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="clarity-box">
            <div className="clarity-head">
              <span className="clarity-title">Scope Clarity</span>
              <span className="clarity-pct">{totalReqs ? `${clarityScore}%` : '—'}</span>
            </div>
            <div className="clarity-ring-wrap">
              <svg width="84" height="84" viewBox="0 0 84 84" style={{ transform: 'rotate(-90deg)' }}>
                <circle cx="42" cy="42" r="34" fill="none" stroke="rgba(148,163,184,0.16)" strokeWidth="7" />
                <motion.circle
                  cx="42"
                  cy="42"
                  r="34"
                  fill="none"
                  stroke={clarityColor}
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={RING_CIRC}
                  animate={{ strokeDashoffset: totalReqs ? clarityOffset : RING_CIRC }}
                  transition={{ type: 'spring', stiffness: 120, damping: 20 }}
                />
              </svg>
              <div className="clarity-ring-text">{clarityStatus}</div>
            </div>
            <p className="clarity-caption">
              {clarityScore >= 70
                ? 'Ready for development kickoff.'
                : clarityScore >= 40
                  ? 'Clarify open questions before coding.'
                  : 'High ambiguity — review gaps first.'}
            </p>
          </div>
        </aside>

        {/* Main Column */}
        <main className="main-col">
          <div className="glass-card view-topbar">
            <div>
              <h2 className="view-title">{meta.title}</h2>
              <p className="view-subtitle">{meta.subtitle}</p>
            </div>
            <div className="status-pills-row">
              <span className="status-pill pill-confirmed">
                <span className="dot-indicator dot-emerald" /> <SpringCounter value={counts.confirmed} /> Confirmed
              </span>
              <span className="status-pill pill-unclear">
                <span className="dot-indicator dot-amber" /> <SpringCounter value={counts.unclear} /> Unclear
              </span>
              <span className="status-pill pill-missing">
                <span className="dot-indicator dot-coral" /> <SpringCounter value={counts.missing} /> Missing
              </span>
            </div>
          </div>

          <div className="workspace-split">
            {/* Persistent Original Request + Source Quote Inspector */}
            <section className="glass-card panel" aria-label="Original client request">
              <div className="panel-head">
                <div>
                  <h3 className="panel-title">Original Client Request</h3>
                  <p className="panel-hint">Exact source text remains visible across every view.</p>
                </div>
                <div className="btn-group">
                  <button
                    type="button"
                    className="btn btn-glass btn-xs"
                    onClick={() => {
                      const ex = BR.EXAMPLE_REQUESTS[Math.floor(Math.random() * BR.EXAMPLE_REQUESTS.length)];
                      setRawInput(ex.text);
                      runPipeline(ex.text, { toastMsg: `Loaded: ${ex.title}` });
                    }}
                  >
                    Try Example
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-xs"
                    onClick={() => {
                      setRawInput('');
                      setAnalysis(null);
                      setInterpretations([]);
                      setQuestions([]);
                      setBriefSections([]);
                      setChecklistConfirmed([]);
                      setChecklistProposed([]);
                      setActiveHighlight(null);
                      setReplyResult(null);
                    }}
                  >
                    Clear
                  </button>
                </div>
              </div>

              <label htmlFor="example-pick" className="sr-only">Choose example request</label>
              <select
                id="example-pick"
                className="select-input"
                style={{ marginBottom: 10 }}
                defaultValue=""
                onChange={(e) => {
                  const found = BR.EXAMPLE_REQUESTS.find((x) => x.id === e.target.value);
                  if (found) {
                    setRawInput(found.text);
                    runPipeline(found.text, { toastMsg: `Loaded: ${found.title}` });
                  }
                }}
              >
                <option value="">Load an example request…</option>
                {BR.EXAMPLE_REQUESTS.map((ex) => (
                  <option key={ex.id} value={ex.id}>{ex.title}</option>
                ))}
              </select>

              <label htmlFor="request-input" className="sr-only">Client project request</label>
              <textarea
                id="request-input"
                ref={textareaRef}
                className="textarea-input"
                rows={7}
                value={rawInput}
                onChange={(e) => setRawInput(e.target.value)}
                placeholder="Paste a client email, message, or brief…"
              />

              <div className="meta-row">
                <span>
                  {rawInput.trim() ? rawInput.trim().split(/\s+/).length : 0} words · {rawInput.length} chars
                </span>
                <label className="toggle-label">
                  <input type="checkbox" checked={liveMode} onChange={(e) => setLiveMode(e.target.checked)} />
                  Live 3D sync
                </label>
              </div>

              {inputError && <div className="error-box">{inputError}</div>}

              <button
                type="button"
                className="btn btn-primary"
                onClick={() => runPipeline(rawInput, { jumpToReqs: true, toastMsg: 'Analysis updated' })}
              >
                Analyse Request <ArrowRight size={14} />
              </button>

              <div className="inspector-wrap">
                <div className="panel-head" style={{ marginBottom: 8 }}>
                  <span className="panel-title" style={{ fontSize: 13 }}>Source Quote Inspector</span>
                  {activeHighlight && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-xs"
                      onClick={() => { setActiveHighlight(null); setActive3DTier(null); }}
                    >
                      Clear highlight
                    </button>
                  )}
                </div>
                <div className="source-viewer" aria-label="Original request with quote highlighting">
                  {!analysis || analysis.isEmpty ? (
                    <span className="panel-hint">Run an analysis to inspect exact supporting quotes.</span>
                  ) : activeHighlight && activeHighlight.start >= 0 && activeHighlight.end <= analysis.rawText.length ? (
                    <>
                      {analysis.rawText.slice(0, activeHighlight.start)}
                      <mark className={activeHighlight.status === 'confirmed' ? 'hl-emerald' : 'hl-amber'}>
                        {analysis.rawText.slice(activeHighlight.start, activeHighlight.end)}
                      </mark>
                      {analysis.rawText.slice(activeHighlight.end)}
                    </>
                  ) : (
                    analysis.rawText
                  )}
                </div>
              </div>
            </section>

            {/* Right Dynamic View with Smooth Framer Motion Transitions */}
            <section className="glass-card panel" aria-live="polite">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeView}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                >
                  {activeView === 'new-analysis' && (
                    <div>
                      <div className="panel-head">
                        <div>
                          <h3 className="panel-title">Analysis Overview</h3>
                          <p className="panel-hint">Jump to any workflow stage to inspect gaps and ship a crystal-clear brief.</p>
                        </div>
                      </div>
                      <div className="jump-grid">
                        <button type="button" className="jump-card" onClick={() => setActiveView('requirements')}>
                          <span className="panel-title">Requirements</span>
                          <span className="panel-hint">Click items to highlight quotes &amp; pulse 3D spheres.</span>
                        </button>
                        <button type="button" className="jump-card" onClick={() => setActiveView('two-builders')}>
                          <span className="panel-title">Two-Builders View</span>
                          <span className="panel-hint">Compare Builder A vs. Builder B interpretations.</span>
                        </button>
                        <button type="button" className="jump-card" onClick={() => setActiveView('project-brief')}>
                          <span className="panel-title">Project Brief</span>
                          <span className="panel-hint">Edit sections, manage deliverables, save to Supabase.</span>
                        </button>
                        <button type="button" className="jump-card" onClick={() => setActiveView('client-questions')}>
                          <span className="panel-title">Client Questions</span>
                          <span className="panel-hint">Copy priority-ranked clarification questions.</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {activeView === 'requirements' && (
                    !analysis || analysis.isEmpty ? (
                      <div className="empty-box"><h3>No analysis yet</h3><p>Paste a client request on the left to inspect classified items.</p></div>
                    ) : (
                      <div>
                        <div className="filter-bar">
                          <div className="filter-tabs">
                            {['all', 'confirmed', 'unclear', 'missing'].map((f) => (
                              <button
                                key={f}
                                type="button"
                                className={`filter-tab ${reqFilter === f ? 'active' : ''}`}
                                onClick={() => setReqFilter(f)}
                              >
                                {f.charAt(0).toUpperCase() + f.slice(1)}
                              </button>
                            ))}
                          </div>
                          <div style={{ position: 'relative', minWidth: 180 }}>
                            <Search size={13} style={{ position: 'absolute', left: 9, top: 10, color: 'var(--text-muted)' }} />
                            <input
                              type="search"
                              className="text-input"
                              style={{ paddingLeft: 28, paddingTop: 6, paddingBottom: 6, fontSize: 12.5 }}
                              placeholder="Search findings…"
                              value={reqSearch}
                              onChange={(e) => setReqSearch(e.target.value)}
                            />
                          </div>
                        </div>

                        {filteredGroups.map((grp) => (
                          <div key={grp.status} className="req-section">
                            <h4 className={`req-section-title ${grp.status === 'confirmed' ? 'title-emerald' : grp.status === 'unclear' ? 'title-amber' : 'title-coral'}`}>
                              <span className={`dot-indicator ${grp.status === 'confirmed' ? 'dot-emerald' : grp.status === 'unclear' ? 'dot-amber' : 'dot-coral'}`} />
                              {grp.status} ({grp.items.length})
                            </h4>
                            <div className="cards-stack">
                              {grp.items.length === 0 ? (
                                <p className="panel-hint">No items match.</p>
                              ) : (
                                grp.items.map((item) => {
                                  const clickable = typeof item.start === 'number' && typeof item.end === 'number';
                                  const selected = activeHighlight?.id === item.id;
                                  return (
                                    <div
                                      key={item.id}
                                      className={`req-card card-${grp.status} ${clickable ? 'clickable' : ''} ${selected ? 'selected' : ''}`}
                                      onClick={() => {
                                        if (!clickable) return;
                                        setActiveHighlight({ id: item.id, start: item.start, end: item.end, status: grp.status });
                                        setActive3DTier(grp.status);
                                        setPulseKey((k) => k + 1);
                                      }}
                                    >
                                      <div className="req-card-top">
                                        <span className="req-label">{item.label}</span>
                                        <span className="req-cat">{BR.CATEGORIES[item.category]?.label || item.category}</span>
                                      </div>
                                      {item.quote && <div className="req-quote">“{item.quote}”</div>}
                                      {item.reason && <p className="req-reason">{item.reason}</p>}
                                    </div>
                                  );
                                })
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )
                  )}

                  {activeView === 'two-builders' && (
                    interpretations.length === 0 ? (
                      <div className="empty-box"><h3>No major scope ambiguities</h3><p>Try a vague request like “Build a modern website for my clothing business.”</p></div>
                    ) : (
                      <div className="cards-stack">
                        {interpretations.map((card) => (
                          <div key={card.id} className="req-card">
                            <div className="req-card-top">
                              <span className="req-label">{card.title}</span>
                              <span className="status-pill pill-missing">{card.impact} Impact</span>
                            </div>
                            <div className="req-quote">Triggered by: “{card.triggerQuote}”</div>
                            <p className="req-reason">{card.ambiguityExplanation} · Effort: {card.effortDifference}</p>
                            <div className="builders-grid">
                              {['A', 'B'].map((side) => {
                                const opt = side === 'A' ? card.builderA : card.builderB;
                                return (
                                  <div key={side} className={`builder-opt ${card.selectedOption === side ? 'selected' : ''}`}>
                                    <div>
                                      <h4>{opt.label}</h4>
                                      <p className="panel-hint">{opt.summary}</p>
                                      <ul>{opt.bullets.map((b, i) => <li key={i}>{b}</li>)}</ul>
                                    </div>
                                    <button type="button" className="btn btn-glass btn-sm" onClick={() => handleSelectInterpretation(card, side)}>
                                      {card.selectedOption === side ? `Selected (Proposed)` : `Select Builder ${side}`}
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                            {card.selectedOption && (
                              <div className="proposed-bar">
                                <span style={{ fontSize: 12.5, fontWeight: 600 }}>
                                  {card.decisionStatus === 'accepted' ? 'Confirmed in Brief' : 'Proposed — Needs Confirmation'}
                                </span>
                                {card.decisionStatus !== 'accepted' && (
                                  <button type="button" className="btn btn-emerald btn-xs" onClick={() => handleConfirmInterpretation(card)}>
                                    Confirm into Brief
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )
                  )}

                  {activeView === 'project-brief' && (
                    !briefSections.length ? (
                      <div className="empty-box"><h3>No brief generated yet</h3><p>Analyse a request first.</p></div>
                    ) : (
                      <div>
                        <div className="panel-head">
                          <div>
                            <h3 className="panel-title">Editable Project Brief</h3>
                            <p className="panel-hint">Unresolved fields remain “To be confirmed.”</p>
                          </div>
                          <div className="btn-group">
                            <button type="button" className="btn btn-glass btn-xs" onClick={handleSaveCloud}>
                              <Cloud size={13} /> Save to Cloud
                            </button>
                            <button type="button" className="btn btn-glass btn-xs" onClick={handleDownloadMd}>
                              <Download size={13} /> .md
                            </button>
                            <button
                              type="button"
                              className="btn btn-primary btn-xs"
                              onClick={() => copyText(BR.formatBriefAsText(briefSections), 'Brief copied')}
                            >
                              Copy Brief
                            </button>
                          </div>
                        </div>

                        {briefSections.map((sec, idx) => (
                          <div key={sec.id} className="brief-field">
                            <label htmlFor={`brief-${sec.id}`}>{sec.title}</label>
                            <textarea
                              id={`brief-${sec.id}`}
                              className="textarea-input"
                              rows={Math.min(5, Math.max(2, sec.content.split('\n').length))}
                              value={sec.content}
                              onChange={(e) => {
                                const val = e.target.value;
                                setBriefSections((prev) => prev.map((s, i) => (i === idx ? { ...s, content: val } : s)));
                              }}
                            />
                          </div>
                        ))}

                        <div className="panel-head" style={{ marginTop: 18 }}>
                          <h3 className="panel-title">Deliverables Checklist</h3>
                          <button
                            type="button"
                            className="btn btn-glass btn-xs"
                            onClick={() => copyText(BR.formatChecklistAsText(checklistConfirmed, checklistProposed), 'Checklist copied')}
                          >
                            Copy Checklist
                          </button>
                        </div>

                        <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
                          <input
                            type="text"
                            className="text-input"
                            placeholder="Add confirmed deliverable…"
                            value={newDeliverable}
                            onChange={(e) => setNewDeliverable(e.target.value)}
                          />
                          <button
                            type="button"
                            className="btn btn-glass btn-sm"
                            onClick={() => {
                              if (!newDeliverable.trim()) return;
                              setChecklistConfirmed((p) => [...p, { id: `d_${Date.now()}`, text: newDeliverable.trim(), checked: false }]);
                              setNewDeliverable('');
                            }}
                          >
                            Add
                          </button>
                        </div>

                        <div className="cards-stack">
                          {checklistConfirmed.map((item) => (
                            <div key={item.id} className={`checklist-item ${item.checked ? 'done' : ''}`}>
                              <input
                                type="checkbox"
                                checked={item.checked}
                                onChange={() =>
                                  setChecklistConfirmed((p) => p.map((x) => (x.id === item.id ? { ...x, checked: !x.checked } : x)))
                                }
                              />
                              <span style={{ flex: 1, fontSize: 13 }}>{item.text}</span>
                              <button
                                type="button"
                                className="btn btn-ghost btn-xs"
                                aria-label="Remove deliverable"
                                onClick={() => setChecklistConfirmed((p) => p.filter((x) => x.id !== item.id))}
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )
                  )}

                  {activeView === 'client-questions' && (
                    questions.length === 0 ? (
                      <div className="empty-box"><h3>No open questions</h3><p>All tracked requirements are confirmed.</p></div>
                    ) : (
                      <div>
                        <div className="panel-head">
                          <span className="panel-hint">{questions.length} prioritised questions</span>
                          <button
                            type="button"
                            className="btn btn-primary btn-xs"
                            onClick={() => copyText(BR.formatQuestionsForCopy(questions), 'All questions copied')}
                          >
                            Copy All Questions
                          </button>
                        </div>
                        <div className="cards-stack">
                          {questions.map((q, idx) => (
                            <div key={q.id || idx} className="req-card">
                              <div className="req-card-top">
                                <span className={`status-pill ${q.impact === 'High' ? 'pill-missing' : q.impact === 'Medium' ? 'pill-unclear' : 'pill-confirmed'}`}>
                                  {q.impact} Priority
                                </span>
                                <button type="button" className="btn btn-ghost btn-xs" onClick={() => copyText(q.question, 'Question copied')}>
                                  Copy
                                </button>
                              </div>
                              <div className="req-label" style={{ marginTop: 6 }}>{idx + 1}. {q.question}</div>
                              <p className="req-reason">{q.reason}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )
                  )}

                  {activeView === 'client-reply' && (
                    !analysis || analysis.isEmpty ? (
                      <div className="empty-box"><h3>Analyse an initial request first</h3><p>Paste a baseline request on the left before comparing a reply.</p></div>
                    ) : (
                      <div>
                        <select
                          className="select-input"
                          style={{ marginBottom: 10 }}
                          defaultValue=""
                          onChange={(e) => {
                            const sr = BR.SAMPLE_REPLIES.find((r) => r.id === e.target.value);
                            if (sr) setReplyText(sr.text);
                          }}
                        >
                          <option value="">Load sample client reply…</option>
                          {BR.SAMPLE_REPLIES.map((sr) => (
                            <option key={sr.id} value={sr.id}>{sr.title}</option>
                          ))}
                        </select>
                        <textarea
                          className="textarea-input"
                          rows={4}
                          placeholder="Paste the client’s reply here…"
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                        />
                        {replyError && <div className="error-box">{replyError}</div>}
                        <div className="btn-group" style={{ marginTop: 10 }}>
                          <button type="button" className="btn btn-primary btn-sm" onClick={handleAnalyseReply}>Analyse Reply</button>
                          <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setReplyText(''); setReplyResult(null); }}>Clear</button>
                        </div>

                        {replyResult && (
                          <div style={{ marginTop: 16 }}>
                            <h4 className="req-section-title title-emerald">Suggested Brief Updates</h4>
                            <div className="cards-stack">
                              {replyResult.suggestions.map((sug) => (
                                <div key={sug.id} className={`req-card ${sug.kind === 'conflict' ? 'card-missing' : 'card-confirmed'}`}>
                                  <div className="req-label">{sug.title}</div>
                                  <p className="req-reason">{sug.detail}</p>
                                  <div className="btn-group" style={{ marginTop: 8 }}>
                                    {sug.status === 'pending' ? (
                                      <>
                                        <button type="button" className="btn btn-emerald btn-xs" onClick={() => handleApplySuggestion(sug, true)}>Accept</button>
                                        <button type="button" className="btn btn-coral btn-xs" onClick={() => handleApplySuggestion(sug, false)}>Reject</button>
                                      </>
                                    ) : (
                                      <span className={`status-pill ${sug.status === 'accepted' ? 'pill-confirmed' : 'pill-missing'}`}>
                                        {sug.status}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>

                            <div className="reply-grid">
                              <div className="req-card">
                                <div className="req-label">Newly Confirmed</div>
                                <div className="panel-hint">{replyResult.newlyConfirmed.length}</div>
                              </div>
                              <div className="req-card">
                                <div className="req-label">Conflicts</div>
                                <div className="panel-hint">{replyResult.conflicts.length}</div>
                              </div>
                              <div className="req-card">
                                <div className="req-label">Remaining Missing</div>
                                <div className="panel-hint">{replyResult.remainingMissing.length}</div>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    )
                  )}
                </motion.div>
              </AnimatePresence>
            </section>
          </div>
        </main>
      </div>

      <CloudModal
        open={cloudOpen}
        onClose={() => setCloudOpen(false)}
        onStatusChange={(ok) => setCloudReady(ok)}
        onToast={showToast}
        onLoadBrief={(text) => {
          setRawInput(text);
          runPipeline(text, { jumpToReqs: true, toastMsg: 'Loaded brief from Supabase' });
        }}
      />

      <AnimatePresence>
        {toast && (
          <motion.div
            className="toast"
            initial={{ opacity: 0, y: 14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10 }}
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
