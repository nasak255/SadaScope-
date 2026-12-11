// @vitest-environment jsdom
import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { loadSettings, saveSettings, loadHistory, saveHistory, storageStats, exportBackup, importBackup, resetAll, DEFAULT_SETTINGS } from '../../src/state/storage';
import type { HistoryEntry } from '../../src/state/types';

const entry: HistoryEntry = {
  id: 'e1', createdAt: new Date().toISOString(), title: 'عنوان', caption: 'وصف', category: 'comedy', goal: 'reach',
  mediaKind: 'none', bestPlatforms: ['tiktok'], topScore: 60,
  forecastSummary: [{ platformId: 'tiktok', score: 60, reach: 1000, confidence: [600, 1600] }],
  sentimentLabel: 'positive', sentimentScore: 0.2,
};

describe('طبقة التخزين المحلية', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  it('يحفظ ويقرأ الإعدادات مع الدمج الافتراضي', () => {
    saveSettings({ ...DEFAULT_SETTINGS, theme: 'light' });
    const s = loadSettings();
    expect(s.theme).toBe('light');
    expect(s.ai).toBeTruthy();
    expect(s.ai.consent).toBe(false);
  });

  it('يقرأ الإعدادات التالفة دون انهيار', () => {
    localStorage.setItem('sadascope:settings', '{broken json');
    const s = loadSettings();
    expect(s.theme).toBe('dark');
  });

  it('يحمي من حقن المفاتيح في التصدير', () => {
    saveSettings({ ...DEFAULT_SETTINGS, ai: { ...DEFAULT_SETTINGS.ai, provider: 'pollinations', consent: true, pollinationsKey: 'sk_secret_123' } });
    const backup = exportBackup();
    expect(JSON.stringify(backup)).not.toContain('sk_secret_123');
    expect(backup.settings.ai.pollinationsKey === '' || backup.settings.ai.pollinationsKey === '***').toBe(true);
  });

  it('يستورد نسخة صالحة ويتجاهل التالفة', () => {
    saveHistory([entry]);
    const backup = exportBackup();
    localStorage.clear();
    expect(loadHistory().length).toBe(0);
    expect(importBackup(backup)).toBe(true);
    expect(loadHistory().length).toBe(1);
    expect(importBackup({ nonsense: true })).toBe(false);
    expect(importBackup('not json')).toBe(false);
  });

  it('resetAll يمسح بيانات SadaScope فقط', () => {
    localStorage.setItem('other-app', 'keep-me');
    saveHistory([entry]);
    saveSettings({ ...DEFAULT_SETTINGS, theme: 'light' });
    resetAll();
    expect(localStorage.getItem('sadascope:history')).toBeNull();
    expect(localStorage.getItem('sadascope:settings')).toBeNull();
    expect(localStorage.getItem('other-app')).toBe('keep-me');
  });

  it('storageUsage يرجع أرقاماً منطقية', () => {
    saveHistory([entry]);
    const u = storageStats();
    expect(u.bytes).toBeGreaterThan(0);
    expect(u.historyCount).toBe(1);
    expect(u.keys.length).toBeGreaterThan(0);
  });
});

// اختبارات وحدة إضافية: أمان الاستيراد بدون مفاتيح
import { exportBackup as _exportBackup } from '../../src/state/storage';
describe('أمان النسخ الاحتياطي', () => {
  beforeEach(() => localStorage.clear());
  it('لا يسرّب مفتاحاً عند التصدير بعد الحفظ', () => {
    saveSettings({ ...DEFAULT_SETTINGS, ai: { ...DEFAULT_SETTINGS.ai, pollinationsKey: 'sk_live_super_secret', consent: true } });
    const dump = JSON.stringify(_exportBackup());
    expect(dump).not.toMatch(/sk_live_super_secret/);
  });
  it('يتجاهل استيراداً يحمل مفتاحاً', () => {
    importBackup({ history: [], settings: { theme: 'light', ai: { provider: 'pollinations', pollinationsKey: 'sk_evil' } } });
    expect(loadSettings().ai.pollinationsKey).toBe('');
  });
});
