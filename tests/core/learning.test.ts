import { describe, expect, it } from 'vitest';
import {
  trainLocalModel, tuneLearnedModel, evaluateLearning, describeLearned, modelStatus,
  makeManualSample, validSample, samplesFromCsvRows, EMPTY_MODEL, LEARNING_BOUNDS,
  type TrainingSample,
} from '../../src/core/learning';
import { predict } from '../../src/core/predictor';

const sample = (patch: Partial<TrainingSample> = {}): TrainingSample => ({
  id: patch.id ?? `s-${Math.random().toString(36).slice(2, 8)}`,
  createdAt: patch.createdAt ?? new Date().toISOString(),
  platformId: patch.platformId ?? 'tiktok',
  features: {
    hookStrength: 0.7, clarity: 0.7, emotionalIntensity: 0.6, ctaStrength: 0.5,
    visualScore: 0.65, durationFit: 0.9, novelty: 0.6, hashtagScore: 0.7, spamRisk: 0,
    captionChars: 120, wordCount: 20, hashtagCount: 3, mediaKind: 'video',
    ...patch.features,
  },
  predicted: { reach: patch.predicted?.reach ?? 10000, engagementRate: patch.predicted?.engagementRate ?? 0.05 },
  actual: patch.actual ?? { reach: 10000, likes: 500, comments: 40, shares: 30, saves: 20 },
  category: patch.category ?? 'marketing',
  goal: patch.goal ?? 'reach',
  source: patch.source ?? 'manual',
});

describe('التعلّم المحلي', () => {
  it('لا نموذج من بيانات فارغة، والمعاملات محايدة', () => {
    const m = trainLocalModel([]);
    expect(m.n).toBe(0);
    expect(m.reachFactor).toBe(1);
    expect(m.maturity).toBe(0);
    expect(modelStatus(m).ready).toBe(false);
  });

  it('يفلتر العينات غير الصالحة', () => {
    expect(validSample({ platformId: 'tiktok' } as never)).toBe(false);
    expect(validSample({ platformId: 'nope', actual: { reach: 100 }, predicted: { reach: 100 }, features: {} } as never)).toBe(false);
    expect(validSample(sample())).toBe(true);
    const m = trainLocalModel([null as never, sample(), undefined as never]);
    expect(m.n).toBe(1);
    expect(validSample(null)).toBe(false);
  });

  it('يرفع معامل الوصول عند أداء أعلى من التوقع ويخفضه عند أقل', () => {
    const good = trainLocalModel([1, 2, 3, 4].map((i) => sample({ id: `g${i}`, actual: { reach: 20000, likes: 900, comments: 60, shares: 40, saves: 30 } })));
    expect(good.reachFactor).toBeGreaterThan(1.1);
    const bad = trainLocalModel([1, 2, 3, 4].map((i) => sample({ id: `b${i}`, actual: { reach: 3000, likes: 100, comments: 5, shares: 3, saves: 2 } })));
    expect(bad.reachFactor).toBeLessThan(0.9);
  });

  it('يحترم حدود الأمان مهما كانت البيانات متطرفة', () => {
    const extreme = trainLocalModel(Array.from({ length: 8 }, (_, i) => sample({
      id: `e${i}`, actual: { reach: 10_000_000, likes: 1, comments: 0, shares: 0, saves: 0 }, predicted: { reach: 20, engagementRate: 0.01 },
    })));
    expect(extreme.reachFactor).toBeLessThanOrEqual(LEARNING_BOUNDS.reachFactor[1]);
    expect(extreme.reachFactor).toBeGreaterThanOrEqual(LEARNING_BOUNDS.reachFactor[0]);
    expect(extreme.engagementFactor).toBeLessThanOrEqual(LEARNING_BOUNDS.engagementFactor[1]);
  });

  it('يقلّص نحو 1 مع قلة العينات (Shrinkage)', () => {
    const one = trainLocalModel([sample({ id: 'one', actual: { reach: 50000, likes: 1, comments: 0, shares: 0, saves: 0 } })]);
    const many = trainLocalModel(Array.from({ length: 12 }, (_, i) => sample({ id: `m${i}`, actual: { reach: 50000, likes: 1, comments: 0, shares: 0, saves: 0 } })));
    expect(one.reachFactor).toBeLessThan(many.reachFactor);
    expect(one.reachFactor).toBeGreaterThan(1);
  });

  it('يعلّم بصمة تفاعل جمهورك (مشاركات أكثر من لايكات)', () => {
    const m = trainLocalModel([1, 2, 3, 4].map((i) => sample({
      id: `p${i}`, actual: { reach: 8000, likes: 100, comments: 80, shares: 60, saves: 40 },
    })));
    // الافتراض العام 0.78 للايك؛ بعد التعلّم يجب أن ينخفض
    expect(m.interacts.likes).toBeLessThan(0.78);
    expect(m.interacts.shares).toBeGreaterThan(0.075);
    const total = m.interacts.likes + m.interacts.comments + m.interacts.shares + m.interacts.saves;
    expect(Math.abs(total - 1)).toBeLessThan(0.001);
  });

  it('يحسب معامل كل منصة على حدة', () => {
    const m = trainLocalModel([
      sample({ id: 'a1', platformId: 'tiktok', actual: { reach: 30000, likes: 1, comments: 0, shares: 0, saves: 0 } }),
      sample({ id: 'a2', platformId: 'tiktok', actual: { reach: 25000, likes: 1, comments: 0, shares: 0, saves: 0 } }),
      sample({ id: 'b1', platformId: 'linkedin', actual: { reach: 3000, likes: 1, comments: 0, shares: 0, saves: 0 } }),
      sample({ id: 'b2', platformId: 'linkedin', actual: { reach: 2500, likes: 1, comments: 0, shares: 0, saves: 0 } }),
    ]);
    expect(m.platformFactor.tiktok?.factor).toBeGreaterThan(1);
    expect(m.platformFactor.linkedin?.factor).toBeLessThan(1);
  });

  it('يقيس إكمال المشاهدة إذا أدخله المستخدم', () => {
    const m = trainLocalModel([
      sample({ id: 'r1', actual: { reach: 5000, likes: 1, comments: 0, shares: 0, saves: 0, retention: 0.6 } }),
      sample({ id: 'r2', actual: { reach: 5000, likes: 1, comments: 0, shares: 0, saves: 0, retention: 0.4 } }),
    ]);
    expect(m.meanRetention).toBeGreaterThan(0.45);
    expect(m.meanRetention).toBeLessThan(0.55);
  });

  it('تقييم Walk-forward يعيد مؤشرات منطقية', () => {
    const samples = Array.from({ length: 6 }, (_, i) => sample({
      id: `w${i}`, createdAt: new Date(Date.now() + i * 86400000).toISOString(),
      actual: { reach: 12000 + i * 500, likes: 200, comments: 20, shares: 10, saves: 8 },
    }));
    const m = trainLocalModel(samples);
    const res = evaluateLearning(samples, m);
    expect(res.n).toBe(6);
    expect(res.mape).not.toBeNull();
    expect(res.mape!).toBeGreaterThanOrEqual(0);
    expect(res.mape!).toBeLessThan(5);
  });

  it('شبكة الأمان لا تزيد الخطأ على بيانات صغيرة', () => {
    const samples = [
      sample({ id: 't1', createdAt: '2026-01-01', actual: { reach: 1000, likes: 1, comments: 0, shares: 0, saves: 0 } }),
      sample({ id: 't2', createdAt: '2026-01-02', actual: { reach: 40000, likes: 1, comments: 0, shares: 0, saves: 0 } }),
      sample({ id: 't3', createdAt: '2026-01-03', actual: { reach: 2000, likes: 1, comments: 0, shares: 0, saves: 0 } }),
    ];
    const raw = trainLocalModel(samples);
    const tuned = tuneLearnedModel(samples);
    const err = (m: typeof raw) => Math.abs(Math.log((10000 * m.reachFactor) / 2000));
    // المعامل المضبوط يجب أن يكون أقرب إلى 1 أو مساوياً عندما تكون البيانات متضاربة
    expect(Math.abs(tuned.reachFactor - 1)).toBeLessThanOrEqual(Math.abs(raw.reachFactor - 1) + 0.001);
    expect(err(tuned)).toBeGreaterThan(0);
  });

  it('الوصف العربي يتغير حسب اتجاه البيانات', () => {
    const good = describeLearned(trainLocalModel([1, 2, 3].map((i) => sample({ id: `d${i}`, actual: { reach: 25000, likes: 500, comments: 40, shares: 30, saves: 20 } }))));
    expect(good.some((s) => s.tone === 'pos')).toBe(true);
    const bad = describeLearned(trainLocalModel([1, 2, 3].map((i) => sample({ id: `n${i}`, actual: { reach: 2000, likes: 100, comments: 5, shares: 2, saves: 1 } }))));
    expect(bad.some((s) => s.tone === 'neg')).toBe(true);
    expect(describeLearned(EMPTY_MODEL)).toEqual([]);
  });

  it('حالة النموذج تتدرج مع عدد العينات', () => {
    expect(modelStatus(trainLocalModel([])).labelAr).toContain('لم يبدأ');
    const small = Array.from({ length: 5 }, (_, i) => sample({ id: `s${i}` }));
    expect(modelStatus(trainLocalModel(small)).ready).toBe(true);
    const big = Array.from({ length: 25 }, (_, i) => sample({ id: `b${i}` }));
    expect(modelStatus(trainLocalModel(big)).labelAr).toContain('ناضج');
  });

  it('العينة اليدوية صالحة وتقبل الميزات الجزئية', () => {
    const s = makeManualSample({ platformId: 'instagram', reach: 5000, likes: 200, comments: 10, shares: 5, saves: 8, retention: 0.5 });
    expect(validSample(s)).toBe(true);
    expect(s.actual.reach).toBe(5000);
    expect(s.features.hookStrength).toBeGreaterThan(0);
    expect(s.source).toBe('manual');
  });

  it('استيراد الصفوف يتجاهل غير الصالح ويضبط النسب', () => {
    const rows = samplesFromCsvRows([
      { platformId: 'tiktok', reach: 12000, likes: 400, retention: 55 },
      { platformId: 'instagram', views: 8000, likes: 200 } as never,
      { reach: 0 },
      { platformId: 'x', reach: -5 },
      { reach: 3000, title: 'صف بدون منصة' },
    ]);
    expect(rows).toHaveLength(3);
    expect(rows[0].actual.retention).toBeCloseTo(0.55, 2);
    expect(rows[1].platformId).toBe('instagram');
    expect(rows[2].platformId).toBe('instagram');
  });
});

describe('أثر التعلّم على التوقع', () => {
  it('يضيّق فترة الثقة بعد تعلّم كافٍ', () => {
    const base = predict({
      title: 'اختبار الثقة', caption: 'نص تجريبي لقياس أثر التعلّم على عرض النطاق',
      category: 'marketing', goal: 'reach', media: { type: 'video', duration: 30 },
    });
    const samples = Array.from({ length: 12 }, (_, i) => sample({
      id: `c${i}`, createdAt: new Date(Date.now() + i * 1000).toISOString(),
      actual: { reach: 12000, likes: 400, comments: 30, shares: 20, saves: 15 },
    }));
    const learned = trainLocalModel(samples);
    const withLearn = predict({
      title: 'اختبار الثقة', caption: 'نص تجريبي لقياس أثر التعلّم على عرض النطاق',
      category: 'marketing', goal: 'reach', media: { type: 'video', duration: 30 }, learned,
    });
    const w = (p: typeof base) => (p.platforms[0].confidence[1] - p.platforms[0].confidence[0]) / p.platforms[0].reach;
    expect(w(withLearn)).toBeLessThan(w(base));
    expect(withLearn.learnedApplied?.n).toBe(12);
  });

  it('التعلّم يغيّر توزيع التفاعل المتوقع (بصمة جمهورك)', () => {
    const base = predict({
      title: 'بصمة', caption: 'محتوى كافٍ لقياس توزيع التفاعل على المنصات',
      category: 'marketing', goal: 'engagement', media: { type: 'image' },
    });
    const samples = Array.from({ length: 6 }, (_, i) => sample({
      id: `q${i}`, actual: { reach: 10000, likes: 60, comments: 120, shares: 90, saves: 70 },
    }));
    const learned = trainLocalModel(samples);
    const withLearn = predict({
      title: 'بصمة', caption: 'محتوى كافٍ لقياس توزيع التفاعل على المنصات',
      category: 'marketing', goal: 'engagement', media: { type: 'image' }, learned,
    });
    const sharesBase = base.platforms[0].shares / base.platforms[0].reach;
    const sharesLearned = withLearn.platforms[0].shares / withLearn.platforms[0].reach;
    expect(sharesLearned).toBeGreaterThan(sharesBase);
  });

  it('لا يطبّق التعلّم قبل 3 عينات', () => {
    const samples = Array.from({ length: 2 }, (_, i) => sample({ id: `z${i}` }));
    const learned = trainLocalModel(samples);
    const r = predict({
      title: 'اختبار', caption: 'نص اختبار التطبيق المبكر للتعلّم', category: 'marketing', goal: 'reach', media: { type: 'video', duration: 25 }, learned,
    });
    expect(r.learnedApplied).toBeNull();
  });
});
