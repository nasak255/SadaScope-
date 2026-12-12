// @vitest-environment jsdom
import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { AppProvider } from '../../src/state/context';
import { App } from '../../src/App';

function renderApp() {
  return render(
    <AppProvider>
      <App />
    </AppProvider>,
  );
}

const openTraining = () => {
  const btn = [...document.querySelectorAll('button.nav-item')].find((b) => b.textContent?.includes('التدريب'));
  expect(btn, 'زر التدريب في التنقل').toBeTruthy();
  fireEvent.click(btn!);
};

const tab = (label: string) => {
  const btn = [...document.querySelectorAll('[role="tab"]')].find((b) => b.textContent?.includes(label));
  expect(btn, `تبويب ${label}`).toBeTruthy();
  fireEvent.click(btn!);
};

describe('واجهة التدريب المحلي', () => {
  beforeEach(() => {
    localStorage.clear();
    cleanup();
  });

  it('يفتح صفحة التدريب من التنقل ويعرض العنوان', () => {
    renderApp();
    openTraining();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('درّب التوقع');
    expect(document.body.textContent).toContain('تدريب محلي فقط');
    // عنوان واحد فقط لكل صفحة (بلا تكرار h1)
    expect(document.querySelectorAll('h1').length).toBe(1);
  });

  it('يعرض حالة «لم يتعلم بعد» مع عدد العينات الناقصة', () => {
    renderApp();
    openTraining();
    expect(document.body.textContent).toContain('لم يبدأ التدريب');
    expect(document.body.textContent).toContain('ليبدأ النموذج');
  });

  it('يحفظ عينة يدوية ويحدّث النموذج فوراً', async () => {
    renderApp();
    openTraining();
    tab('إضافة نتيجة');
    const reach = document.querySelector('#train-reach') as HTMLInputElement;
    const likes = document.querySelector('#train-likes') as HTMLInputElement;
    expect(reach).toBeTruthy();
    fireEvent.change(reach, { target: { value: '24000' } });
    fireEvent.change(likes, { target: { value: '1200' } });
    const save = [...document.querySelectorAll('button')].find((b) => b.textContent?.includes('احفظ العينة'))!;
    fireEvent.click(save);
    await waitFor(() => expect(document.body.textContent).toContain('عينات التعلّم'));
    const stored = JSON.parse(localStorage.getItem('sadascope:training-samples') || '[]');
    expect(stored.length).toBe(1);
    expect(stored[0].actual.reach).toBe(24000);
  });

  it('يرفض عينة بلا تفاعل أو بلا وصول', () => {
    renderApp();
    openTraining();
    tab('إضافة نتيجة');
    const save = [...document.querySelectorAll('button')].find((b) => b.textContent?.includes('احفظ العينة'))!;
    fireEvent.click(save);
    expect(document.body.textContent).toContain('مشاهدات/وصول');
    const reach = document.querySelector('#train-reach') as HTMLInputElement;
    fireEvent.change(reach, { target: { value: '5000' } });
    fireEvent.click(save);
    expect(document.body.textContent).toContain('تفاعلاً واحداً');
  });

  it('يستورد CSV ويعاين الصفوف', async () => {
    renderApp();
    openTraining();
    tab('استيراد');
    const ta = document.querySelector('textarea[aria-label="بيانات CSV أو JSON"]') as HTMLTextAreaElement;
    expect(ta).toBeTruthy();
    const csv = 'platform,reach,likes,comments,shares,saves\ntiktok,18400,1420,96,210,380\ninstagram,8200,410,38,120,260\nbad,0,0,0,0,0';
    fireEvent.change(ta, { target: { value: csv } });
    await waitFor(() => expect(document.body.textContent).toContain('معاينة (2)'));
    const importBtn = [...document.querySelectorAll('button')].find((b) => b.textContent?.includes('استورد ودرّب')) as HTMLButtonElement;
    expect(importBtn.disabled).toBe(false);
    fireEvent.click(importBtn);
    const stored = JSON.parse(localStorage.getItem('sadascope:training-samples') || '[]');
    expect(stored.length).toBe(2);
  });

  it('يعرض أنماط المنصات مع البوابة والأوزان', () => {
    renderApp();
    openTraining();
    tab('أنماط المنصات');
    expect(document.body.textContent).toContain('البوابة الحاكمة');
    expect(document.body.textContent).toContain('بوابة الإكمال');
    expect(document.body.textContent).toContain('ترتيب الإشارات');
    // التبديل إلى منصة أخرى يغيّر البوابة
    const li = [...document.querySelectorAll('button.chip')].find((b) => b.textContent?.includes('لينكدإن'))!;
    fireEvent.click(li);
    expect(document.body.textContent).toContain('عمق القراءة');
  });

  it('تبويب قياس الدقة يوضح غياب البيانات أولاً', () => {
    renderApp();
    openTraining();
    tab('قِس الدقة');
    expect(document.body.textContent).toContain('لا توجد بيانات كافية');
  });

  it('لا يكرر عنوان h1 في بقية الصفحات بعد إضافة التدريب', () => {
    renderApp();
    openTraining();
    expect(document.querySelectorAll('h1').length).toBe(1);
    const home = [...document.querySelectorAll('button.nav-item')].find((b) => b.textContent?.includes('الرئيسية'))!;
    fireEvent.click(home);
    expect(document.querySelectorAll('h1').length).toBe(1);
  });
});
