/**
 * الحالة العامة: الملف الشخصي، الإعدادات، السجل، المسودة، إعدادات الذكاء الاصطناعي.
 * لا تتصل بأي API — كل شيء في localStorage.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { DEFAULT_PROFILE, DEFAULT_SETTINGS, type AppSettings, type Draft, type HistoryEntry, type Profile } from './types';
import { STORAGE_KEYS, clearAll, loadHistory, loadSettings, safeGet, safeSet } from './storage';
import type { AISettings } from '../ai/types';

export type Route = 'home' | 'create' | 'results' | 'profile' | 'history' | 'training' | 'settings' | 'help';

export interface Toast {
  id: number;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface AppState {
  route: Route;
  navigate: (route: Route) => void;
  profile: Profile;
  setProfile: (p: Profile) => void;
  settings: AppSettings;
  updateSettings: (patch: Partial<AppSettings>) => void;
  aiSettings: AISettings;
  updateAISettings: (patch: Partial<AISettings>) => void;
  history: HistoryEntry[];
  addHistory: (entry: HistoryEntry) => void;
  removeHistory: (id: string) => void;
  updateHistory: (id: string, patch: Partial<HistoryEntry>) => void;
  draft: Draft | null;
  setDraft: (d: Draft | null) => void;
  toasts: Toast[];
  notify: (message: string, type?: Toast['type']) => void;
  dismissToast: (id: number) => void;
  resetAll: () => void;
  storageOk: boolean;
}

const AppContext = createContext<AppState | null>(null);

const MAX_HISTORY = 100;

export function AppProvider({ children }: { children: ReactNode }) {
  const [route, setRoute] = useState<Route>('home');
  const [profile, setProfileState] = useState<Profile>(() => ({ ...DEFAULT_PROFILE, ...safeGet<Partial<Profile>>(STORAGE_KEYS.profile, {}) }));
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [history, setHistory] = useState<HistoryEntry[]>(() => loadHistory());
  const [draft, setDraftState] = useState<Draft | null>(() => safeGet<Draft | null>(STORAGE_KEYS.drafts, null));
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [storageOk, setStorageOk] = useState(true);
  const toastId = useRef(0);

  // حفظ تلقائي عند التغيير
  useEffect(() => {
    if (!safeSet(STORAGE_KEYS.profile, profile)) setStorageOk(false);
  }, [profile]);
  useEffect(() => {
    if (!safeSet(STORAGE_KEYS.settings, settings)) setStorageOk(false);
    const root = document.documentElement;
    root.dataset.theme = settings.theme;
    root.dataset.fontsize = settings.fontSize;
    root.classList.toggle('reduce-motion', settings.reduceMotion);
  }, [settings]);
  useEffect(() => {
    if (!safeSet(STORAGE_KEYS.history, history)) setStorageOk(false);
  }, [history]);
  useEffect(() => {
    if (draft) safeSet(STORAGE_KEYS.drafts, draft);
  }, [draft]);

  // مزامنة تبويبات متعددة
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (!e.key?.startsWith('sadascope:')) return;
      if (e.key === `sadascope:${STORAGE_KEYS.history}`) setHistory(loadHistory());
      if (e.key === `sadascope:${STORAGE_KEYS.profile}`) setProfileState((p) => ({ ...p, ...safeGet(STORAGE_KEYS.profile, {}) }));
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const setProfile = useCallback((p: Profile) => setProfileState(p), []);
  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((s) => ({ ...s, ...patch, ai: patch.ai ? { ...s.ai, ...patch.ai } : s.ai }));
  }, []);
  const updateAISettings = useCallback((patch: Partial<AISettings>) => {
    setSettings((s) => ({ ...s, ai: { ...s.ai, ...patch } }));
  }, []);
  const notify = useCallback((message: string, type: Toast['type'] = 'info') => {
    toastId.current += 1;
    const id = toastId.current;
    setToasts((t) => [...t.slice(-3), { id, type, message }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);
  const dismissToast = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const addHistory = useCallback((entry: HistoryEntry) => {
    setHistory((h) => [entry, ...h].slice(0, MAX_HISTORY));
  }, []);
  const removeHistory = useCallback((id: string) => setHistory((h) => h.filter((x) => x.id !== id)), []);
  const updateHistory = useCallback((id: string, patch: Partial<HistoryEntry>) => {
    setHistory((h) => h.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  }, []);
  const setDraft = useCallback((d: Draft | null) => setDraftState(d), []);
  const navigate = useCallback((r: Route) => {
    setRoute(r);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);
  const resetAll = useCallback(() => {
    clearAll();
    setProfileState(DEFAULT_PROFILE);
    setSettings(DEFAULT_SETTINGS);
    setHistory([]);
    setDraftState(null);
    notify('تم حذف كل البيانات المحلية', 'success');
  }, [notify]);

  const value = useMemo<AppState>(
    () => ({
      route, navigate, profile, setProfile, settings, updateSettings,
      aiSettings: settings.ai, updateAISettings,
      history, addHistory, removeHistory, updateHistory,
      draft, setDraft, toasts, notify, dismissToast, resetAll, storageOk,
    }),
    [route, navigate, profile, setProfile, settings, updateSettings, updateAISettings, history, addHistory, removeHistory, updateHistory, draft, setDraft, toasts, notify, dismissToast, resetAll, storageOk],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppState {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
