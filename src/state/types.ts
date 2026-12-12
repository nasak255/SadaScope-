import type { Category, LangCode } from '../core/constants';
import type { MediaType, PlatformId } from '../core/platforms';
import type { FrameFeatures } from '../core/predictor';
import type { AIEnhancement, AISettings } from '../ai/types';

export type Goal = 'reach' | 'engagement' | 'followers' | 'sales';

export interface Profile {
  name: string;
  niche: Category;
  goal: Goal;
  followers: Partial<Record<PlatformId, number>>;
  language: LangCode;
  postingFrequency: 1 | 2 | 3 | 5 | 7;
  audienceAge: '13-17' | '18-24' | '25-34' | '35-44' | '45+';
  audienceGender: 'all' | 'female' | 'male';
  country: string;
}

export const DEFAULT_PROFILE: Profile = {
  name: '',
  niche: 'marketing',
  goal: 'engagement',
  followers: {},
  language: 'ar',
  postingFrequency: 3,
  audienceAge: '18-24',
  audienceGender: 'all',
  country: 'SA',
};

export interface MediaMeta {
  kind: MediaType;
  fileName: string;
  mimetype: string;
  sizeBytes: number;
  width?: number;
  height?: number;
  duration?: number;
  fps?: number;
  thumbnail?: string;
  frames?: FrameFeatures;
}

export interface Draft {
  id: string;
  createdAt: string;
  updatedAt: string;
  title: string;
  caption: string;
  category: Category;
  goal: Goal;
  media: MediaMeta | null;
  ai?: AIEnhancement | null;
}

export interface HistoryEntry {
  id: string;
  createdAt: string;
  title: string;
  caption: string;
  category: Category;
  goal: Goal;
  mediaKind: MediaType | 'none';
  thumbnail?: string;
  bestPlatforms: PlatformId[];
  topScore: number;
  forecastSummary: Array<{
    platformId: PlatformId;
    score: number;
    reach: number;
    confidence: [number, number];
    /** لقطة ميزات المحتوى وقت التحليل — تُستخدم لتعلّم النموذج لاحقاً */
    features?: import('../core/learning').TrainingSample['features'];
    /** نسبة إكمال المشاهدة المتوقعة وقتها (0..1) */
    retention?: number;
  }>;
  sentimentLabel: string;
  sentimentScore: number;
  /** النتائج الفعلية بعد النشر (اختياري) */
  actual?: {
    platformId: PlatformId;
    views: number;
    likes: number;
    comments: number;
    shares: number;
    saves: number;
    recordedAt: string;
  } | null;
  aiUsed?: boolean;
}

export interface AppSettings {
  theme: 'dark' | 'light';
  fontSize: 'normal' | 'large' | 'xlarge';
  reduceMotion: boolean;
  ai: AISettings;
  lastExportAt?: string;
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  fontSize: 'normal',
  reduceMotion: false,
  ai: {
    // الافتراضي: معطّل — لا شبكة إطلاقاً حتى يختار المستخدم صراحةً
    provider: 'off',
    pollinationsModel: 'openai',
    pollinationsKey: '',
    localModel: 'onnx-community/Qwen2.5-0.5B-Instruct',
    useLocalSentimentModel: true,
    language: 'ar',
    consent: false,
  },
};
