/**
 * مزوّد Pollinations AI — واجهة متوافقة مع OpenAI.
 * التوثيق: https://github.com/pollinations/pollinations/blob/main/APIDOCS.md
 *
 * لا يُرسل إلا نص العنوان/الوصف بعد موافقة المستخدم، ولا يُخزَّن أي شيء خارج المتصفح.
 */

import { MAX_REMOTE_CHARS, type AIEnhancement, type AIEnhancementInput, type AISettings } from './types';
import { extractJson } from '../core/util';
import type { Category } from '../core/constants';

const BASE = 'https://text.pollinations.ai';

export interface PollinationsChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export class PollinationsError extends Error {
  status?: number;
  retryAfterSec?: number;
  constructor(message: string, status?: number, retryAfterSec?: number) {
    super(message);
    this.name = 'PollinationsError';
    this.status = status;
    this.retryAfterSec = retryAfterSec;
  }
}

function clampText(text: string): string {
  return text.length > MAX_REMOTE_CHARS ? text.slice(0, MAX_REMOTE_CHARS) : text;
}

function buildPrompt(input: AIEnhancementInput): PollinationsChatMessage[] {
  const system = [
    'أنت خبير نمو اجتماعي عربي تعمل داخل أداة SadaScope لتحليل المحتوى.',
    'أجب بالعربية الفصحى المبسطة حصراً وبصيغة JSON صحيحة فقط دون أي شرح إضافي أو أكواد markdown.',
    'المخطط المطلوب:',
    '{"hook": string (أول 3 ثوانٍ/أول سطر جذاب لا يتجاوز 12 كلمة),',
    ' "captions": string[2] (نسختان بديلتان للوصف، كل واحدة لا تتجاوز 280 حرفاً),',
    ' "platformTip": string (نصيحة واحدة محددة للمنصة الأفضل),',
    ' "audience": string (وصف الجمهور الأنسب في جملة واحدة),',
    ' "category": "comedy|marketing|educational|news|lifestyle|tech|food|travel|motivational|music|sports|gaming|fashion|beauty|finance|parenting|art|religion|cars|pets|storytelling|challenge|fitness|science" أو null,',
    ' "categoryReason": string, "tone": string (نصيحة نبرة), "risk": string (تحذير مخاطرة أو مأرب سياسة إن وُجد وإلا ""),',
    ' "hashtags": string[5] (هاشتاقات عربية/إنجليزية مناسبة)}',
    'التزم بالواقعية: لا تَعِد بأرقام مضمونة، ولا تخرج عن المخطط.',
  ].join(' ');

  const user = [
    `العنوان: ${clampText(input.title || '(بدون عنوان)')}`,
    `الوصف: ${clampText(input.caption || '(بدون وصف)')}`,
    `التصنيف المقترح: ${input.category}`,
    `الهدف: ${input.goal}`,
    `المنصة الأفضل حالياً: ${input.platform ?? 'غير محددة'}`,
    `مؤشرات محلية: الهوك ${Math.round(input.metrics.hook * 100)}/100، الوضوح ${Math.round(input.metrics.clarity * 100)}/100، CTA ${Math.round(input.metrics.cta * 100)}/100، العاطفة ${Math.round(input.metrics.emotion * 100)}/100، المشاعر ${input.metrics.sentimentLabel} (${input.metrics.sentimentScore.toFixed(2)}).`,
    `المنصات المرشحة: ${input.topPlatforms.join(', ')}`,
    'اقترح تحسينات حقيقية قابلة للتطبيق، ولا تكرر النص كما هو.',
  ].join('\n');

  return [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ];
}

interface RawAIResponse {
  hook?: string;
  captions?: string[];
  platformTip?: string;
  audience?: string;
  category?: string;
  categoryReason?: string;
  tone?: string;
  risk?: string;
  hashtags?: string[];
}

const VALID_CATEGORIES = new Set<string>([
  'comedy', 'marketing', 'educational', 'news', 'lifestyle', 'tech', 'food', 'travel', 'motivational', 'music',
  'sports', 'gaming', 'fashion', 'beauty', 'finance', 'parenting', 'art', 'religion', 'cars', 'pets',
  'storytelling', 'challenge', 'fitness', 'science',
]);

export async function listPollinationsModels(): Promise<string[]> {
  try {
    const res = await fetch(`${BASE}/models`, { headers: { accept: 'application/json' } });
    if (!res.ok) return [];
    const data = (await res.json()) as unknown;
    if (Array.isArray(data)) {
      return data
        .map((m) => (typeof m === 'string' ? m : (m as { name?: string; id?: string }).name ?? (m as { id?: string }).id ?? ''))
        .filter(Boolean);
    }
    return [];
  } catch {
    return [];
  }
}

/** نداء POST المتوافق مع OpenAI. يستخدم fetch مع مهلة ورمز اختياري. */
async function chatCompletion(
  messages: PollinationsChatMessage[],
  settings: AISettings,
  signal?: AbortSignal,
): Promise<string> {
  const model = settings.pollinationsModel || 'openai';
  const headers: Record<string, string> = { 'content-type': 'application/json', accept: 'text/plain' };
  if (settings.pollinationsKey.trim()) headers.authorization = `Bearer ${settings.pollinationsKey.trim()}`;
  let res: Response;
  try {
    res = await fetch(`${BASE}/openai`, {
      method: 'POST',
      headers,
      signal,
      body: JSON.stringify({ model, messages, temperature: 0.65 }),
    });
  } catch (err) {
    throw new PollinationsError(
      'تعذّر الاتصال بخدمة Pollinations. تأكد من الاتصال بالإنترنت أو أوقف التفعيل لتعمل المنصة محلياً بالكامل.',
      undefined,
      undefined,
    );
  }
  if (!res.ok) {
    const retry = Number(res.headers.get('retry-after'));
    let body = '';
    try { body = await res.text(); } catch { /* ignore */ }
    if (res.status === 402) {
      throw new PollinationsError(
        'بلغت الحد المجاني لخدمة Pollinations (طلب واحد كل ~45 ثانية، 100 طلب يومياً لكل IP). انتظر قليلاً أو أضف مفتاحك من enter.pollinations.ai في الإعدادات.',
        402,
        Number.isFinite(retry) ? retry : 45,
      );
    }
    if (res.status === 429) {
      throw new PollinationsError('طلبات كثيرة على Pollinations — انتظر قليلاً ثم أعد المحاولة.', 429, Number.isFinite(retry) ? retry : 30);
    }
    throw new PollinationsError(
      `فشل مزوّد Pollinations (HTTP ${res.status})${body ? `: ${body.slice(0, 180)}` : ''}`,
      res.status,
      Number.isFinite(retry) ? retry : undefined,
    );
  }
  const text = await res.text();
  // قد يُرجع الخادم نصاً خاماً بدل JSON — نتعامل مع الحالتين
  try {
    const json = JSON.parse(text) as { choices?: Array<{ message?: { content?: string } }>; error?: string };
    if (json.error) throw new PollinationsError(`Pollinations: ${json.error}`, 500);
    return json.choices?.[0]?.message?.content ?? '';
  } catch (err) {
    if (err instanceof PollinationsError) throw err;
    return text;
  }
}

/** المحاولة الاحتياطية: واجهة GET البسيطة */
async function simpleGet(prompt: string, settings: AISettings, signal?: AbortSignal): Promise<string> {
  const params = new URLSearchParams({
    model: settings.pollinationsModel || 'openai',
    json: 'true',
    system: 'أجب بصيغة JSON صحيحة فقط. لا تكتب أي شيء خارج JSON. المحتوى بالعربية.',
  });
  if (settings.pollinationsKey.trim()) params.set('token', settings.pollinationsKey.trim());
  const url = `${BASE}/${encodeURIComponent(prompt.slice(0, MAX_REMOTE_CHARS))}?${params.toString()}`;
  const res = await fetch(url, { signal, headers: { accept: 'application/json' } });
  if (!res.ok) throw new PollinationsError(`Pollinations GET فشل (HTTP ${res.status})`, res.status);
  return await res.text();
}

export async function enhanceWithPollinations(
  input: AIEnhancementInput,
  settings: AISettings,
  signal?: AbortSignal,
): Promise<AIEnhancement> {
  const started = performance.now();
  const messages = buildPrompt(input);
  let raw = '';
  let lastError: unknown;
  try {
    raw = await chatCompletion(messages, settings, signal);
  } catch (err) {
    lastError = err;
  }
  if (!raw.trim()) {
    const prompt = messages.map((m) => `${m.role === 'system' ? 'تعليمات' : 'مهمة'}: ${m.content}`).join('\n');
    try {
      raw = await simpleGet(prompt, settings, signal);
    } catch (err) {
      if (lastError instanceof Error) throw lastError;
      throw err;
    }
  }
  const parsed = extractJson<RawAIResponse>(raw);
  if (!parsed) {
    throw new PollinationsError('وصل رد غير صالح من النموذج (لم يكن JSON). أعد المحاولة أو اختر نموذجاً آخر.', 422);
  }
  const category = parsed.category && VALID_CATEGORIES.has(parsed.category) ? (parsed.category as Category) : null;
  const result: AIEnhancement = {
    provider: 'pollinations',
    model: settings.pollinationsModel || 'openai',
    hook: (parsed.hook ?? '').toString().trim().slice(0, 220),
    captionVariants: Array.isArray(parsed.captions)
      ? parsed.captions.filter((c) => typeof c === 'string' && c.trim()).slice(0, 3).map((c) => c.slice(0, 2200))
      : [],
    platformTip: (parsed.platformTip ?? '').toString().slice(0, 400),
    audienceNote: (parsed.audience ?? '').toString().slice(0, 300),
    categoryHint: category,
    categoryReason: (parsed.categoryReason ?? '').toString().slice(0, 300),
    toneNote: (parsed.tone ?? '').toString().slice(0, 300),
    riskNote: (parsed.risk ?? '').toString().slice(0, 300),
    hashtags: Array.isArray(parsed.hashtags)
      ? parsed.hashtags
        .filter((h): h is string => typeof h === 'string')
        .map((h) => (h.startsWith('#') ? h : `#${h.replace(/^#+/, '')}`))
        .slice(0, 8)
      : [],
    generatedAt: new Date().toISOString(),
    latencyMs: Math.round(performance.now() - started),
  };
  return result;
}

/** تحقق سريع من الوصول إلى الخدمة (GET models) */
export async function pingPollinations(): Promise<{ ok: boolean; models: string[]; message: string }> {
  const models = await listPollinationsModels();
  if (models.length) return { ok: true, models, message: `متصل — ${models.length} نموذجاً متاحاً` };
  return { ok: false, models: [], message: 'لم نتمكن من قراءة قائمة النماذج. قد يكون الاتصال محجوباً أو الخدمة غير متاحة.' };
}
