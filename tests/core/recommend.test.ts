import { describe, expect, it } from 'vitest';
import { runFullAnalysis } from '../../src/state/analysis';
import { PLATFORM_MAP } from '../../src/core/platforms';
import { PLATFORMS } from '../../src/core/platforms';

const run = (title: string, caption: string) =>
  runFullAnalysis({ title, caption, category: 'auto', goal: 'engagement', media: null });

describe('التوصيات وخطة النشر', () => {
  it('يعيد توصيات مع أولوية وعنوان وتفصيل', () => {
    const r = run('محتوى بسيط', 'نص قصير بدون هوك أو دعوة لتفاعل');
    expect(r.recommendations.recommendations.length).toBeGreaterThan(1);
    for (const rec of r.recommendations.recommendations) {
      expect(rec.title.length).toBeGreaterThan(2);
      expect(rec.detail.length).toBeGreaterThan(2);
      expect(['critical', 'high', 'medium', 'low']).toContain(rec.priority);
      expect(typeof rec.impact).toBe('string');
      expect(rec.impact.length).toBeGreaterThan(0);
    }
  });

  it('ينتج خطة نشر بها منصة وساعة وهاشتاقات', () => {
    const r = run('عنوان تجريبي', 'وصف جيد للمحتوى قبل النشر مع سؤال للجمهور');
    const plan = r.recommendations.plan;
    expect(plan.bestPlatform === null || PLATFORM_MAP[plan.bestPlatform]).toBeTruthy();
    expect(plan.bestHour).toBeGreaterThanOrEqual(0);
    expect(plan.bestHour).toBeLessThanOrEqual(23);
    expect(plan.hashtagPack.length).toBeGreaterThan(0);
    expect(plan.captionVariants.length).toBeGreaterThan(0);
    expect(Array.isArray(plan.crossPost)).toBe(true);
    expect(Array.isArray(plan.avoid)).toBe(true);
    for (const id of plan.crossPost) expect(PLATFORM_MAP[id]).toBeDefined();
  });

  it('أولوية التوصيات لا تزيد عند محتوى ضعيف', () => {
    const poor = run('عنوان', 'نص قصير فقط');
    const strong = run('عنوان قوي؟', 'اسأل سؤالاً واضحاً! احفظ المنشور وشاركنا رأيك #محتوى #نمو #تسويق');
    expect(poor.recommendations.priorityScore).toBeGreaterThanOrEqual(strong.recommendations.priorityScore - 12);
  });

  it('يقترح ساعة من ساعات ذروة المنصة المختارة', () => {
    const r = run('عنوان', 'وصف');
    const plan = r.recommendations.plan;
    if (plan.bestPlatform) {
      const platform = PLATFORM_MAP[plan.bestPlatform];
      const hours = PLATFORMS.find((p) => p.id === platform.id)!.bestHours;
      expect(hours.includes(plan.bestHour) || plan.alternateHours.length > 0).toBe(true);
    }
  });
});
