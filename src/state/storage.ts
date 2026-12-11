/**
 * تخزين محلي آمن — كل البيانات في localStorage، لا شبكة.
 * يتعامل بأمان مع وضع التصفح الخاص أو تعطيل التخزين.
 */

const PREFIX = 'sadascope:';

export function safeGet<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function safeSet(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function safeRemove(key: string): void {
  try {
    localStorage.removeItem(PREFIX + key);
  } catch {
    /* ignore */
  }
}

export function clearAll(): void {
  try {
    for (const k of Object.keys(localStorage)) {
      if (k.startsWith(PREFIX)) localStorage.removeItem(k);
    }
  } catch {
    /* ignore */
  }
}

export function storageUsage(): number {
  try {
    let total = 0;
    for (const k of Object.keys(localStorage)) {
      if (k.startsWith(PREFIX)) total += (localStorage.getItem(k)?.length ?? 0) * 2;
    }
    return total;
  } catch {
    return 0;
  }
}

export const STORAGE_KEYS = {
  drafts: 'drafts',
  history: 'history',
  profile: 'profile',
  settings: 'settings',
  aiSettings: 'ai-settings',
  cookieConsent: 'consent',
  tourDone: 'tour-done',
} as const;

/** معرّف مجهول محلي — لا يُرسل أبداً */
export function localIdentity(): string {
  const key = STORAGE_KEYS.cookieConsent + ':id';
  const existing = safeGet<string>(key, '');
  if (existing) return existing;
  const id = `local_${Math.random().toString(36).slice(2, 10)}`;
  safeSet(key, id);
  return id;
}

// ===================== طبقة موحّدة للإعدادات والسجل =====================

import { DEFAULT_PROFILE, DEFAULT_SETTINGS, type AppSettings, type HistoryEntry, type Profile } from './types';

export { DEFAULT_SETTINGS } from './types';
export type { AppSettings, HistoryEntry, Profile } from './types';

const MAX_HISTORY = 100;

export function loadSettings(): AppSettings {
  const stored = safeGet<Partial<AppSettings>>(STORAGE_KEYS.settings, {});
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
    ai: { ...DEFAULT_SETTINGS.ai, ...(stored.ai ?? {}) },
  };
}

export function saveSettings(settings: AppSettings): boolean {
  return safeSet(STORAGE_KEYS.settings, settings);
}

export function loadProfile(): Profile {
  return { ...DEFAULT_PROFILE, ...safeGet<Partial<Profile>>(STORAGE_KEYS.profile, {}) };
}

export function saveProfile(profile: Profile): boolean {
  return safeSet(STORAGE_KEYS.profile, profile);
}

export function loadHistory(): HistoryEntry[] {
  const raw = safeGet<unknown>(STORAGE_KEYS.history, []);
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((x): x is HistoryEntry => !!x && typeof x === 'object' && typeof (x as HistoryEntry).id === 'string')
    .slice(0, MAX_HISTORY);
}

export function saveHistory(history: HistoryEntry[]): boolean {
  return safeSet(STORAGE_KEYS.history, history.slice(0, MAX_HISTORY));
}

export interface BackupPayload {
  app: string;
  version: string;
  exportedAt: string;
  profile: Profile;
  settings: AppSettings;
  history: HistoryEntry[];
}

/** نسخة احتياطية بلا أي مفاتيح سرية أو معرّفات حساسة */
export function exportBackup(): BackupPayload {
  const settings = loadSettings();
  return {
    app: 'SadaScope',
    version: '1.0.0',
    exportedAt: new Date().toISOString(),
    profile: loadProfile(),
    settings: { ...settings, ai: { ...settings.ai, pollinationsKey: settings.ai.pollinationsKey ? '***' : '' } },
    history: loadHistory(),
  };
}

/** استيراد نسخة احتياطية — يتحقق من الشكل ولا يلمس المفاتيح */
export function importBackup(data: unknown): boolean {
  let payload: Partial<BackupPayload> | null = null;
  if (typeof data === 'string') {
    try {
      payload = JSON.parse(data) as Partial<BackupPayload>;
    } catch {
      return false;
    }
  } else if (data && typeof data === 'object') {
    payload = data as Partial<BackupPayload>;
  }
  if (!payload || typeof payload !== 'object') return false;
  let ok = true;
  if (Array.isArray(payload.history)) {
    const valid = payload.history.filter((x): x is HistoryEntry => !!x && typeof x === 'object' && typeof (x as HistoryEntry).id === 'string');
    ok = saveHistory(valid) && ok;
  }
  if (payload.profile && typeof payload.profile === 'object') ok = saveProfile({ ...DEFAULT_PROFILE, ...payload.profile }) && ok;
  if (payload.settings && typeof payload.settings === 'object') {
    const incoming = payload.settings as Partial<AppSettings>;
    const merged: AppSettings = {
      ...DEFAULT_SETTINGS,
      ...incoming,
      ai: { ...DEFAULT_SETTINGS.ai, ...(incoming.ai ?? {}), pollinationsKey: '' },
    };
    ok = saveSettings(merged) && ok;
  }
  return ok && (Array.isArray(payload.history) || !!payload.profile || !!payload.settings);
}

/** حذف كل بيانات SadaScope فقط دون المساس بأي مفتاح آخر */
export function resetAll(): void {
  clearAll();
}

export interface StorageStats {
  bytes: number;
  historyCount: number;
  keys: string[];
}

export function storageStats(): StorageStats {
  const history = loadHistory();
  return { bytes: storageUsage(), historyCount: history.length, keys: Object.keys(localStorage).filter((k) => k.startsWith(PREFIX)) };
}

void DEFAULT_PROFILE;
