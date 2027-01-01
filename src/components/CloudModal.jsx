import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { deleteBrief, getStoredConfig, isConfigured, listBriefs, saveConfig, testConnection } from '../lib/supabase.js';

export function CloudModal({ open, onClose, onLoadBrief, onStatusChange, onToast }) {
  const [tab, setTab] = useState('briefs');
  const [briefs, setBriefs] = useState([]);
  const [statusMsg, setStatusMsg] = useState('');
  const [url, setUrl] = useState('');
  const [anonKey, setAnonKey] = useState('');
  const [feedback, setFeedback] = useState('');

  async function refreshList() {
    if (!isConfigured()) {
      setStatusMsg('Connect your Supabase project to save and load briefs.');
      setBriefs([]);
      return;
    }
    setStatusMsg('Loading saved briefs…');
    try {
      const rows = await listBriefs();
      setBriefs(rows);
      setStatusMsg(`${rows.length} saved ${rows.length === 1 ? 'brief' : 'briefs'}`);
    } catch (err) {
      setStatusMsg(`Error: ${err.message}`);
    }
  }

  useEffect(() => {
    if (!open) return;
    const cfg = getStoredConfig();
    setUrl(cfg.url || '');
    setAnonKey(cfg.anonKey || '');
    setFeedback('');
    const nextTab = isConfigured() ? 'briefs' : 'settings';
    setTab(nextTab);
    if (nextTab === 'briefs') refreshList();
  }, [open]);

  async function handleSaveConnect() {
    if (!url.trim() || !anonKey.trim()) {
      setFeedback('Enter both your Supabase Project URL and public publishable key.');
      return;
    }
    saveConfig(url, anonKey);
    setFeedback('Testing connection…');
    try {
      await testConnection();
      setFeedback('Connected to Supabase successfully.');
      onStatusChange(true);
      onToast('Supabase connected');
      setTab('briefs');
      refreshList();
    } catch (err) {
      setFeedback(`Connection failed: ${err.message}`);
      onStatusChange(false);
    }
  }

  function handleDisconnect() {
    saveConfig('', '');
    setUrl('');
    setAnonKey('');
    setBriefs([]);
    setFeedback('Disconnected. Running locally.');
    onStatusChange(false);
    onToast('Supabase disconnected');
  }

  async function handleDelete(id) {
    try {
      await deleteBrief(id);
      onToast('Brief deleted');
      refreshList();
    } catch (err) {
      onToast(`Delete failed: ${err.message}`);
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            className="glass-card modal-card"
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ type: 'spring', stiffness: 280, damping: 24 }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="cloud-modal-title"
          >
            <div className="panel-head">
              <div>
                <h3 id="cloud-modal-title" className="panel-title">Supabase Cloud Backend</h3>
                <p className="panel-hint">Save, load, and manage briefs in PostgreSQL.</p>
              </div>
              <button type="button" className="btn btn-ghost btn-xs" onClick={onClose}>Close</button>
            </div>

            <div className="filter-tabs" style={{ marginBottom: 14 }}>
              <button
                type="button"
                className={`filter-tab ${tab === 'briefs' ? 'active' : ''}`}
                onClick={() => { setTab('briefs'); refreshList(); }}
              >
                Saved Briefs
              </button>
              <button
                type="button"
                className={`filter-tab ${tab === 'settings' ? 'active' : ''}`}
                onClick={() => setTab('settings')}
              >
                Connection
              </button>
            </div>

            {tab === 'briefs' ? (
              <div>
                <div className="panel-head" style={{ marginBottom: 10 }}>
                  <span className="panel-hint">{statusMsg}</span>
                  <button type="button" className="btn btn-glass btn-xs" onClick={refreshList}>Refresh</button>
                </div>
                <div className="cards-stack">
                  {briefs.length === 0 ? (
                    <p className="panel-hint">No briefs saved yet. Analyse a request and click Save to Cloud.</p>
                  ) : (
                    briefs.map((row) => (
                      <div key={row.id} className="req-card">
                        <div className="req-card-top">
                          <div>
                            <div className="req-label">{row.title || 'Untitled Brief'}</div>
                            <div className="panel-hint">
                              {row.confirmed_count} confirmed · {row.unclear_count} unclear · {row.missing_count} missing · {row.clarity_score}% clarity
                            </div>
                          </div>
                          <div className="btn-group">
                            <button
                              type="button"
                              className="btn btn-glass btn-xs"
                              onClick={() => { onLoadBrief(row.original_request || ''); onClose(); }}
                            >
                              Load
                            </button>
                            <button
                              type="button"
                              className="btn btn-coral btn-xs"
                              onClick={() => handleDelete(row.id)}
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ) : (
              <div>
                <p className="panel-hint" style={{ marginBottom: 12 }}>
                  Pre-configured to the live <strong>briefready</strong> Supabase project. Only use public anon / publishable keys in browser apps.
                </p>
                <div className="brief-field">
                  <label htmlFor="sb-url">Supabase Project URL</label>
                  <input
                    id="sb-url"
                    type="url"
                    className="text-input"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    placeholder="https://your-project.supabase.co"
                  />
                </div>
                <div className="brief-field">
                  <label htmlFor="sb-key">Supabase Publishable / Anon Key</label>
                  <input
                    id="sb-key"
                    type="password"
                    className="text-input"
                    value={anonKey}
                    onChange={(e) => setAnonKey(e.target.value)}
                    placeholder="sb_publishable_..."
                  />
                </div>
                {feedback && <p className="panel-hint" style={{ color: 'var(--emerald)' }}>{feedback}</p>}
                <div className="btn-group" style={{ marginTop: 12 }}>
                  <button type="button" className="btn btn-primary btn-sm" onClick={handleSaveConnect}>
                    Save &amp; Test Connection
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={handleDisconnect}>
                    Disconnect
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
