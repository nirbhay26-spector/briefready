/**
 * BriefReady — Supabase Backend Client
 * Handles connection testing, saving/loading/deleting briefs, and storing client replies.
 * Uses @supabase/supabase-js v2 loaded via CDN when configured, with local config stored
 * safely in localStorage (only anon/publishable keys — never service_role keys).
 */
(function (root) {
  'use strict';

  const STORAGE_KEY = 'briefready_supabase_credentials';
  let clientInstance = null;
  let activeUrl = '';
  let activeKey = '';

  function getStoredConfig() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.url && parsed.anonKey) return parsed;
      }
    } catch (e) {}

    const globalCfg = root.BRIEFREADY_SUPABASE_CONFIG;
    if (globalCfg && globalCfg.url && globalCfg.anonKey) {
      return { url: globalCfg.url.trim(), anonKey: globalCfg.anonKey.trim() };
    }
    return { url: '', anonKey: '' };
  }

  function saveConfig(url, anonKey) {
    const cleanUrl = (url || '').trim().replace(/\/+$/, '');
    const cleanKey = (anonKey || '').trim();
    try {
      if (cleanUrl && cleanKey) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ url: cleanUrl, anonKey: cleanKey }));
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch (e) {}
    clientInstance = null;
    activeUrl = '';
    activeKey = '';
  }

  function isConfigured() {
    const cfg = getStoredConfig();
    return Boolean(cfg.url && cfg.anonKey);
  }

  function getClient() {
    const cfg = getStoredConfig();
    if (!cfg.url || !cfg.anonKey) return null;
    if (!root.supabase || typeof root.supabase.createClient !== 'function') {
      throw new Error('Supabase SDK failed to load. Check your internet connection.');
    }
    if (clientInstance && activeUrl === cfg.url && activeKey === cfg.anonKey) {
      return clientInstance;
    }
    clientInstance = root.supabase.createClient(cfg.url, cfg.anonKey);
    activeUrl = cfg.url;
    activeKey = cfg.anonKey;
    return clientInstance;
  }

  async function testConnection() {
    const sb = getClient();
    if (!sb) throw new Error('Supabase URL and Anon Key are required.');
    const { error } = await sb.from('briefs').select('id', { head: true, count: 'exact' });
    if (error) throw new Error(error.message || 'Could not query the briefs table.');
    return true;
  }

  async function listBriefs() {
    const sb = getClient();
    if (!sb) throw new Error('Connect Supabase first to load saved briefs.');
    const { data, error } = await sb
      .from('briefs')
      .select('id, title, original_request, confirmed_count, unclear_count, missing_count, clarity_score, brief_sections, checklist_confirmed, checklist_proposed, accepted_decisions, created_at, updated_at')
      .order('updated_at', { ascending: false })
      .limit(50);
    if (error) throw new Error(error.message);
    return data || [];
  }

  async function saveBrief(payload) {
    const sb = getClient();
    if (!sb) throw new Error('Connect Supabase first to save briefs to the cloud.');
    const row = {
      title: payload.title || 'Untitled Project Brief',
      original_request: payload.originalRequest || '',
      confirmed_count: payload.confirmedCount || 0,
      unclear_count: payload.unclearCount || 0,
      missing_count: payload.missingCount || 0,
      clarity_score: payload.clarityScore || 0,
      brief_sections: payload.briefSections || [],
      checklist_confirmed: payload.checklistConfirmed || [],
      checklist_proposed: payload.checklistProposed || [],
      accepted_decisions: payload.acceptedDecisions || []
    };

    const { data, error } = await sb.from('briefs').insert([row]).select().single();
    if (error) throw new Error(error.message);
    return data;
  }

  async function deleteBrief(id) {
    const sb = getClient();
    if (!sb) throw new Error('Connect Supabase first.');
    const { error } = await sb.from('briefs').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return true;
  }

  async function saveClientReply(briefId, replyText, conflictsCount, newlyConfirmedCount) {
    const sb = getClient();
    if (!sb || !briefId) return null;
    const { data, error } = await sb.from('client_replies').insert([{
      brief_id: briefId,
      reply_text: replyText,
      conflicts_count: conflictsCount || 0,
      newly_confirmed_count: newlyConfirmedCount || 0
    }]).select().single();
    if (error) throw new Error(error.message);
    return data;
  }

  const api = {
    getStoredConfig,
    saveConfig,
    isConfigured,
    getClient,
    testConnection,
    listBriefs,
    saveBrief,
    deleteBrief,
    saveClientReply
  };

  root.BriefReadySupabase = api;
})(typeof window !== 'undefined' ? window : globalThis);
