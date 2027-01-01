import { createClient } from '@supabase/supabase-js';

const STORAGE_KEY = 'briefready_supabase_credentials';

export const DEFAULT_SUPABASE_CONFIG = {
  url: 'https://elxiuxyllofezhxlejsy.supabase.co',
  anonKey: 'sb_publishable_RxIvFGuCW_szp2RDS4S-5Q_VTjOzvg2'
};

let clientInstance = null;
let activeUrl = '';
let activeKey = '';

export function getStoredConfig() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.url && parsed.anonKey) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return { ...DEFAULT_SUPABASE_CONFIG };
}

export function saveConfig(url, anonKey) {
  const cleanUrl = (url || '').trim().replace(/\/+$/, '');
  const cleanKey = (anonKey || '').trim();
  try {
    if (cleanUrl && cleanKey) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ url: cleanUrl, anonKey: cleanKey }));
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
  clientInstance = null;
  activeUrl = '';
  activeKey = '';
}

export function isConfigured() {
  const cfg = getStoredConfig();
  return Boolean(cfg.url && cfg.anonKey);
}

export function getClient() {
  const cfg = getStoredConfig();
  if (!cfg.url || !cfg.anonKey) return null;
  if (clientInstance && activeUrl === cfg.url && activeKey === cfg.anonKey) {
    return clientInstance;
  }
  clientInstance = createClient(cfg.url, cfg.anonKey);
  activeUrl = cfg.url;
  activeKey = cfg.anonKey;
  return clientInstance;
}

export async function testConnection() {
  const sb = getClient();
  if (!sb) throw new Error('Supabase URL and publishable key are required.');
  const { error } = await sb.from('briefs').select('id', { head: true, count: 'exact' });
  if (error) throw new Error(error.message || 'Could not query briefs table.');
  return true;
}

export async function listBriefs() {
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

export async function saveBrief(payload) {
  const sb = getClient();
  if (!sb) throw new Error('Connect Supabase first to save briefs.');
  const { data, error } = await sb
    .from('briefs')
    .insert([{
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
    }])
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function deleteBrief(id) {
  const sb = getClient();
  if (!sb) throw new Error('Connect Supabase first.');
  const { error } = await sb.from('briefs').delete().eq('id', id);
  if (error) throw new Error(error.message);
  return true;
}
