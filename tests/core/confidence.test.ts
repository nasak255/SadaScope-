import { describe, expect, it } from 'vitest';
import { calibrateFromHistory, applyCalibration, confidenceLabel, type PastResult } from '../../src/core/confidence';
import { runFullAnalysis } from '../../src/state/analysis';

const past = (predicted: number, actual: number, id = 'x'): PastResult => ({
  id,
  createdAt: new Date().toISOString(),
  platformId: 'instagram',
  predicted: { reach: predicted, likes: 0, comments: 0, shares: 0, saves: 0 },
  actual: { reach: actual, likes: 0, comments: 0, shares: 0, saves: 0 },
});

describe('المعايرة وفترات الثقة', () => {
  it('لا تعاير قبل 3 نتائج فعلية', () => {
    const c = calibrateFromHistory([past(1000, 1200), past(500, 400)]);
    expect(c.samples).toBe(2);
    expect(c.factor).toBe(1);
    expect(c.ready).toBe(false);
  });

  it('تعاير وترفع العامل عند تجاوز التوقعات', () => {
    const c = calibrateFromHistory([past(1000, 1500), past(800, 1200), past(600, 900), past(400, 600)]);
    expect(c.samples).toBe(4);
    expect(c.ready).toBe(true);
    expect(c.factor).toBeGreaterThan(1);
    expect(c.factor).toBeLessThanOrEqual(1.4);
  });

  it('تخفض العامل عند تدني النتائج الفعلية', () => {
    const c = calibrateFromHistory([past(1000, 400), past(800, 320), past(600, 240)]);
    expect(c.factor).toBeLessThan(1);
    expect(c.factor).toBeGreaterThanOrEqual(0.6);
  });

  it('applyCalibration يحافظ على بنية التوقع وصحة النطاقات', () => {
    const r = runFullAnalysis({ title: 'اختبار', caption: 'محتوى اختبار المعايرة', category: 'auto', goal: 'reach', media: null });
    const c = calibrateFromHistory([past(1000, 500), past(800, 400), past(600, 300), past(900, 450)]);
    const out = applyCalibration(r.prediction, c);
    expect(out.platforms).toHaveLength(r.prediction.platforms.length);
    for (const p of out.platforms) {
      expect(p.reach).toBeGreaterThan(0);
      expect(p.confidence[0]).toBeGreaterThan(0);
      expect(p.confidence[0]).toBeLessThanOrEqual(p.confidence[1]);
    }
  });

  it('confidenceLabel يعيد مستوى وتسمية عربية', () => {
    const r = runFullAnalysis({ title: 'اختبار', caption: 'نص اختبار الثقة', category: 'auto', goal: 'reach', media: null });
    const c = confidenceLabel(r.prediction.platforms[0]);
    expect(['high', 'medium', 'low']).toContain(c.level);
    expect(c.label.length).toBeGreaterThan(0);
  });
});
