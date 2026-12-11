/**
 * النموذج المحلي في المتصفح عبر Transformers.js.
 * - توليد النص: Qwen2.5-0.5B-Instruct عبر WebGPU (أو WASM كبديل).
 * - المشاعر: bert-base-multilingual-uncased-sentiment (يدعم العربية) عبر WASM.
 *
 * لا تغادر أي بيانات جهازك. التنزيل يحدث مرة واحدة ثم يُخزَّن في Cache API.
 */

import type { AIEnhancement, AIEnhancementInput, AISettings, AIStatus } from './types';
import { extractJson } from '../core/util';
import type { Category } from '../core/constants';

type ProgressCallback = (status: AIStatus) => void;

const VALID_CATEGORIES = new Set<string>([
  'comedy', 'marketing', 'educational', 'news', 'lifestyle', 'tech', 'food', 'travel', 'motivational', 'music',
  'sports', 'gaming', 'fashion', 'beauty', 'finance', 'parenting', 'art', 'religion', 'cars', 'pets',
  'storytelling', 'challenge', 'fitness', 'science',
]);

interface TransformersModule {
  pipeline: (task: string, model: string, options?: Record<string, unknown>) => Promise<unknown>;
  env: {
    allowLocalModels: boolean;
    allowRemoteModels: boolean;
    backends: { onnx: { wasm?: { wasmPaths?: unknown; numThreads?: number } } };
  };
}

let modulePromise: Promise<TransformersModule> | null = null;

async function loadTransformers(): Promise<TransformersModule> {
  if (!modulePromise) {
    modulePromise = import('@huggingface/transformers').then((mod) => {
      const m = mod as unknown as TransformersModule;
      // مهم: نحمّل ملفات WASM من الحزمة المحلية (تعمل دون إنترنت بعد أول تحميل)
      if (m.env.backends.onnx.wasm) {
        m.env.backends.onnx.wasm.numThreads = 1;
      }
      return m;
    });
  }
  return modulePromise;
}

interface ProgressInfo {
  status?: string;
  progress?: number;
  file?: string;
}

function makeProgressHandler(cb: ProgressCallback, label: string) {
  return (data: ProgressInfo) => {
    cb({
      provider: 'local',
      state: 'loading',
      message: data.status === 'progress' ? `تنزيل ${label}: ${data.file ?? ''}` : `${label}: ${data.status ?? '...'}`,
      progress: typeof data.progress === 'number' ? Math.round(data.progress) : undefined,
    });
  };
}

type TextGenFn = (messages: Array<{ role: string; content: string }>, opts: Record<string, unknown>) => Promise<Array<{ generated_text: Array<{ role: string; content: string }> | string }>>;

let generator: TextGenFn | null = null;
let generatorModel = '';
let generatorDevice = '';

export function webgpuAvailable(): boolean {
  return typeof navigator !== 'undefined' && 'gpu' in navigator;
}

/** توليد نص محلي مع تحميل كسول ورسائل تقدم واضحة. */
export async function enhanceWithLocal(
  input: AIEnhancementInput,
  settings: AISettings,
  onProgress: ProgressCallback,
  signal?: AbortSignal,
): Promise<AIEnhancement> {
  const started = performance.now();
  const mod = await loadTransformers();
  const device = webgpuAvailable() ? 'webgpu' : 'wasm';
  const model = settings.localModel;

  if (!generator || generatorModel !== model || generatorDevice !== device) {
    onProgress({ provider: 'local', state: 'loading', message: `تهيئة ${model} على ${device === 'webgpu' ? 'WebGPU' : 'CPU'}…` });
    const pipe = await mod.pipeline('text-generation', model, {
      device,
      dtype: device === 'webgpu' ? 'q4f16' : 'q4',
      progress_callback: makeProgressHandler(onProgress, model),
    });
    generator = pipe as unknown as TextGenFn;
    generatorModel = model;
    generatorDevice = device;
  }

  if (signal?.aborted) throw new Error('أُلغي الطلب');

  const system = 'أنت خبير نمو اجتماعي عربي. أجب بصيغة JSON صحيحة فقط بالعربية دون أي شرح أو أكواد markdown: {"hook": "...", "captions": ["...", "..."], "platformTip": "...", "audience": "...", "category": "...", "categoryReason": "...", "tone": "...", "risk": "...", "hashtags": ["#..."]}';
  const user = [
    `العنوان: ${input.title || '(بدون)'}`,
    `الوصف: ${input.caption || '(بدون)'}`,
    `التصنيف: ${input.category} | الهدف: ${input.goal} | المنصة: ${input.platform ?? 'غير محددة'}`,
    'أعطني هوكاً جديداً، نسختي وصف بديلتين، نصيحة منصة، وجمهوراً، ونبرة، و5 هاشتاقات.',
  ].join('\n');

  onProgress({ provider: 'local', state: 'loading', message: 'جارٍ التوليد محلياً…' });
  const output = await generator(
    [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
    { max_new_tokens: 420, temperature: 0.6, do_sample: true, top_p: 0.9, repetition_penalty: 1.1 },
  );

  let text = '';
  const first = output?.[0];
  if (first && Array.isArray(first.generated_text)) {
    const last = first.generated_text[first.generated_text.length - 1];
    text = typeof last === 'string' ? last : last?.content ?? '';
  } else if (first && typeof first.generated_text === 'string') {
    text = first.generated_text;
  }
  const parsed = extractJson<Record<string, unknown>>(text);
  if (!parsed) {
    throw new Error('لم يُنتج النموذج المحلي صيغة JSON صالحة. جرّب نموذج Pollinations أو أعد المحاولة.');
  }
  const categoryRaw = typeof parsed.category === 'string' && VALID_CATEGORIES.has(parsed.category) ? (parsed.category as Category) : null;
  const captions = Array.isArray(parsed.captions) ? parsed.captions.filter((c): c is string => typeof c === 'string') : [];
  const hashtags = Array.isArray(parsed.hashtags) ? parsed.hashtags.filter((h): h is string => typeof h === 'string') : [];
  const result: AIEnhancement = {
    provider: 'local',
    model,
    hook: typeof parsed.hook === 'string' ? parsed.hook.slice(0, 220) : '',
    captionVariants: captions.slice(0, 3).map((c) => c.slice(0, 2200)),
    platformTip: typeof parsed.platformTip === 'string' ? parsed.platformTip.slice(0, 400) : '',
    audienceNote: typeof parsed.audience === 'string' ? parsed.audience.slice(0, 300) : '',
    categoryHint: categoryRaw,
    categoryReason: typeof parsed.categoryReason === 'string' ? parsed.categoryReason.slice(0, 300) : '',
    toneNote: typeof parsed.tone === 'string' ? parsed.tone.slice(0, 300) : '',
    riskNote: typeof parsed.risk === 'string' ? parsed.risk.slice(0, 300) : '',
    hashtags: hashtags.map((h) => (h.startsWith('#') ? h : `#${h.replace(/^#+/, '')}`)).slice(0, 8),
    generatedAt: new Date().toISOString(),
    latencyMs: Math.round(performance.now() - started),
  };
  onProgress({ provider: 'local', state: 'ready', message: 'تم التوليد محلياً بنجاح' });
  return result;
}

type SentimentPipe = (text: string, options?: Record<string, unknown>) => Promise<Array<{ label: string; score: number }>>;

let sentimentPipe: SentimentPipe | null = null;

/**
 * مشاعر عبر نموذج BERT متعدد اللغات (يدعم العربية).
 * يُرجع توزيع نجوم 1..5 الذي نحوّله إلى درجة -1..1.
 */
export async function localSentiment(text: string, onProgress: ProgressCallback): Promise<{ score: number; label: string; confidence: number; stars: number } | null> {
  try {
    const mod = await loadTransformers();
    if (!sentimentPipe) {
      onProgress({ provider: 'local', state: 'loading', message: 'تهيئة نموذج المشاعر المحلي…' });
      const pipe = await mod.pipeline('text-classification', 'Xenova/bert-base-multilingual-uncased-sentiment', {
        dtype: 'q8',
        progress_callback: makeProgressHandler(onProgress, 'نموذج المشاعر'),
      });
      sentimentPipe = pipe as unknown as SentimentPipe;
    }
    const out = await sentimentPipe(text.slice(0, 512), { topk: 5 });
    if (!Array.isArray(out) || !out.length) return null;
    let weighted = 0;
    let total = 0;
    let best = out[0];
    for (const item of out) {
      const match = /(\d)\s*star/i.exec(item.label) ?? /label_(\d)/.exec(item.label);
      const stars = match ? Number(match[1]) : item.label.startsWith('POSITIVE') ? 5 : item.label.startsWith('NEGATIVE') ? 1 : 3;
      weighted += stars * item.score;
      total += item.score;
      if (item.score > best.score) best = item;
    }
    const avg = total > 0 ? weighted / total : 3;
    const score = (avg - 3) / 2;
    return {
      score,
      label: score > 0.15 ? 'positive' : score < -0.15 ? 'negative' : 'neutral',
      confidence: best.score,
      stars: avg,
    };
  } catch {
    return null;
  }
}

/** تنزيل النموذج مسبقاً حتى يعمل دون إنترنت لاحقاً. */
export async function warmupLocalModel(settings: AISettings, onProgress: ProgressCallback): Promise<void> {
  try {
    onProgress({ provider: 'local', state: 'loading', message: 'بدء تنزيل النموذج المحلي…' });
    const mod = await loadTransformers();
    const device = webgpuAvailable() ? 'webgpu' : 'wasm';
    const pipe = await mod.pipeline('text-generation', settings.localModel, {
      device,
      dtype: device === 'webgpu' ? 'q4f16' : 'q4',
      progress_callback: makeProgressHandler(onProgress, settings.localModel),
    });
    void pipe;
    onProgress({ provider: 'local', state: 'ready', message: 'النموذج المحلي جاهز ويعمل دون إنترنت.' });
  } catch (err) {
    onProgress({ provider: 'local', state: 'error', message: err instanceof Error ? err.message : 'فشل التهيئة' });
  }
}
