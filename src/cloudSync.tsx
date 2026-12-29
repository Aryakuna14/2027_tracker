import React, { useEffect, useRef, useState } from 'react';
import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import './cloudSync.css';

type Workspace = { records: Record<string, Array<{ id?: string; updatedAt?: string } & Record<string, any>>>; settings: Record<string, any> };
type RemoteWorkspace = { payload: Workspace; revision: number; updated_at: string };
const localOnlyCollections = new Set(['journal', 'checkins']);
const stableStringify = (value: any): string => JSON.stringify(value, (_key, item) => item && typeof item === 'object' && !Array.isArray(item)
  ? Object.fromEntries(Object.keys(item).sort().map((key) => [key, item[key]])) : item);
const toCloudWorkspace = (workspace: Workspace): Workspace => ({
  settings: workspace.settings,
  records: Object.fromEntries(Object.entries(workspace.records ?? {}).filter(([name]) => !localOnlyCollections.has(name))),
});
const fromCloudWorkspace = (workspace: Workspace, local: Workspace): Workspace => ({
  settings: workspace.settings,
  records: { ...workspace.records, ...Object.fromEntries([...localOnlyCollections].map((name) => [name, local.records?.[name] ?? []])) },
});

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const supabase: SupabaseClient | null = url && key ? createClient(url, key, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
}) : null;

function mergeWorkspaces(local: Workspace, remote: Workspace): Workspace {
  const records: Workspace['records'] = { ...remote.records };
  for (const [collection, entries] of Object.entries(local.records ?? {})) {
    const merged = new Map((records[collection] ?? []).map((item) => [item.id, item]));
    for (const item of entries) {
      const previous = merged.get(item.id);
      if (!previous || String(item.updatedAt ?? '') >= String(previous.updatedAt ?? '')) merged.set(item.id, item);
    }
    records[collection] = [...merged.values()];
  }
  return { records, settings: { ...remote.settings, ...local.settings } };
}

export function CloudSyncPanel({ data, onRemoteData, onStatusChange, visible = true }: { data: Workspace; onRemoteData: (workspace: Workspace) => void; onStatusChange: (status: string) => void; visible?: boolean }) {
  const [user, setUser] = useState<User | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [status, setStatus] = useState('Not connected');
  const [error, setError] = useState('');
  const [revision, setRevision] = useState<number | null>(null);
  const [remote, setRemote] = useState<RemoteWorkspace | null>(null);
  const [ready, setReady] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [onlineEpoch, setOnlineEpoch] = useState(0);
  const lastSynced = useRef('');
  const latest = useRef(data);
  useEffect(() => { latest.current = data; }, [data]);
  useEffect(() => { onStatusChange(user ? status : 'Local only'); }, [status, user, onStatusChange]);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data: result, error: sessionError }) => {
      if (sessionError) setError(sessionError.message);
      setUser(result.session?.user ?? null);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (!session) { setReady(false); setRevision(null); setRemote(null); setConflict(false); setStatus('Not connected'); }
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  const fetchRemote = async (uid: string) => {
    if (!supabase) return null;
    const { data: row, error: readError } = await supabase.from('personal_workspaces').select('payload,revision,updated_at').eq('user_id', uid).maybeSingle();
    if (readError) throw readError;
    return row as RemoteWorkspace | null;
  };

  const saveRemote = async (workspace: Workspace, expected: number) => {
    if (!supabase) throw new Error('Supabase is not configured.');
    const cloudWorkspace = toCloudWorkspace(workspace);
    const { data: next, error: saveError } = await supabase.rpc('save_personal_workspace', { p_payload: cloudWorkspace, p_expected_revision: expected });
    if (saveError) throw saveError;
    const nextRevision = Number(next);
    setRevision(nextRevision); setRemote({ payload: cloudWorkspace, revision: nextRevision, updated_at: new Date().toISOString() });
    lastSynced.current = stableStringify(cloudWorkspace); setStatus('Synced'); setConflict(false);
  };

  useEffect(() => {
    if (!user || ready || !supabase) return;
    let cancelled = false;
    setStatus('Checking cloud workspace…');
    void fetchRemote(user.id).then(async (row) => {
      if (cancelled) return;
      setRevision(row?.revision ?? 0); setRemote(row);
      if (row && stableStringify(toCloudWorkspace(latest.current)) === stableStringify(row.payload)) {
        lastSynced.current = stableStringify(row.payload); setConflict(false); setReady(true); setStatus('Synced');
      } else if (row) { setConflict(true); setStatus('Choose how to reconcile this device with the cloud copy.'); }
      else { await saveRemote(latest.current, 0); if (!cancelled) setReady(true); }
    }).catch((cause) => {
      if (!cancelled) { setError(cause instanceof Error ? cause.message : 'Could not read cloud workspace.'); setStatus('Sync unavailable · local data is safe'); }
    });
    return () => { cancelled = true; };
  }, [user]);

  const connect = async () => {
    if (!supabase) return;
    setError(''); setStatus('Connecting…');
    try {
      const { data: result, error: authError } = mode === 'signin'
        ? await supabase.auth.signInWithPassword({ email: email.trim(), password })
        : await supabase.auth.signUp({ email: email.trim(), password });
      if (authError) throw authError;
      if (!result.session) { setStatus('Check your email to confirm the account, then sign in.'); return; }
      setUser(result.user); setStatus('Checking cloud workspace…');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not connect.'); setStatus('Sync unavailable'); }
  };

  const choose = async (choice: 'local' | 'cloud' | 'merge') => {
    if (!user || !remote) return;
    setError(''); setStatus('Saving reconciliation…');
    try {
      if (choice === 'cloud') {
        const workspace = fromCloudWorkspace(remote.payload, latest.current);
        onRemoteData(workspace); lastSynced.current = stableStringify(toCloudWorkspace(remote.payload)); setRevision(remote.revision); setConflict(false); setReady(true); setStatus('Synced from cloud');
      } else {
        const workspace = choice === 'merge' ? mergeWorkspaces(latest.current, remote.payload) : latest.current;
        onRemoteData(workspace); await saveRemote(workspace, remote.revision); setReady(true);
      }
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not reconcile workspace.'); setStatus('Sync conflict'); }
  };

  useEffect(() => {
    if (!supabase || !user || !ready || conflict || revision === null) return;
    const snapshot = stableStringify(toCloudWorkspace(data));
    if (snapshot === lastSynced.current) return;
    setStatus(navigator.onLine ? 'Syncing…' : 'Offline · changes saved on this device');
    const timer = window.setTimeout(async () => {
      if (!navigator.onLine) return;
      try { await saveRemote(data, revision); }
      catch (cause) {
        const message = cause instanceof Error ? cause.message : 'Cloud save failed.';
        try { const fresh = await fetchRemote(user.id); if (fresh) setRemote(fresh); }
        catch { /* the local copy remains available */ }
        setConflict(true); setStatus('A newer cloud version exists. Reconcile before syncing again.'); setError(message);
      }
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [data, user, ready, revision, conflict, onlineEpoch]);

  useEffect(() => {
    const retry = () => { if (user && ready) { setStatus('Back online · syncing…'); setOnlineEpoch((value) => value + 1); } };
    window.addEventListener('online', retry); return () => window.removeEventListener('online', retry);
  }, [user, ready]);

  if (!supabase) return visible ? <section className="panel settings-panel"><h3>Cloud sync setup needed</h3><p>Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.local, then restart Vite.</p></section> : null;
  return <section style={{ display: visible ? undefined : 'none' }} className="panel settings-panel cloud-sync-panel">
    <div className="section-heading"><div><h3>Cloud sync</h3><span>Private workspace sync with Supabase Auth and row-level security.</span></div><strong className="sync-status">{navigator.onLine ? status : 'Offline · local changes continue'}</strong></div>
    {!user ? <form className="cloud-auth-form" onSubmit={(event) => { event.preventDefault(); void connect(); }}>
      <label className="form-field"><span>Email</span><input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
      <label className="form-field"><span>Password</span><input type="password" autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} /></label>
      <div className="section-actions"><button className="primary-button">{mode === 'signin' ? 'Sign in' : 'Create account'}</button><button type="button" className="text-button" onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}>{mode === 'signin' ? 'Create account' : 'Back to sign in'}</button></div>
    </form> : <div className="cloud-account"><span>Signed in as <strong>{user.email}</strong></span>{conflict && remote && <div className="sync-conflict"><strong>Choose a copy to continue</strong><p>Cloud revision {remote.revision}, updated {new Date(remote.updated_at).toLocaleString()}. Merge combines records by ID and keeps the most recently edited version for matching IDs.</p><div className="section-actions"><button className="secondary-button" onClick={() => void choose('local')}>Keep this device</button><button className="secondary-button" onClick={() => void choose('cloud')}>Use cloud copy</button><button className="primary-button" onClick={() => void choose('merge')}>Merge records</button></div></div>}<button className="secondary-button" onClick={() => void supabase.auth.signOut()}>Sign out</button></div>}
    <small>Journal and wellbeing collections stay in IndexedDB and are excluded from sync. Sessions are managed by Supabase Auth. Cloud transport uses TLS; synced workspace data is not end-to-end encrypted.</small>
    {error && <div className="form-error">{error}</div>}
  </section>;
}
