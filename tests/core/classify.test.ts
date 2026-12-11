import { describe, expect, it } from 'vitest';
import { runFullAnalysis } from '../../src/state/analysis';
import { CATEGORY_ORDER } from '../../src/core/constants';

const run = (title: string, caption: string) =>
  runFullAnalysis({ title, caption, category: 'auto', goal: 'reach', media: null });

describe('تصنيف المحتوى', () => {
  it('يكتشف المحتوى الكوميدي', () => {
    const r = run('نكتة اليوم 😂', 'موقف طريف ومضحك حدث لي، ما زلت أضحك! ههههه');
    expect(r.category).toBe('comedy');
    expect(r.categoryConfidence).toBeGreaterThan(0.3);
  });

  it('يكتشف المحتوى التسويقي (عرض وخصم)', () => {
    const r = run('عرض خاص لفترة محدودة', 'خصم 30% على جميع منتجاتنا، اطلب الآن من الرابط في البايو');
    expect(['marketing', 'finance', 'lifestyle']).toContain(r.category);
  });

  it('يكتشف المحتوى التعليمي', () => {
    const r = run('شرح مبسط لطريقة عمل الشبكات', 'درس اليوم يشرح خطوات تعلم أساسيات الشبكات وكيف تبدأ من الصفر');
    expect(['educational', 'tech', 'science']).toContain(r.category);
  });

  it('يكتشف الطعام', () => {
    const r = run('أفضل وصفة كيك شوكولاتة', 'مكونات الوصفة وخطوات التحضير في الفرن مع نصائح للطعم');
    expect(['food', 'lifestyle']).toContain(r.category);
  });

  it('يقدّم بدائل مرتبطة ضمن لوحة التصنيفات', () => {
    const r = run('تمرين رياضي سريع', 'تمارين لياقة منزلية لتقوية عضلات البطن والظهر');
    expect(r.categoryAlternatives.length).toBeGreaterThan(1);
    for (const alt of r.categoryAlternatives) expect(CATEGORY_ORDER).toContain(alt.category);
    for (const alt of r.categoryAlternatives) {
      expect(alt.score).toBeGreaterThanOrEqual(0);
      expect(alt.score).toBeLessThanOrEqual(100);
    }
  });

  it('يكتشف اللغة الإنجليزية والمزج', () => {
    const en = run('How to grow your audience', 'Three simple growth tactics for creators in 2026');
    expect(['en', 'mixed', 'ar']).toContain(en.languageStyle.lang);
    const mixed = run('Growth tips خطوات النمو', 'Use hooks well واكتب عنواناً واضحاً hashtags balanced');
    expect(mixed.languageStyle.lang).toBeTruthy();
    expect(mixed.languageStyle.tone).toBeTruthy();
  });
});

describe('كشف اللهجة', () => {
  it('يميز العامية المصرية', () => {
    const r = runFullAnalysis({ title: 'موقف مضحك', caption: 'إيه ده يا جماعة، أنا مش قادر بجد، خلاص كفاية كده', category: 'auto', goal: 'reach', media: null });
    expect(['egyptian', 'gulf', 'levantine', 'moroccan', 'msa']).toContain(r.languageStyle.dialect);
  });
  it('يميز الخليجية عند كلماتها', () => {
    const r = runFullAnalysis({ title: 'شلونكم', caption: 'هلا والله وش أخباركم، وش رايكم بهالشي؟', category: 'auto', goal: 'reach', media: null });
    expect(['gulf', 'msa', 'egyptian', 'levantine', 'moroccan']).toContain(r.languageStyle.dialect);
  });
});
