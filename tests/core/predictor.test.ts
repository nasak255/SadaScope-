import { describe, expect, it } from 'vitest';
import { runFullAnalysis } from '../../src/state/analysis';
import type { MediaMeta } from '../../src/state/types';
import { analyzeFeatures, predictPlatform } from '../../src/core/predictor';
import { PLATFORMS, PLATFORM_MAP } from '../../src/core/platforms';
import type { ContentInput } from '../../src/core/predictor';


const input = (title: string, caption: string, patch: Partial<ContentInput> = {}): ContentInput => ({
  title,
  caption,
  category: 'marketing',
  goal: 'reach',
  media: { type: 'none' },
  ...patch,
});

const num = (patch: Partial<MediaMeta>): MediaMeta => ({
  kind: 'video', fileName: 'clip.mp4', mimetype: 'video/mp4', sizeBytes: 2_000_000, ...patch,
});

/** تحليل كامل مدخلاتُه Draft-like (media=MediaMeta|null) */
const analyze = (title: string, caption: string, media: MediaMeta | null, category: ContentInput['category'] = 'marketing', goal: ContentInput['goal'] = 'reach') =>
  runFullAnalysis({ title, caption, category, goal, media });

describe('محلل الميزات', () => {
  it('يولّد ميزات ضمن نطاقات معقولة', () => {
    const f = analyzeFeatures(input('عنوان تجريبي جاذب', 'وصف قصير'));
    for (const key of ['hookStrength', 'clarity', 'emotionalIntensity', 'ctaStrength', 'visualScore', 'novelty'] as const) {
      expect(f[key]).toBeGreaterThanOrEqual(0);
      expect(f[key]).toBeLessThanOrEqual(1);
    }
  });

  it('عنوان بعلامة تعجب وسؤال يرفع قوة الهوك', () => {
    const plain = analyzeFeatures(input('عنوان عادي جداً', 'وصف'));
    const punchy = analyzeFeatures(input('هل تعلم أن هذا الخطأ يكلفك 30%؟!', 'وصف'));
    expect(punchy.hookStrength).toBeGreaterThan(plain.hookStrength);
  });

  it('يدعم كلمات إنجليزية ويحدد اللغة', () => {
    const f = analyzeFeatures(input('5 mistakes killing your ads', 'Stop wasting budget on these targeting mistakes today.'));
    expect(['en', 'ar', 'mixed']).toContain(f.language);
  });

  it('يقلل الجودة عند وجود كلمات سبام', () => {
    const clean = analyze('نصيحة تسويقية بسيطة', 'اشرح المشكلة ثم قدّم الحل بخطوات واضحة', null);
    const spam = analyze('نصيحة تسويقية بسيطة', 'ربح مضمون 100% اشترك الآن!!! اربح المال بسرعة بدون جهد', null);
    expect(spam.prediction.features.spamRisk).toBeGreaterThan(0.15);
    const cleanTop = Math.max(...clean.prediction.platforms.map((p) => p.score));
    const spamTop = Math.max(...spam.prediction.platforms.map((p) => p.score));
    expect(spamTop).toBeLessThan(cleanTop);
  });
});

describe('توقعات المنصات', () => {
  it('يعيد توقعاً لكل منصة مع نطاق ثقة صالح', () => {
    const features = analyzeFeatures(input('تجربة', 'محتوى تجريبي للاختبار الآلي'));
    for (const p of PLATFORMS) {
      const f = predictPlatform(p, features, input('تجربة', 'محتوى تجريبي للاختبار الآلي'));
      expect(f.platformId).toBe(p.id);
      expect(f.confidence[0]).toBeLessThanOrEqual(f.confidence[1]);
      expect(f.reach).toBeGreaterThan(0);
      expect(f.score).toBeGreaterThanOrEqual(0);
      expect(f.score).toBeLessThanOrEqual(100);
      expect(Number.isFinite(f.likes)).toBe(true);
    }
  });

  it('تيك توك يرفض النص المجرد ويقبل الفيديو', () => {
    const text = analyze('موقف طريف', 'موقف مضحك حدث لي اليوم، ما رأيكم؟', null);
    const video = analyze('موقف طريف', 'موقف مضحك حدث لي اليوم، ما رأيكم؟', num({ duration: 22, width: 1080, height: 1920 }));
    const tiktokText = text.prediction.platforms.find((p) => p.platformId === 'tiktok')!;
    const tiktokVideo = video.prediction.platforms.find((p) => p.platformId === 'tiktok')!;
    expect(tiktokText.feasible).toBe(false);
    expect(tiktokVideo.feasible).toBe(true);
    expect(tiktokVideo.score).toBeGreaterThan(tiktokText.score);
  });

  it('إنستغرام يقبل الصورة ويرفض النص المجرد', () => {
    const none = analyze('منشور نصي', 'محتوى نصي بسيط بدون أي وسائط على الإطلاق', null);
    const image = analyze('منشور نصي', 'محتوى نصي بسيط بدون أي وسائط على الإطلاق', num({ kind: 'image', fileName: 'p.jpg', mimetype: 'image/jpeg', width: 1080, height: 1350 }));
    const txt = none.prediction.platforms.find((p) => p.platformId === 'instagram')!;
    const img = image.prediction.platforms.find((p) => p.platformId === 'instagram')!;
    expect(txt.feasible).toBe(false);
    expect(img.feasible).toBe(true);
  });

  it('يرشّح أفضل منصات حقيقية مرتبة', () => {
    const { prediction } = analyze('٣ أخطاء في الإعلانات', 'خصم 30% هذا الأسبوع! اطلب الآن. احفظ المنشور وساهم بنشره.', null);
    expect(prediction.bestPlatforms.length).toBeGreaterThan(0);
    for (const id of prediction.bestPlatforms) expect(PLATFORM_MAP[id]).toBeDefined();
    const best = prediction.platforms.find((p) => p.platformId === prediction.bestPlatforms[0])!;
    expect(best.score).toBeGreaterThan(0);
  });
});

describe('ثبات النتائج', () => {
  it('نفس المدخلات تعطي نفس التوقع (بذرة ثابتة)', () => {
    const a = analyze('اختبار الثبات', 'وصف ثابت لقياس الاتساق', null);
    const b = analyze('اختبار الثبات', 'وصف ثابت لقياس الاتساق', null);
    expect(a.prediction.platforms.map((p) => p.reach)).toEqual(b.prediction.platforms.map((p) => p.reach));
  });

  it('التوقعات تتغير مع تغيّر المحتوى', () => {
    const a = analyze('محتوى أول', 'نص مختلف تماماً عن الثاني', null);
    const b = analyze('محتوى ثانٍ', 'هذا نص آخر لا يشبه الأول إطلاقاً', null);
    expect(a.prediction.platforms.map((p) => p.reach)).not.toEqual(b.prediction.platforms.map((p) => p.reach));
  });
});
