/**
 * تقييم ثقة التوقع + معايرة ذاتية من سجل المستخدم المحلي.
 *
 * لا تُستخدم بيانات أحد غيرك: كل الأرقام تعود إلى localStorage في جهازك.
 */

import type { PredictionResult, PlatformForecast } from './predictor';
import type { PlatformId } from './platforms';
import { clamp } from './util';

export interface PastResult {
  id: string;
  createdAt: string;
  platformId: PlatformId;
  predicted: { reach: number; likes: number; comments: number; shares: number; saves: number };
  actual: { reach: number; likes: number; comments: number; shares: number; saves: number };
  note?: string;
}

export interface CalibrationStats {
  samples: number;
  /** متوسط نسبة الفعلي إلى المتوقع للوصول */
  reachRatio: number;
  /** متوسط نسبة الفعلي إلى المتوقع للتفاعل الكلي */
  engagementRatio: number;
  /** لوغاريتم خطأ النسبة (RMSE) */
  errorRmse: number;
  byPlatform: Partial<Record<PlatformId, { samples: number; reachRatio: number }>>;
  /** معامل تصحيح مضروب في التوقعات بعد كفاية العينات (1 = بلا تعديل) */
  factor: number;
  /** هل العينات كافية للمعايرة؟ (≥3 نتائج فعلية) */
  ready: boolean;
}

export function calibrateFromHistory(history: PastResult[]): CalibrationStats {
  const valid = history.filter((h) => h.predicted.reach > 0 && h.actual.reach >= 0);
  const ratios = valid.map((h) => h.actual.reach / h.predicted.reach).filter((r) => Number.isFinite(r) && r > 0);
  const engRatios = valid
    .map((h) => {
      const predEng = h.predicted.likes + h.predicted.comments + h.predicted.shares + h.predicted.saves;
      const actEng = h.actual.likes + h.actual.comments + h.actual.shares + h.actual.saves;
      return predEng > 0 ? actEng / predEng : NaN;
    })
    .filter((r) => Number.isFinite(r) && r > 0);
  const avg = (arr: number[]) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 1);
  const logErrors = ratios.map((r) => Math.log(r));
  const rmse = logErrors.length
    ? Math.sqrt(logErrors.reduce((a, b) => a + b * b, 0) / logErrors.length)
    : 0.5;
  const byPlatform: CalibrationStats['byPlatform'] = {};
  for (const item of valid) {
    const entry = byPlatform[item.platformId] ?? { samples: 0, reachRatio: 0 };
    entry.samples++;
    entry.reachRatio += item.actual.reach / item.predicted.reach;
    byPlatform[item.platformId] = entry;
  }
  for (const key of Object.keys(byPlatform) as PlatformId[]) {
    const e = byPlatform[key]!;
    if (e.samples) e.reachRatio /= e.samples;
  }
  const reachRatio = avg(ratios);
  const ready = valid.length >= 3;
  const factor = valid.length === 0 ? 1 : clamp(reachRatio, 0.6, 1.4);
  return {
    samples: valid.length,
    reachRatio,
    engagementRatio: avg(engRatios),
    errorRmse: rmse,
    byPlatform,
    factor,
    ready,
  };
}

/** ثقة إجمالية 0..1 تعتمد على اتساع فترة الثقة + عدد العينات */
export function confidenceLabel(forecast: PlatformForecast): { level: 'high' | 'medium' | 'low'; label: string } {
  const width = (forecast.confidence[1] - forecast.confidence[0]) / Math.max(1, forecast.reach);
  if (width < 1.4 && forecast.confidenceLevel > 0.76) return { level: 'high', label: 'ثقة عالية' };
  if (width < 2.4) return { level: 'medium', label: 'ثقة متوسطة' };
  return { level: 'low', label: 'ثقة منخفضة' };
}

/** تطبيق المعايرة على توقعات جديدة */
export function applyCalibration(prediction: PredictionResult, stats: CalibrationStats): PredictionResult {
  if (stats.samples < 3) return prediction;
  const factor = Math.min(2, Math.max(0.5, stats.reachRatio));
  const scoreFactor = 1 + (Math.log2(factor) * 4) / 100;
  return {
    ...prediction,
    platforms: prediction.platforms.map((p) => {
      const local = stats.byPlatform[p.platformId];
      const localFactor = local && local.samples >= 2 ? Math.sqrt(local.reachRatio * factor) : factor;
      const reach = Math.round(p.reach * localFactor);
      return {
        ...p,
        reach,
        impressions: Math.round(p.impressions * localFactor),
        views: Math.round(p.views * localFactor),
        likes: Math.round(p.likes * localFactor),
        comments: Math.round(p.comments * localFactor),
        shares: Math.round(p.shares * localFactor),
        saves: Math.round(p.saves * localFactor),
        confidence: [Math.round(p.confidence[0] * localFactor), Math.round(p.confidence[1] * localFactor)],
        score: Math.min(99, Math.round(p.score * scoreFactor)),
      };
    }),
  };
}
