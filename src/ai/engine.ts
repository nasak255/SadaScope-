/**
 * واجهة موحّدة لمزوّدي الذكاء الاصطناعي مع حماية الخصوصية.
 */

import type { AIEnhancement, AIEnhancementInput, AISettings, AIStatus } from './types';
import { enhanceWithPollinations } from './pollinations';
import { enhanceWithLocal } from './local';
import { clamp } from '../core/util';

export type { AIEnhancement, AIStatus } from './types';

export const PRIVACY_SENTINEL = 'لا تُرسَل الصور ولا الفيديو ولا أي ملفات — النص فقط وبعد موافقتك.';

export function sanitizeInput(input: AIEnhancementInput): AIEnhancementInput {
  const clean = (s: string) => s.replace(/\b[\w.+-]+@[\w-]+\.\w{2,}\b/g, '[بريد محجوب]').replace(/\+?\d[\d\s-]{7,}\d/g, '[رقم محجوب]');
  return {
    ...input,
    title: clean(input.title).slice(0, 300),
    caption: clean(input.caption).slice(0, 1600),
  };
}

export async function runEnhancement(
  input: AIEnhancementInput,
  settings: AISettings,
  onStatus: (status: AIStatus) => void,
  signal?: AbortSignal,
): Promise<AIEnhancement> {
  if (settings.provider === 'off') {
    throw new Error('المساعد الذكي معطّل. فعّله من الإعدادات أو استخدم التوصيات المحلية.');
  }
  if (!settings.consent) {
    throw new Error('لم تُمنح الموافقة على إرسال النص إلى خدمة خارجية. راجع إعدادات المساعد.');
  }
  const safe = sanitizeInput(input);
  onStatus({ provider: settings.provider, state: 'loading', message: 'جارٍ التحسين…' });
  try {
    const result = settings.provider === 'pollinations'
      ? await enhanceWithPollinations(safe, settings, signal)
      : await enhanceWithLocal(safe, settings, onStatus, signal);
    onStatus({ provider: settings.provider, state: 'ready', message: `تم بواسطة ${result.model} (${result.latencyMs} مللي ثانية)` });
    return result;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'خطأ غير معروف';
    onStatus({ provider: settings.provider, state: 'error', message });
    throw err;
  }
}

/** دمج اقتراحات الذكاء الاصطناعي في التوصيات المحلية بأمان. */
export function mergeAIIntoRecommendationsLocal(local: string[], ai: string[]): string[] {
  const merged = [...local];
  for (const item of ai) {
    if (!item?.trim()) continue;
    if (!merged.some((m) => m.trim() === item.trim())) merged.push(item.trim());
  }
  return merged.slice(0, 10);
}

export function scoreAIEnhancement(e: AIEnhancement): number {
  let score = 0;
  if (e.hook) score += 25;
  if (e.captionVariants.length) score += 25;
  if (e.platformTip) score += 20;
  if (e.hashtags.length) score += 15;
  if (e.toneNote) score += 15;
  return clamp(score, 0, 100);
}
