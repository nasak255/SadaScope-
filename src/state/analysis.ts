/**
 * خط أنابيب التحليل الكامل — يجمع النواة في حزمة واحدة قابلة للعرض والاختبار.
 */

import { classifyContent, analyzeLanguageStyle, suggestHooks, suggestCTAs, suggestHashtags } from '../core/heuristics';
import { predict, type ContentInput, type PredictionResult } from '../core/predictor';
import { analyzeSentiment, type SentimentResult } from '../core/sentiment';
import { buildRecommendations, type RecommendationBundle } from '../core/recommend';
import { calibrateFromHistory, applyCalibration, type PastResult, type CalibrationStats } from '../core/confidence';
import type { Category } from '../core/constants';
import type { MediaMeta, Goal } from './types';
import type { PlatformId } from '../core/platforms';

export interface FullAnalysis {
  prediction: PredictionResult;
  sentiment: SentimentResult;
  recommendations: RecommendationBundle;
  category: Category;
  categoryConfidence: number;
  categoryAlternatives: Array<{ category: Category; score: number }>;
  languageStyle: ReturnType<typeof analyzeLanguageStyle>;
  hooks: string[];
  ctas: string[];
  hashtags: string[];
  calibration: CalibrationStats;
  historyToPastResults: PastResult[];
  generatedAt: string;
  input: ContentInput;
}

export function historyToPastResults(history: Array<{
  id: string; createdAt: string; actual?: { platformId: PlatformId; views: number; likes: number; comments: number; shares: number; saves: number; recordedAt: string } | null;
  forecastSummary: Array<{ platformId: PlatformId; reach: number }>;
  topScore: number;
}>): PastResult[] {
  const out: PastResult[] = [];
  for (const h of history) {
    if (!h.actual) continue;
    const forecast = h.forecastSummary.find((f) => f.platformId === h.actual!.platformId);
    if (!forecast) continue;
    out.push({
      id: h.id,
      createdAt: h.createdAt,
      platformId: h.actual.platformId,
      predicted: {
        reach: forecast.reach,
        likes: Math.round(forecast.reach * 0.05),
        comments: Math.round(forecast.reach * 0.008),
        shares: Math.round(forecast.reach * 0.006),
        saves: Math.round(forecast.reach * 0.006),
      },
      actual: {
        reach: h.actual.views,
        likes: h.actual.likes,
        comments: h.actual.comments,
        shares: h.actual.shares,
        saves: h.actual.saves,
      },
    });
  }
  return out;
}

export function runFullAnalysis(params: {
  title: string;
  caption: string;
  category: Category | 'auto';
  goal: Goal;
  media: MediaMeta | null;
  history?: Parameters<typeof historyToPastResults>[0];
  applyCalibrationToResults?: boolean;
}): FullAnalysis {
  const { title, caption, category, goal, media, history = [], applyCalibrationToResults = true } = params;
  const visual = media?.frames ? { warmth: media.frames.warmth, brightness: media.frames.brightness, saturation: media.frames.saturation } : undefined;
  const classification = classifyContent(title, caption, { visual });
  const finalCategory: Category = category === 'auto' ? classification.category : category;
  const langStyle = analyzeLanguageStyle(`${title} ${caption}`, 'ar');
  const input: ContentInput = {
    title,
    caption,
    category: finalCategory,
    goal,
    media: media
      ? {
        type: media.kind,
        fileName: media.fileName,
        mimetype: media.mimetype,
        width: media.width,
        height: media.height,
        duration: media.duration,
        sizeBytes: media.sizeBytes,
        fps: media.fps,
        thumbnailDataUrl: media.thumbnail,
        frames: media.frames,
      }
      : { type: 'none' },
  };
  let prediction = predict(input);
  const past = historyToPastResults(history);
  const calibration = calibrateFromHistory(past);
  if (applyCalibrationToResults) prediction = applyCalibration(prediction, calibration);
  const sentiment = analyzeSentiment(`${title} ${caption}`);
  const recommendations = buildRecommendations(prediction, sentiment, {
    category: finalCategory,
    lang: 'ar',
    caption,
    title,
    goal,
  });
  return {
    prediction,
    sentiment,
    recommendations,
    category: finalCategory,
    categoryConfidence: classification.confidence,
    categoryAlternatives: classification.scores,
    languageStyle: langStyle,
    hooks: suggestHooks(title, caption, 'ar', finalCategory),
    ctas: suggestCTAs('ar', finalCategory),
    hashtags: suggestHashtags(title, caption, 'ar', finalCategory),
    calibration,
    historyToPastResults: past,
    generatedAt: new Date().toISOString(),
    input,
  };
}

/** أفضل منصة وفق الهدف */
export function bestForGoal(prediction: PredictionResult, goal: Goal): PlatformId | null {
  const feasible = prediction.platforms.filter((p) => p.feasible);
  if (!feasible.length) return null;
  const scored = feasible.map((p) => {
    const base = p.score;
    const adjust =
      goal === 'reach' ? p.reach / 200 : goal === 'engagement' ? p.engagementRate * 1000 : goal === 'followers' ? p.saves / 2 : p.comments;
    return { id: p.platformId, v: base + adjust * 0.05 };
  });
  scored.sort((a, b) => b.v - a.v);
  return scored[0]?.id ?? null;
}
