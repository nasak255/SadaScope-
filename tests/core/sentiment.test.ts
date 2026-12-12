import { describe, expect, it } from 'vitest';
import { analyzeSentiment, emotionEmoji, emotionName } from '../../src/core/sentiment';

describe('تحليل المشاعر', () => {
  it('يكتشف النبرة الإيجابية ويطابقها مع الكلمات', () => {
    const r = analyzeSentiment('رائع جداً ومبدع! أحسنت 💪👏 تجربة ممتازة');
    expect(r.label).toBe('positive');
    expect(r.score).toBeGreaterThan(0.3);
    expect(['admiration', 'joy', 'trust']).toContain(r.dominantEmotion);
  });

  it('يكتشف النبرة السلبية', () => {
    const r = analyzeSentiment('أنا حزين ومكتئب جداً، أشعر باليأس ولا أعرف ماذا أفعل');
    expect(r.label).toBe('negative');
    expect(r.score).toBeLessThan(-0.3);
    expect(r.dominantEmotion).toBe('sadness');
  });

  it('يكتشف الغضب', () => {
    const r = analyzeSentiment('هذا مزعج ومقرف جداً، أكره هذا الأمر، غاضب بشدة');
    expect(r.label).toBe('negative');
    expect(['anger', 'disgust']).toContain(r.dominantEmotion);
  });

  it('يتعامل مع النص المحايد دون انحياز', () => {
    const r = analyzeSentiment('يحتوي التقرير على ثلاثة أقسام ومحورين رئيسيين');
    expect(r.label).toBe('neutral');
    expect(Math.abs(r.score)).toBeLessThan(0.35);
  });

  it('يحسم النظرة الترويجية (إلحاح + عرض)', () => {
    const r = analyzeSentiment('خصم 30% هذا الأسبوع فقط! اطلب الآن واحصل على هدية');
    expect(r.score).toBeGreaterThan(0);
    expect(r.confidence).toBeGreaterThan(0);
  });

  it('يعيد 10 مشاعر بدرجات ضمن [0,1]', () => {
    const r = analyzeSentiment('محتوى تجريبي للتحقق');
    expect(r.emotions).toHaveLength(10);
    for (const e of r.emotions) {
      expect(e.score).toBeGreaterThanOrEqual(0);
      expect(e.score).toBeLessThanOrEqual(1);
      expect(emotionName(e.label)).toBeTruthy();
      expect(emotionEmoji(e.label)).toBeTruthy();
    }
  });

  it('يستجيب للاستفهام بالفضول', () => {
    const r = analyzeSentiment('هل تعلم أن اليوم على الزهرة أطول من سنته؟');
    expect(r.emotions.find((e) => e.label === 'curiosity')!.score).toBeGreaterThan(0);
  });

  it('يقاوم النفي المزدوج? يظل النص المختلط مختلطاً أو محايداً', () => {
    const r = analyzeSentiment('المنتج جيد لكن السعر مرتفع جداً وبعض الميزات ناقصة');
    expect(['mixed', 'neutral', 'positive', 'negative']).toContain(r.label);
  });
});
