/**
 * خط أنابيب التحليل الكامل — يجمع النواة في حزمة واحدة قابلة للعرض والاختبار.
 */

import { classifyContent, analyzeLanguageStyle, suggestHooks, suggestCTAs, suggestHashtags } from '../core/heuristics';
import { predict, analyzeFeatures, type ContentInput, type PredictionResult } from '../core/predictor';
import { getAlgorithm } from '../core/algorithms';
import { analyzeSentiment, type SentimentResult } from '../core/sentiment';
import { buildRecommendations, type RecommendationBundle } from '../core/recommend';
import { calibrateFromHistory } from '../core/confidence';
import { trainLocalModel, type LearnedModel, type TrainingSample } from '../core/learning';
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
  calibration: ReturnType<typeof calibrateFromHistory>;
  /** النموذج المتعلَّم من بياناتك المحلية، وما إذا طُبِّق */
  learned: LearnedModel;
  learnedApplied: boolean;
  historyToPastResults: ReturnType<typeof calibrateFromHistory> extends never ? never : import('../core/confidence').PastResult[];
  generatedAt: string;
  input: ContentInput;
}

/** من سجل العروض إلى عينات تدريب — كل سجل يحمل ميزاته الملتقطة وقت التحليل */
export function historyToTrainingSamples(history: Array<{
  id: string;
  createdAt: string;
  category: Category;
  goal: Goal;
  actual?: { platformId: PlatformId; views: number; likes: number; comments: number; shares: number; saves: number; recordedAt: string } | null;
  forecastSummary: Array<{ platformId: PlatformId; reach: number; score?: number; features?: TrainingSample['features']; retention?: number }>;
  mediaKind?: string;
}>): TrainingSample[] {
  const out: TrainingSample[] = [];
  for (const h of history) {
    if (!h.actual) continue;
    const forecast = h.forecastSummary.find((f) => f.platformId === h.actual!.platformId);
    if (!forecast) continue;
    out.push({
      id: h.id,
      createdAt: h.createdAt,
      platformId: h.actual.platformId,
      features: forecast.features ?? {
        hookStrength: 0.55, clarity: 0.7, emotionalIntensity: 0.5, ctaStrength: 0.45,
        visualScore: 0.6, durationFit: 0.8, novelty: 0.6, hashtagScore: 0.6, spamRisk: 0,
        captionChars: 0, wordCount: 0, hashtagCount: 0, mediaKind: 'none',
      },
      predicted: { reach: forecast.reach, engagementRate: 0.05 },
      actual: {
        reach: h.actual.views,
        likes: h.actual.likes,
        comments: h.actual.comments,
        shares: h.actual.shares,
        saves: h.actual.saves,
        retention: forecast.retention,
      },
      category: h.category,
      goal: h.goal,
      source: 'history',
    });
  }
  return out;
}

/** يُدمج عينات السجل مع العينات اليدوية/المستوردة (المستوردة لها الأولوية) */
export function mergeTrainingSamples(historySamples: TrainingSample[], manual: TrainingSample[] = []): TrainingSample[] {
  const seen = new Set(manual.map((s) => s.id));
  return [...manual, ...historySamples.filter((s) => !seen.has(s.id))];
}

export function runFullAnalysis(params: {
  title: string;
  caption: string;
  category: Category | 'auto';
  goal: Goal;
  media: MediaMeta | null;
  history?: Parameters<typeof historyToTrainingSamples>[0];
  training?: TrainingSample[];
  learned?: LearnedModel | null;
  followers?: Partial<Record<PlatformId, number>>;
  postsPerWeek?: number;
}): FullAnalysis {
  const { title, caption, category, goal, media } = params;
  const history = params.history ?? [];
  const visual = media?.frames ? { warmth: media.frames.warmth, brightness: media.frames.brightness, saturation: media.frames.saturation } : undefined;
  const classification = classifyContent(title, caption, { visual });
  const finalCategory: Category = category === 'auto' ? classification.category : category;
  const langStyle = analyzeLanguageStyle(`${title} ${caption}`, 'ar');

  const historySamples = historyToTrainingSamples(history);
  const samples = mergeTrainingSamples(historySamples, params.training ?? []);
  const learned = params.learned ?? trainLocalModel(samples);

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
    followers: params.followers,
    postsPerWeek: params.postsPerWeek,
    learned,
  };
  const prediction = predict(input);
  const calibration = calibrateFromHistory(historySamples.map((s) => ({
    id: s.id,
    createdAt: s.createdAt,
    platformId: s.platformId,
    predicted: { reach: s.predicted.reach, likes: 0, comments: 0, shares: 0, saves: 0 },
    actual: { reach: s.actual.reach, likes: s.actual.likes, comments: s.actual.comments, shares: s.actual.shares, saves: s.actual.saves },
  })));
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
    learned,
    learnedApplied: prediction.learnedApplied !== null,
    historyToPastResults: historySamples.map((s) => ({
      id: s.id,
      createdAt: s.createdAt,
      platformId: s.platformId,
      predicted: { reach: s.predicted.reach, likes: 0, comments: 0, shares: 0, saves: 0 },
      actual: { reach: s.actual.reach, likes: s.actual.likes, comments: s.actual.comments, shares: s.actual.shares, saves: s.actual.saves },
    })),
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

/** ملخص إشارات المنصة لبطاقة النتيجة */
export function platformGateSummary(platformId: PlatformId, gateValue: number): { label: string; note: string } {
  const algo = getAlgorithm(platformId);
  return {
    label: `بوابة ${algo.gate.labelAr}`,
    note: `قيمة إشارتك ${Math.round(gateValue * 100)}% مقابل عتبة ${Math.round(algo.gate.threshold * 100)}%`,
  };
}

/** المستخدم يغيّر ميزة → ماذا يتغيّر في الإشارات قبل إعادة الحساب الكامل */
export function quickSignalPreview(params: { title: string; caption: string; category: Category; goal: Goal; media: MediaMeta | null }) {
  const features = analyzeFeatures({
    title: params.title,
    caption: params.caption,
    category: params.category,
    goal: params.goal,
    media: params.media
      ? { type: params.media.kind, duration: params.media.duration, frames: params.media.frames, width: params.media.width, height: params.media.height }
      : { type: 'none' },
  });
  return { signals: features.signals, levers: features.levers };
}
