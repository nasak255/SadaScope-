/**
 * طبقة الذكاء الاصطناعي الاختيارية.
 *
 * مبدأ SadaScope: التحليل الأساسي (التوقع، المشاعر، التوصيات، التصنيف) يعمل محلياً
 * بالكامل وبلا إنترنت. هذه الطبقة *إضافية* تُستخدم فقط عند تفعيل المستخدم لها:
 *
 *  – "Pollinations AI": منصة توليد مفتوحة المصدر (https://pollinations.ai) تقدّم
 *    واجهة متوافقة مع OpenAI. النموذج الافتراضي المجاني مفتوح الأوزان (GPT-OSS 20B).
 *    يُرسل النص (العنوان/الوصف) فقط — لا تُرسل الصور أو الفيديو أو أي ملفات.
 *
 *  – "محلي (WebGPU)": Qwen2.5-0.5B-Instruct يعمل داخل المتصفح عبر Transformers.js.
 *    لا يغادر أي بايت جهازك، لكنه يحتاج تنزيل النموذج مرة واحدة (~400MB).
 */

import type { Category, LangCode } from '../core/constants';
import type { PlatformId } from '../core/platforms';

export type AIProviderId = 'pollinations' | 'local' | 'off';

export interface AISettings {
  provider: AIProviderId;
  /** نموذج Pollinations — الافتراضي مفتوح الأوزان */
  pollinationsModel: string;
  /** مفتاح اختياري لرفع حدود الاستخدام (لا يُخزَّن إلا محلياً في المتصفح) */
  pollinationsKey: string;
  /** نموذج محلي */
  localModel: string;
  /** استخدام نموذج محلي للمشاعر عند توفره */
  useLocalSentimentModel: boolean;
  language: LangCode;
  consent: boolean;
}

export const DEFAULT_AI_SETTINGS: AISettings = {
  provider: 'pollinations',
  pollinationsModel: 'openai',
  pollinationsKey: '',
  localModel: 'onnx-community/Qwen2.5-0.5B-Instruct',
  useLocalSentimentModel: true,
  language: 'ar',
  consent: false,
};

export interface AIEnhancementInput {
  title: string;
  caption: string;
  category: Category;
  goal: string;
  platform: PlatformId | null;
  metrics: {
    hook: number;
    clarity: number;
    cta: number;
    emotion: number;
    sentimentLabel: string;
    sentimentScore: number;
  };
  topPlatforms: PlatformId[];
}

export interface AIEnhancement {
  provider: AIProviderId;
  model: string;
  hook: string;
  captionVariants: string[];
  platformTip: string;
  audienceNote: string;
  categoryHint: Category | null;
  categoryReason: string;
  toneNote: string;
  riskNote: string;
  hashtags: string[];
  generatedAt: string;
  latencyMs: number;
}

export interface AIStatus {
  provider: AIProviderId;
  state: 'idle' | 'loading' | 'ready' | 'error';
  message: string;
  progress?: number;
}

export const AI_PROVIDER_LABEL: Record<AIProviderId, string> = {
  pollinations: 'Pollinations AI',
  local: 'نموذج محلي (WebGPU)',
  off: 'معطّل',
};

export const POLLINATIONS_MODELS: Array<{ id: string; label: string; note: string }> = [
  { id: 'openai', label: 'GPT-OSS 20B (مفتوح الأوزان)', note: 'الافتراضي — مجاني بلا مفتاح، حدود معدل يومية' },
  { id: 'openai-fast', label: 'GPT-OSS (سريع)', note: 'أخف وأسرع للتوصيات القصيرة' },
  { id: 'mistral', label: 'Mistral Small', note: 'نموذج أوروبي مفتوح، جيد للعربية' },
  { id: 'qwen-coder', label: 'Qwen Coder', note: 'مخصص للتقنية والبرمجة' },
];

export const LOCAL_MODELS: Array<{ id: string; label: string; size: string }> = [
  { id: 'onnx-community/Qwen2.5-0.5B-Instruct', label: 'Qwen2.5 0.5B Instruct', size: '≈‎420MB' },
  { id: 'onnx-community/Qwen2.5-1.5B-Instruct', label: 'Qwen2.5 1.5B Instruct (أدق)', size: '≈‎1.1GB' },
];

/** حد أقصى للنص المُرسل إلى أي مزوّد خارجي (حماية الخصوصية) */
export const MAX_REMOTE_CHARS = 1400;
