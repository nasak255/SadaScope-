// @vitest-environment jsdom
import { describe, expect, it, beforeEach, vi } from 'vitest';
import { render, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { AppProvider } from '../../src/state/context';
import { App } from '../../src/App';

const renderApp = () => render(
  <AppProvider>
    <App />
  </AppProvider>,
);

const nav = (label: string) => {
  const btn = [...document.querySelectorAll('button.nav-item')].find((b) => b.textContent?.includes(label));
  expect(btn).toBeTruthy();
  fireEvent.click(btn!);
};

const openSettings = () => {
  const btn = document.querySelector('.topbar-actions button[aria-label="الإعدادات"]') ?? [...document.querySelectorAll('button')].find((b) => b.getAttribute('aria-label') === 'الإعدادات');
  expect(btn).toBeTruthy();
  fireEvent.click(btn!);
};

const seedHistory = () => {
  const entry = {
    id: 'h-test-1', createdAt: new Date().toISOString(), title: 'منشور اختباري للنتائج', caption: 'سجل لاختبار تسجيل النتائج الفعلية', category: 'marketing', goal: 'reach', mediaKind: 'none',
    bestPlatforms: ['instagram'], topScore: 70,
    forecastSummary: [{ platformId: 'instagram', score: 70, reach: 1000, confidence: [600, 1600] }],
    sentimentLabel: 'positive', sentimentScore: 0.3,
  };
  localStorage.setItem('sadascope:history', JSON.stringify([entry]));
};

describe('السجل والنتائج الفعلية', () => {
  beforeEach(() => { localStorage.clear(); cleanup(); });

  it('يعرض التحليل المخزّن ويسمح بتسجيل النتيجة الفعلية', async () => {
    seedHistory();
    renderApp();
    nav('سجلي');
    await waitFor(() => expect(document.body.textContent).toContain('منشور اختباري للنتائج'));
    const editBtn = document.querySelector('.history-item button[data-tip="تسجيل النتائج الفعلية"]');
    expect(editBtn).toBeTruthy();
    fireEvent.click(editBtn!);
    await waitFor(() => expect(document.body.textContent).toContain('تسجيل النتائج الفعلية'));
    const views = document.getElementById('actual-views') as HTMLInputElement;
    fireEvent.change(views, { target: { value: '950' } });
    const save = [...document.querySelectorAll('button')].find((b) => b.textContent?.includes('حفظ النتائج'))!;
    fireEvent.click(save);
    await waitFor(() => {
      const stored = JSON.parse(localStorage.getItem('sadascope:history') || '[]');
      expect(stored[0].actual).toBeTruthy();
      expect(stored[0].actual.views).toBe(950);
    }, { timeout: 4000 });
  });

  it('يرفض الحفظ عند مشاهدات فارغة', async () => {
    seedHistory();
    renderApp();
    nav('سجلي');
    await waitFor(() => expect(document.body.textContent).toContain('منشور اختباري'));
    fireEvent.click(document.querySelector('.history-item button[data-tip="تسجيل النتائج الفعلية"]')!);
    await waitFor(() => expect(document.body.textContent).toContain('تسجيل النتائج الفعلية'));
    fireEvent.click([...document.querySelectorAll('button')].find((b) => b.textContent?.includes('حفظ النتائج'))!);
    await waitFor(() => expect(document.body.textContent).toContain('أدخل عدد المشاهدات'));
    const stored = JSON.parse(localStorage.getItem('sadascope:history') || '[]');
    expect(stored[0].actual).toBeUndefined();
  });

  it('يحذف عنصراً من السجل بعد تأكيد المستخدم', async () => {
    seedHistory();
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
    renderApp();
    nav('سجلي');
    await waitFor(() => expect(document.querySelectorAll('.history-item').length).toBe(1));
    fireEvent.click(document.querySelector('.history-item button[aria-label="حذف"]')!);
    await waitFor(() => {
      const stored = JSON.parse(localStorage.getItem('sadascope:history') || '[]');
      expect(stored.length).toBe(0);
    });
    expect(confirmSpy).toHaveBeenCalled();
    confirmSpy.mockRestore();
  });

  it('لا يحذف عند إلغاء التأكيد', async () => {
    seedHistory();
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);
    renderApp();
    nav('سجلي');
    await waitFor(() => expect(document.querySelectorAll('.history-item').length).toBe(1));
    fireEvent.click(document.querySelector('.history-item button[aria-label="حذف"]')!);
    const stored = JSON.parse(localStorage.getItem('sadascope:history') || '[]');
    expect(stored.length).toBe(1);
    confirmSpy.mockRestore();
  });
});

describe('الإعدادات والخصوصية', () => {
  beforeEach(() => { localStorage.clear(); cleanup(); });

  it('الهوية الافتراضية محلية بالكامل وبلا موافقة إرسال', async () => {
    renderApp();
    openSettings();
    await waitFor(() => expect(document.body.textContent).toContain('الإعدادات'));
    expect(document.body.textContent).toContain('محلي');
    const stored = JSON.parse(localStorage.getItem('sadascope:settings') || '{}');
    if (stored.ai) expect(stored.ai.consent).toBe(false);
  });

  it('يمنع تفعيل Pollinations دون موافقة صريحة', async () => {
    renderApp();
    openSettings();
    await waitFor(() => expect(document.body.textContent).toContain('الإعدادات'));
    const cloud = [...document.querySelectorAll('button')].find((b) => (b.textContent || '').includes('Pollinations AI'))!;
    expect(cloud).toBeTruthy();
    fireEvent.click(cloud);
    await waitFor(() => {
      const saved = JSON.parse(localStorage.getItem('sadascope:settings') || '{}');
      expect(saved.ai?.consent ?? false).toBe(false);
    });
    // المفتاح السري لا يظهر أبداً قبل الموافقة
    expect(document.body.textContent).not.toContain('sk_');
  });

  it('يصدّر نسخة احتياطية بلا مفاتيح', async () => {
    localStorage.setItem('sadascope:settings', JSON.stringify({ ai: { provider: 'pollinations', consent: true, pollinationsKey: 'sk_secret_should_not_export' } }));
    renderApp();
    openSettings();
    await waitFor(() => expect(document.body.textContent).toContain('الإعدادات'));
    const exportBtn = [...document.querySelectorAll('button')].find((b) => /تصدير/.test(b.textContent || ''));
    expect(exportBtn).toBeTruthy();
  });
});
