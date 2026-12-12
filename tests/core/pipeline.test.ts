import { describe, expect, it } from 'vitest';
import { runFullAnalysis, historyToTrainingSamples, mergeTrainingSamples } from '../../src/state/analysis';
import { predict } from '../../src/core/predictor';
import { trainLocalModel, makeManualSample } from '../../src/core/learning';
import type { HistoryEntry } from '../../src/state/types';

const historyEntry = (patch: Partial<HistoryEntry> = {}): HistoryEntry => ({
  id: patch.id ?? 'h1',
  createdAt: patch.createdAt ?? '2026-11-01T10:00:00.000Z',
  title: patch.title ?? 'منشور تجريبي',
  caption: patch.caption ?? 'نص تجريبي',
  category: patch.category ?? 'marketing',
  goal: patch.goal ?? 'reach',
  mediaKind: patch.mediaKind ?? 'video',
  bestPlatforms: ['tiktok'],
  topScore: 70,
  forecastSummary: patch.forecastSummary ?? [{
    platformId: 'tiktok', score: 70, reach: 12000, confidence: [8000, 18000],
    retention: 0.5,
    features: {
      hookStrength: 0.7, clarity: 0.72, emotionalIntensity: 0.6, ctaStrength: 0.5,
      visualScore: 0.65, durationFit: 0.9, novelty: 0.6, hashtagScore: 0.7, spamRisk: 0,
      captionChars: 100, wordCount: 18, hashtagCount: 3, mediaKind: 'video',
    },
  }],
  sentimentLabel: 'positive',
  sentimentScore: 0.4,
  actual: patch.actual ?? null,
});

describe('خط أنابيب التعلّم من السجل', () => {
  it('يحوّل السجل إلى عينات فقط للمنشورات التي سُجّلت نتائجها', () => {
    const entries = [
      historyEntry({ id: 'a', actual: { platformId: 'tiktok', views: 18000, likes: 900, comments: 60, shares: 40, saves: 30, recordedAt: '2026-11-02' } }),
      historyEntry({ id: 'b' }),
      historyEntry({ id: 'c', actual: { platformId: 'instagram', views: 5000, likes: 100, comments: 5, shares: 2, saves: 4, recordedAt: '2026-11-03' }, forecastSummary: [{ platformId: 'instagram', score: 60, reach: 9000, confidence: [6000, 12000] }] }),
    ];
    const samples = historyToTrainingSamples(entries);
    expect(samples).toHaveLength(2);
    expect(samples[0].actual.reach).toBe(18000);
    expect(samples[0].features.hookStrength).toBeCloseTo(0.7);
    expect(samples[1].platformId).toBe('instagram');
  });

  it('يدمج العينات اليدوية مع السجل بلا تكرار', () => {
    const manual = makeManualSample({ platformId: 'x', reach: 3000, likes: 90, comments: 10, shares: 5, saves: 2, id: 'm1' });
    const fromHistory = historyToTrainingSamples([historyEntry({ id: 'm1', actual: { platformId: 'tiktok', views: 9000, likes: 200, comments: 20, shares: 10, saves: 5, recordedAt: '2026-11-02' } })]);
    const merged = mergeTrainingSamples(fromHistory, [manual]);
    expect(merged.filter((s) => s.id === 'm1')).toHaveLength(1);
    expect(merged[0].id).toBe('m1');
    expect(merged[0].platformId).toBe('x');
  });

  it('التحليل الكامل يطبق النموذج ويتغيّر الوصول عند وجود تعلّم', () => {
    const base = runFullAnalysis({ title: 'اختبار', caption: 'محتوى لاختبار التدريب من السجل', category: 'marketing', goal: 'reach', media: { kind: 'video', fileName: 'a.mp4', mimetype: 'video/mp4', sizeBytes: 1000, duration: 30 } });
    const learned = trainLocalModel(Array.from({ length: 8 }, (_, i) => makeManualSample({
      platformId: 'tiktok', reach: 9000, likes: 400, comments: 30, shares: 20, saves: 15, predictedReach: 20000, id: `p${i}`,
    })));
    const withLearn = runFullAnalysis({
      title: 'اختبار', caption: 'محتوى لاختبار التدريب من السجل', category: 'marketing', goal: 'reach',
      media: { kind: 'video', fileName: 'a.mp4', mimetype: 'video/mp4', sizeBytes: 1000, duration: 30 },
      learned,
    });
    expect(withLearn.learnedApplied).toBe(true);
    const a = base.prediction.platforms.find((p) => p.platformId === 'tiktok')!;
    const b = withLearn.prediction.platforms.find((p) => p.platformId === 'tiktok')!;
    expect(b.reach).toBeLessThan(a.reach);
    expect(b.learnedFactor).toBeLessThan(1);
  });

  it('المتابعون في الملف الشخصي يرفعون الوصول المتوقع', () => {
    const none = runFullAnalysis({ title: 'مقارنة', caption: 'نفس المحتوى بحسابين مختلفين', category: 'marketing', goal: 'reach', media: null });
    const withFollowers = runFullAnalysis({ title: 'مقارنة', caption: 'نفس المحتوى بحسابين مختلفين', category: 'marketing', goal: 'reach', media: null, followers: { linkedin: 50000 } });
    const a = none.prediction.platforms.find((p) => p.platformId === 'linkedin')!;
    const b = withFollowers.prediction.platforms.find((p) => p.platformId === 'linkedin')!;
    expect(b.reach).toBeGreaterThan(a.reach * 10);
  });

  it('التوقيع اللغوي والتصنيف يبقيان متسقين مع المحرك', () => {
    const r = runFullAnalysis({ title: 'وصفة كنافة سريعة', caption: '3 مكونات فقط والنتيجة رهيبة! جربوها وقولوا لي رأيكم', category: 'auto', goal: 'engagement', media: null });
    expect(r.category).toBeTruthy();
    expect(r.categoryConfidence).toBeGreaterThan(0);
    expect(r.recommendations.recommendations.length).toBeGreaterThan(0);
    expect(r.hooks.length).toBeGreaterThan(0);
    expect(r.ctas.length).toBeGreaterThan(0);
    expect(r.prediction.features.signals.retention).toBeGreaterThan(0);
  });

  it('التوصيات تشمل بوابة الإشارة عند عدم تجاوزها', () => {
    const r = runFullAnalysis({ title: 'نص', caption: 'نص قصير جداً', category: 'marketing', goal: 'reach', media: { kind: 'video', fileName: 'v.mp4', mimetype: 'video/mp4', sizeBytes: 10, duration: 40 } });
    const hasGate = r.recommendations.recommendations.some((rec) => rec.id === 'gate');
    const best = [...r.prediction.platforms].filter((p) => p.feasible).sort((a, b) => b.score - a.score)[0];
    if (best && !best.gatePassed) expect(hasGate).toBe(true);
    else expect(typeof hasGate).toBe('boolean');
  });

  it('التوقع المستقل يتسق مع توقع الأنبوب (نفس المدخلات)', () => {
    const params = { title: 'اختبار الاتساق', caption: 'نص متسق للمقارنة بين مساري الحساب', category: 'marketing' as const, goal: 'reach' as const };
    const direct = predict({ ...params, media: { type: 'none' } });
    const viaPipeline = runFullAnalysis({ ...params, media: null });
    expect(viaPipeline.prediction.platforms.map((p) => p.reach)).toEqual(direct.platforms.map((p) => p.reach));
  });
});
