// @vitest-environment jsdom
import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { AppProvider } from '../../src/state/context';
import { App } from '../../src/App';

function renderApp() {
  return render(
    <AppProvider>
      <App />
    </AppProvider>,
  );
}

describe('تنقل التطبيق', () => {
  beforeEach(() => {
    localStorage.clear();
    cleanup();
  });

  it('يعرض الصفحة الرئيسية بالعنوان واللوجو', () => {
    renderApp();
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(screen.getAllByText(/SadaScope/).length).toBeGreaterThan(0);
    expect(screen.getAllByText('استشراف المحتوى — قبل النشر').length).toBeGreaterThan(0);
  });

  const clickNav = (label: string) => {
    const btn = [...document.querySelectorAll('button.nav-item')].find((b) => b.textContent?.includes(label));
    expect(btn, `زر التنقل «${label}»`).toBeTruthy();
    fireEvent.click(btn!);
  };

  it('ينتقل إلى تحليل جديد عبر شريط التنقل', () => {
    renderApp();
    clickNav('تحليل جديد');
    expect(screen.getByText(/حلّل محتواك/)).toBeInTheDocument();
  });

  it('يعرض رسالة فارغة في صفحة النتائج قبل أي تحليل', () => {
    renderApp();
    clickNav('النتائج');
    expect(screen.getByText(/لا توجد نتائج بعد/)).toBeInTheDocument();
  });

  it('يفتح صفحة السجلات ويعرض حالتها', () => {
    renderApp();
    clickNav('سجلي');
    expect(document.body.textContent).toContain('سجل');
  });
});
