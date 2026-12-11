// @vitest-environment jsdom
import { describe, expect, it, beforeEach, vi } from 'vitest';
import { render, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { AppProvider } from '../../src/state/context';
import { App } from '../../src/App';

const goCreate = () => {
  const btn = [...document.querySelectorAll('button.nav-item')].find((b) => b.textContent?.includes('تحليل جديد'));
  fireEvent.click(btn!);
};

const renderCreate = () => {
  render(
    <AppProvider>
      <App />
    </AppProvider>,
  );
  goCreate();
};

const typeInto = (el: HTMLInputElement | HTMLTextAreaElement, value: string) => {
  fireEvent.change(el, { target: { value } });
};

describe('شاشة التحليل الجديد', () => {
  beforeEach(() => {
    localStorage.clear();
    cleanup();
    vi.useRealTimers();
  });

  it('يظهر المعاينة الحية فور كتابة عنوان ووصف', async () => {
    renderCreate();
    const title = document.getElementById('title') as HTMLInputElement;
    const caption = document.getElementById('caption') as HTMLTextAreaElement;
    expect(title).toBeTruthy();
    expect(caption).toBeTruthy();
    typeInto(title, '٣ أخطاء تسويقية تكلفك مبيعات');
    typeInto(caption, 'خصم 30% هذا الأسبوع فقط! اطلب الآن واحفظ المنشور.');
    await waitFor(() => {
      expect(document.body.textContent).toContain('معاينة حية');
    }, { timeout: 5000 });
    // زر التقرير مفعّل بعد توفر التوقع
    await waitFor(() => {
      const btn = [...document.querySelectorAll('button')].find((b) => b.textContent?.includes('عرض التقرير الكامل')) as HTMLButtonElement;
      expect(btn?.disabled).toBe(false);
    }, { timeout: 5000 });
  });

  it('يفتح التقرير الكامل بعد التحليل ويحفز السجل', async () => {
    renderCreate();
    typeInto(document.getElementById('title') as HTMLInputElement, 'عنوان تجربة التحقق');
    typeInto(document.getElementById('caption') as HTMLTextAreaElement, 'وصف تجربة التحقق الكاملة للاختبار');
    await waitFor(() => {
      const btn = [...document.querySelectorAll('button')].find((b) => b.textContent?.includes('عرض التقرير الكامل')) as HTMLButtonElement;
      expect(btn?.disabled).toBe(false);
    }, { timeout: 5000 });
    const btn = [...document.querySelectorAll('button')].find((b) => b.textContent?.includes('عرض التقرير الكامل'))!;
    fireEvent.click(btn);
    await waitFor(() => {
      expect(document.body.textContent).toContain('قوة المحتوى');
    }, { timeout: 5000 });
    const history = JSON.parse(localStorage.getItem('sadascope:history') || '[]');
    expect(history.length).toBeGreaterThan(0);
    expect(history[0].title).toContain('تجربة التحقق');
  });

  it('يمنع التحليل عند عنوان فارغ (زر معطل)', () => {
    renderCreate();
    const btn = [...document.querySelectorAll('button')].find((b) => b.textContent?.includes('عرض التقرير الكامل')) as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
  });

  it('الزر «مثال جاهز» يعبئ الحقول', () => {
    renderCreate();
    const sample = [...document.querySelectorAll('button')].find((b) => b.textContent?.includes('مثال جاهز'))!;
    fireEvent.click(sample);
    const title = document.getElementById('title') as HTMLInputElement;
    expect(title.value.length).toBeGreaterThan(3);
  });

  it('عرض القيمة يتحول إلى النتائج الكاملة بعد التحليل بتصفح', async () => {
    renderCreate();
    typeInto(document.getElementById('title') as HTMLInputElement, 'تحقق التنقل');
    typeInto(document.getElementById('caption') as HTMLTextAreaElement, 'نص للتحقق من التنقل إلى صفحة النتائج');
    await waitFor(() => {
      const btn = [...document.querySelectorAll('button')].find((b) => b.textContent?.includes('عرض التقرير الكامل')) as HTMLButtonElement;
      expect(btn?.disabled).toBe(false);
    }, { timeout: 5000 });
    fireEvent.click([...document.querySelectorAll('button')].find((b) => b.textContent?.includes('عرض التقرير الكامل'))!);
    await waitFor(() => expect(document.body.textContent).toContain('قوة المحتوى'), { timeout: 5000 });
    // العودة للرئيسية ثم النتائج تُظهر آخر تحليل
    fireEvent.click([...document.querySelectorAll('button.nav-item')].find((b) => b.textContent?.includes('الرئيسية'))!);
    fireEvent.click([...document.querySelectorAll('button.nav-item')].find((b) => b.textContent?.includes('النتائج'))!);
    await waitFor(() => expect(document.body.textContent).toContain('قوة المحتوى'), { timeout: 5000 });
    expect(document.body.textContent).toContain('تحقق التنقل');
  });
});
