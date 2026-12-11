/**
 * SadaScope — محرك توقع الأداء.
 *
 * المنهجية:
 *  1) تُستخرج "الميزات" من النص والوسائط (هوك، عاطفة، وضوح، هاشتاقات، توقيت…).
 *  2) كل ميزة تُحوَّل إلى معامل مضاعف (بحدود معلنة) يُطبَّق على نقطة أساس لكل منصة.
 *  3) النتيجة = نقطة أساس × ناتج المعاملات، مع حد أدنى لضمان عدم تصفير التوقعات.
 *  4) تُحسب فترة ثقة 80% عبر انتشار لوغاريتمي طبيعي (σ يعتمد على المنصة والتباين)
 *     ومحاكاة مونت كارلو بسيطة (200 عينة حتمية البذرة) لتقدير النطاق.
 *
 * الأرقام تقديرية تعليمية وليست وعداً بالأداء الفعلي. النتائج قابلة للتكرار
 * لأن البذرة مشتقة من بصمة المحتوى.
 */

import { LANGUAGES, type Category, type LangCode } from './constants';
import { PLATFORMS, type MediaType, type Platform, type PlatformId } from './platforms';
import {
  contentWords, detectLanguage, extractEmojis, extractHashtags,
  extractLinks, extractNumbers, normalizeArabic, tokenize, topKeywords,
} from './text';
import { clamp, hashText, seededRandom } from './util';

export interface MediaAnalysisInput {
  type: MediaType | 'none';
  fileName?: string;
  mimetype?: string;
  width?: number;
  height?: number;
  duration?: number;
  sizeBytes?: number;
  fps?: number;
  bitrate?: number;
  /** لقطة/إطار متوسط مستخرج للصورة أو الفيديو (\<160px) */
  thumbnailDataUrl?: string;
  /** الخصائص المستخرجة محلياً من الوسائط */
  frames?: FrameFeatures;
}

export interface FrameFeatures {
  /** متوسط الإضاءة 0-1 */
  brightness: number;
  /** تباين الإضاءة (انحراف معياري) */
  contrast: number;
  /** تشبع اللون 0-1 */
  saturation: number;
  /** حرارة اللون -1 (بارد) .. 1 (دافئ) */
  warmth: number;
  /** انحراف حدة الحواف (sobel) */
  sharpness: number;
  /** نسبة البشرة التقريبية 0-1 */
  skinRatio: number;
  /** استقرار حركة الفيديو (0 ثابت .. 1 كثير الحركة) */
  motion: number;
  /** اتجاه سائد: أفقي/عمودي/مربع */
  aspect: 'portrait' | 'landscape' | 'square';
  /** ألوان سائدة (hex) */
  dominantColors: string[];
}

export interface ContentInput {
  title: string;
  caption: string;
  category: Category;
  durationSeconds?: number;
  media: MediaAnalysisInput;
  goal: 'reach' | 'engagement' | 'followers' | 'sales';
  targetLangs?: LangCode[];
  /** رقم اختياري في الحالة السابقة للمقارنة */
  previous?: { views: number; likes: number; comments: number; shares: number; saves: number; reach: number } | null;
}

export interface FactorBreakdown {
  key: string;
  labelAr: string;
  multiplier: number;
  note: string;
}

export interface FeatureMetrics {
  hookStrength: number; // 0..1
  clarity: number;
  emotionalIntensity: number;
  sentimentScore: number; // -1..1
  ctaStrength: number;
  hashtagScore: number;
  visualScore: number;
  timingScore: number;
  durationFit: number;
  novelty: number;
  effortLevel: number;
  spamRisk: number;
  politicalRisk: number;
  readability: number;
  language: LangCode;
  languageConfidence: number;
  wordCount: number;
  emojiCount: number;
  hashtagCount: number;
  linkCount: number;
  numbersCount: number;
  keywords: Array<{ word: string; count: number }>;
  blockedPlatforms: PlatformId[];
  warnings: string[];
}

export interface PlatformForecast {
  platformId: PlatformId;
  feasible: boolean;
  infeasibleReason?: string;
  reach: number;
  impressions: number;
  views: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  engagementRate: number;
  virality: number; // 0..1
  confidence: [number, number]; // فترة ثقة 80% للوصول
  confidenceLevel: number;
  factors: FactorBreakdown[];
  bestHours: number[];
  peakDayHours: number;
  score: number; // 0..100
  verdict: 'excellent' | 'good' | 'average' | 'weak';
  reachRatioToMedian: number;
}

export interface PredictionResult {
  features: FeatureMetrics;
  platforms: PlatformForecast[];
  bestPlatforms: PlatformId[];
  generatedAt: string;
  seed: number;
  mediaType: MediaType | 'none';
  overallVerdict: string;
}

const clampMultiplier = (x: number, lo = 0.72, hi = 1.38) => clamp(x, lo, hi);

function sentimentFromLexicon(text: string, lang: LangCode): { score: number; pos: number; neg: number; intensity: number } {
  const meta = LANGUAGES[lang] ?? LANGUAGES.ar;
  const norm = normalizeArabic(text);
  let pos = 0;
  let neg = 0;
  const allPos = new Set<string>();
  const allNeg = new Set<string>();
  for (const l of [lang, 'ar', 'en'] as LangCode[]) {
    const m = LANGUAGES[l];
    if (!m) continue;
    for (const w of m.pos) allPos.add(w);
    for (const w of m.neg) allNeg.add(w);
  }
  // البحث بالكلمات والجذور المبسطة
  for (const p of allPos) {
    if (p.length >= 3 && norm.includes(p)) pos += countOccurrences(norm, p);
  }
  for (const n of allNeg) {
    if (n.length >= 3 && norm.includes(n)) neg += countOccurrences(norm, n);
  }
  void meta;
  const emojis = extractEmojis(text);
  const { positiveEmojis, negativeEmojis } = emojiSentiment(emojis);
  pos += positiveEmojis;
  neg += negativeEmojis;
  const total = pos + neg;
  const score = total === 0 ? 0 : (pos - neg) / total;
  return { score, pos, neg, intensity: Math.min(1, total / 7) };
}

function countOccurrences(hay: string, needle: string): number {
  let count = 0;
  let idx = hay.indexOf(needle);
  while (idx !== -1 && count < 5) {
    count++;
    idx = hay.indexOf(needle, idx + needle.length);
  }
  return count;
}

const POSITIVE_EMOJIS = new Set(['😍', '❤️', '😂', '🔥', '🥰', '😊', '💯', '✨', '👏', '🙌', '💪', '😁', '🤩', '👍', '🎉', '💖', '💕', '😎', '🤍', '✅', '💫', '🌟', '😆']);
const NEGATIVE_EMOJIS = new Set(['😢', '😭', '😡', '🤬', '💔', '😔', '😞', '😣', '😩', '😫', '🙄', '👎', '😤', '😠', '💀', '🤢', '⚠️']);

function emojiSentiment(emojis: string[]): { positiveEmojis: number; negativeEmojis: number } {
  let positiveEmojis = 0;
  let negativeEmojis = 0;
  for (const e of emojis) {
    if (POSITIVE_EMOJIS.has(e)) positiveEmojis++;
    else if (NEGATIVE_EMOJIS.has(e)) negativeEmojis++;
  }
  return { positiveEmojis, negativeEmojis };
}

const HOOK_OPENERS = [
  'لما', 'لما كان', 'كيف', 'كيفاش', 'وش يصير', 'شوف', 'شوفوا', 'تخيل', 'افترض', 'جرّب', 'جرب',
  'الطريقة', 'أفضل', 'افضل', 'أسرع', 'اسرع', 'سر', 'السر', 'غلطة', 'خطأ', 'توقف', 'لا تفعل', 'لا تفعلوا',
  'هل تعلم', 'هل كنت تعلم', '3', '5', '7', '10', 'why', 'how', 'stop', 'never', 'the secret', 'nobody',
  'watch', 'this is', 'you won\'t', 'wait', 'actually', 'people don\'t',
];

const HOT_TERMS = ['مجاني', 'مجاناً', 'free', 'جديد', 'new', 'حصري', 'exclusive', 'الآن', 'now', 'أخيراً', 'finally', 'سر', 'secret', 'خطأ', 'mistake', 'vs', 'مقارنة', 'أفضل', 'افضل', 'أسرع', 'اسرع', 'best', 'top', 'طريقة', 'خطوات', 'حقيقة', 'truth'];
const VALUE_TERMS = ['كيف', 'طريقة', 'خطوات', 'دليل', 'نصائح', 'كورس', 'شرح', 'سر', 'أخطاء', 'أفضل', 'how', 'guide', 'tips', 'steps', 'mistakes', 'secret', 'learn'];


function analyzeHook(text: string, lang: LangCode): number {
  if (!text.trim()) return 0.25;
  const first = text.trim().slice(0, 90);
  const firstLine = first.split('\n')[0];
  const norm = normalizeArabic(firstLine);
  let score = 0.3;
  if (HOOK_OPENERS.some((o) => norm.startsWith(normalizeArabic(o)) || norm.includes(normalizeArabic(o)))) score += 0.2;
  if (/^(?:هل|what|did|why|how|كيف|لماذا|ليش|وش|who|when|ما هو)/i.test(firstLine)) score += 0.12; // سؤال
  if (/[؟?]/.test(firstLine)) score += 0.08;
  if (/\d/.test(firstLine)) score += 0.08;
  if (HOT_TERMS.some((t) => norm.includes(normalizeArabic(t)))) score += 0.12;
  if (VALUE_TERMS.some((t) => norm.includes(normalizeArabic(t)))) score += 0.1;
  if (extractEmojis(firstLine).length > 0) score += 0.04;
  if (/[!！]/.test(firstLine)) score += 0.04;
  const words = tokenize(firstLine);
  if (words.length >= 3 && words.length <= 14) score += 0.08;
  if (words.length > 22) score -= 0.08;
  void lang;
  return clamp(score, 0.05, 1);
}

function analyzeClarity(text: string): number {
  const words = tokenize(text);
  if (words.length === 0) return 0.4;
  const sentences = Math.max(1, (text.match(/[.!?؟…]|\n+/g) ?? []).length);
  const avgSentence = words.length / sentences;
  const longWords = words.filter((w) => w.length > 12).length / words.length;
  const hashRatio = (text.match(/#/g) ?? []).length / Math.max(1, words.length);
  let score = 0.78;
  score -= Math.abs(avgSentence - 12) * 0.012;
  score -= longWords * 0.5;
  score -= Math.min(0.2, hashRatio * 0.6);
  if (avgSentence < 4) score -= 0.08;
  return clamp(score, 0.15, 1);
}

function analyzeCTA(text: string, lang: LangCode): number {
  const norm = normalizeArabic(text);
  let hits = 0;
  for (const l of [lang, 'ar', 'en'] as LangCode[]) {
    const meta = LANGUAGES[l];
    if (!meta) continue;
    for (const c of meta.cta) if (normalizeArabic(text).includes(c)) hits++;
  }
  if (/[؟?]/.test(text) && /(?:رأيك|وش رايك|تتوقعون|شاركونا|what do you think|ever tried)/i.test(norm)) hits += 1;
  if (/@[\w.]+/.test(text)) hits += 0.6;
  if (extractLinks(text).length) hits += 0.3;
  return clamp(hits / 3.2, 0, 1);
}

function analyzeHashtags(text: string, lang: LangCode): { score: number; count: number; warning?: string } {
  const tags = extractHashtags(text);
  const count = tags.length;
  if (count === 0) return { score: 0.42, count };
  let score = 0.5;
  if (count >= 2 && count <= 5) score = 0.85;
  else if (count === 1) score = 0.66;
  else if (count <= 8) score = 0.7;
  else if (count <= 12) score = 0.45;
  else score = 0.18;
  const wrongScript = tags.filter((t) => {
    const l = detectLanguage(t.tag).lang;
    return lang !== 'en' && l === 'en' && /^[a-z0-9_]+$/i.test(t.tag) && tagLooksGeneric(t.tag);
  }).length;
  if (wrongScript > count / 2 && count > 0) score -= 0.1;
  return { score: clamp(score, 0.1, 1), count, warning: count > 12 ? 'عدد الهاشتاقات مفرط، قد يُنظر للمنشور كسبام.' : undefined };
}

function tagLooksGeneric(tag: string): boolean {
  const generic = ['follow', 'like', 'fyp', 'foryou', 'explore', 'viral', 'trending', 'followme', 'likeforlike'];
  return generic.includes(tag.toLowerCase());
}

function analyzeDuration(duration: number | undefined, mediaType: MediaType): { fit: number; warnings: string[] } {
  const warnings: string[] = [];
  if (mediaType === 'video' && (!duration || duration <= 0)) {
    return { fit: 0.5, warnings: ['لم يُحدَّد طول الفيديو — قدّرنا أداءً متوسطاً.'] };
  }
  if (mediaType !== 'video') return { fit: 0.7, warnings };
  const d = duration!;
  let fit = 0.7;
  if (d < 7) {
    fit = 0.55;
    warnings.push('الفيديو قصير جداً (أقل من 7 ثوانٍ) — قد لا يكتمل بناء الفكرة.');
  } else if (d <= 34) fit = 0.95;
  else if (d <= 60) fit = 0.85;
  else if (d <= 180) fit = 0.62;
  else if (d <= 600) fit = 0.4;
  else {
    fit = 0.25;
    warnings.push('المدة طويلة جداً للمنصات القصيرة — فكّر في إعادة التقطيع أو في يوتيوب الطويل.');
  }
  return { fit, warnings };
}

function analyzeVisual(media: MediaAnalysisInput): { score: number; warnings: string[] } {
  const f = media.frames;
  if (!f) {
    if (media.type === 'text') return { score: 0.6, warnings: [] };
    return { score: 0.58, warnings: ['لم تتوفر خصائص بصرية كافية — رفع وسائط يحسّن دقة التوقع البصري.'] };
  }
  let score = 0.55;
  const warnings: string[] = [];
  if (f.brightness < 0.16) { score -= 0.12; warnings.push('الإضاءة منخفضة جداً — قد يحدّ من الاحتفاظ بالمشاهد.'); }
  else if (f.brightness > 0.9) { score -= 0.05; }
  else if (f.brightness >= 0.35 && f.brightness <= 0.75) score += 0.1;
  if (f.contrast > 0.18 && f.contrast < 0.5) score += 0.08;
  if (f.saturation > 0.3 && f.saturation < 0.8) score += 0.1;
  else if (f.saturation > 0.9) { score += 0.04; }
  if (f.sharpness > 0.22) score += 0.06;
  else if (f.sharpness < 0.08) { score -= 0.08; warnings.push('الصورة تبدو غير حادة/ضبابية — الجودة تؤثر على الوصول.'); }
  if (f.skinRatio > 0.04 && f.skinRatio < 0.4) score += 0.1; // وجوه ترفع التفاعل
  if (f.aspect === 'portrait') score += 0.12;
  else if (f.aspect === 'landscape' && media.type === 'video') { score -= 0.08; warnings.push('الاتجاه الأفقي أقل ملاءمة للمنصات القصيرة (تيك توك/ريلز/شورتس).'); }
  if (f.motion > 0.25 && f.motion < 0.85) score += 0.05;
  return { score: clamp(score, 0.1, 1), warnings };
}

function analyzeSpamAndSafety(text: string): { spamRisk: number; politicalRisk: number } {
  const norm = normalizeArabic(text);
  const spamTerms = [
    'متابعين', 'تعليقات مجانية', 'تابعني', 'فولو', 'like4like', 'follow4follow', 'سكرو',
    'كسب المال السريع', 'ربح سريع', 'ربح مضمون', 'أرباح مضمونة', 'ارباح مضمونة', 'بدون جهد', 'من المنزل بدون خبرة',
    'اشترك الآن', 'سجل الآن', 'اضغط هنا للتسجيل', 'فرصة ذهبية', 'دخل إضافي',
    'investment guaranteed', 'dm me', 'private chat', 'whatsapp me', 'click here to earn', 'get rich',
  ];
  const spamPhrases = [/(100|١٠٠)\s*%\s*(مضمون|مضمونة|ربح|أرباح)/, /(اربح|اكسب|احصل على).{0,12}(المال|مال|دولار|جنيه|ريال)/];
  const politicalTerms = ['انتخابات', 'الحكومة', 'الرئيس', 'وزير', 'سياسة', 'انقلاب', 'احتجاج', 'مظاهرة', 'انتخابات', 'election', 'government', 'protest', 'war', 'حرب', 'جيش'];
  const spamHits = spamTerms.filter((t) => norm.includes(normalizeArabic(t))).length + spamPhrases.filter((re) => re.test(text)).length;
  const politicalHits = politicalTerms.filter((t) => norm.includes(normalizeArabic(t))).length;
  const exclam = (text.match(/[!！]/g) ?? []).length;
  const caps = (text.match(/\b[A-Z]{4,}\b/g) ?? []).length;
  const spamRisk = clamp(spamHits * 0.28 + Math.max(0, exclam - 3) * 0.03 + caps * 0.04, 0, 1);
  const politicalRisk = clamp(politicalHits * 0.22, 0, 1);
  return { spamRisk, politicalRisk };
}

function noveltyScore(text: string, category: Category): number {
  const words = tokenize(text).length;
  if (words === 0) return 0.4;
  const unique = new Set(tokenize(text).map((w) => normalizeArabic(w))).size;
  const ratio = unique / words;
  const catBonus = ['challenge', 'storytelling', 'comedy'].includes(category) ? 0.06 : 0;
  return clamp(0.45 + ratio * 0.45 + catBonus, 0.2, 1);
}

function timingScore(now = new Date()): number {
  // درجات اعتبارية حسب الساعة الحالية — التوقيت الأمثل يبقى توصية وليس حكماً
  const h = now.getHours();
  const prime = [9, 11, 12, 13, 15, 17, 19, 20, 21].includes(h);
  const late = h >= 23 || h <= 5;
  return prime ? 0.85 : late ? 0.35 : 0.62;
}

/** ترتيب أفضل ساعة قادمة (نافذة 48 ساعة) بناءً على ساعات الجمهور */
export function upcomingBestHour(bestHours: number[], from = new Date()): { hour: number; label: string } {
  let best: { hour: number; delta: number } | null = null;
  for (const h of bestHours) {
    const d = new Date(from);
    d.setHours(h, 0, 0, 0);
    let delta = d.getTime() - from.getTime();
    if (delta < 0) delta += 24 * 60 * 60 * 1000;
    if (!best || delta < best.delta) best = { hour: h, delta };
  }
  const hour = best?.hour ?? 19;
  const delta = best?.delta ?? 0;
  return { hour, label: delta < 0 ? '' : '' };
}

export function analyzeFeatures(input: ContentInput): FeatureMetrics {
  const { title, caption, category, media } = input;
  const text = `${title} ${caption}`.trim();
  const langGuess = detectLanguage(text);
  const lang = langGuess.lang;
  const meta = LANGUAGES[lang] ?? LANGUAGES.ar;
  void contentWords; void meta;
  const sentiment = sentimentFromLexicon(text, lang);
  const hook = analyzeHook(text || title, lang);
  const clarity = analyzeClarity(text);
  const cta = analyzeCTA(text, lang);
  const hashtags = analyzeHashtags(text, lang);
  const duration = media.duration ?? input.durationSeconds;
  const dur = analyzeDuration(duration, media.type === 'none' ? 'text' : media.type);
  const visual = analyzeVisual(media);
  const { spamRisk, politicalRisk } = analyzeSpamAndSafety(text);
  const numbers = extractNumbers(text);
  const emojis = extractEmojis(text);
  const warnings = [...dur.warnings, ...visual.warnings];
  if (hashtags.warning) warnings.push(hashtags.warning);
  if (spamRisk > 0.35) warnings.push('مؤشرات محتوى ترويجي مكثف — قد يقلل الوصول العضوي.');
  if (politicalRisk > 0.3) warnings.push('المحتوى السياسي يخضع لقيود توزيع في عدة منصات.');

  const effortLevel = clamp(
    (media.type === 'none' ? 0.1 : media.type === 'text' ? 0.25 : media.type === 'image' ? 0.5 : 0.7) +
      (visual.score > 0.7 ? 0.15 : 0) + (clarity > 0.75 ? 0.1 : 0),
    0, 1,
  );

  const blocked: PlatformId[] = [];
  const mediaType: MediaType = media.type === 'none' ? 'text' : media.type;
  for (const p of PLATFORMS) {
    if (!p.media.includes(mediaType)) blocked.push(p.id);
  }

  return {
    hookStrength: hook,
    clarity,
    emotionalIntensity: clamp(sentiment.intensity * 0.7 + (extractEmojis(text).length > 1 ? 0.2 : 0) + (hook > 0.7 ? 0.1 : 0), 0, 1),
    sentimentScore: sentiment.score,
    ctaStrength: cta,
    hashtagScore: hashtags.score,
    visualScore: visual.score,
    timingScore: timingScore(),
    durationFit: dur.fit,
    novelty: noveltyScore(text, category),
    effortLevel,
    spamRisk,
    politicalRisk,
    readability: clarity,
    language: lang,
    languageConfidence: langGuess.confidence,
    wordCount: tokenize(text).length,
    emojiCount: emojis.length,
    hashtagCount: hashtags.count,
    linkCount: extractLinks(text).length,
    numbersCount: numbers.count,
    keywords: topKeywords(text, lang, 8),
    blockedPlatforms: blocked,
    warnings,
  };
}

const MEDIA_MULTIPLIERS: Record<MediaType, number> = { video: 1.15, image: 1.0, text: 0.82 };

const GOAL_WEIGHTS: Record<ContentInput['goal'], { reach: number; engagement: number; saves: number }> = {
  reach: { reach: 1.12, engagement: 0.92, saves: 0.9 },
  engagement: { reach: 0.96, engagement: 1.2, saves: 1.0 },
  followers: { reach: 1.0, engagement: 1.05, saves: 1.12 },
  sales: { reach: 0.95, engagement: 1.0, saves: 1.05 },
};

function goalScore(p: PlatformForecast, goal: ContentInput['goal']): number {
  const s = p.score;
  switch (goal) {
    case 'reach':
      return s * 0.8 + (p.reach / 2000) * 4;
    case 'engagement':
      return s * 0.7 + p.engagementRate * 300;
    case 'followers':
      return s * 0.75 + p.saves * 0.006;
    case 'sales':
      return s * 0.8 + p.comments * 0.015 + p.saves * 0.004;
  }
}

function monteCarlo(mean: number, sigma: number, seed: number, n = 160): [number, number] {
  const rand = seededRandom(seed);
  const samples: number[] = [];
  for (let i = 0; i < n; i++) {
    // لوج-نورمال: exp(N(mu,sigma)) مع mu = ln(mean)
    let u = 0;
    for (let k = 0; k < 12; k++) u += rand();
    const z = u - 6; // ~N(0,1)
    samples.push(Math.exp(Math.log(Math.max(1, mean)) + sigma * z));
  }
  samples.sort((a, b) => a - b);
  const lo = samples[Math.floor(n * 0.1)];
  const hi = samples[Math.floor(n * 0.9)];
  return [Math.max(1, Math.round(lo)), Math.round(hi)];
}

function platformSigma(platform: Platform, features: FeatureMetrics): number {
  const base = 0.42 + platform.audienceRank * 0.012;
  const innovationBonus = features.novelty > 0.7 ? 0.06 : 0;
  const riskPenalty = features.spamRisk * 0.08 + features.politicalRisk * 0.1;
  return clamp(base + innovationBonus + riskPenalty, 0.3, 0.75);
}

export function predictPlatform(platform: Platform, features: FeatureMetrics, input: ContentInput): PlatformForecast {
  const mediaType: MediaType = input.media.type === 'none' ? 'text' : input.media.type;
  const feasible = platform.media.includes(mediaType);
  const goalWeights = GOAL_WEIGHTS[input.goal];
  const factors: FactorBreakdown[] = [];

  const addFactor = (key: string, labelAr: string, raw: number, note: string) => {
    const multiplier = clampMultiplier(raw);
    factors.push({ key, labelAr, multiplier, note });
    return multiplier;
  };

  const hookF = addFactor('hook', 'قوة الهوك (أول 3 ثوانٍ)', 0.55 + features.hookStrength * 1.05, 'العنوان/النص الأول هو بوابة الوصول.');
  const clarityF = addFactor('clarity', 'الوضوح وقابلية القراءة', 0.78 + features.clarity * 0.5, 'الرسالة الواضحة تقلل التمرير.');
  const emotionF = addFactor('emotion', 'الشحنة العاطفية', 0.82 + features.emotionalIntensity * 0.6, 'المحتوى العاطفي يرفع التفاعل والمشاركة.');
  const ctaF = addFactor('cta', 'وجود دعوة لاتخاذ إجراء', 0.86 + features.ctaStrength * 0.5, 'CTA واضح يضاعف التعليقات والحفظ.');
  const hashF = addFactor('hashtags', 'جودة الهاشتاقات', 0.85 + features.hashtagScore * 0.36, 'هاشتاقات محددة 2–5 أفضل من الحشو.');
  const visualF = addFactor('visual', 'جودة الوسائط البصرية', 0.82 + features.visualScore * 0.5, 'الإضاءة والحدة والتشبع والاتجاه العمودي.');
  const durationF = addFactor('duration', 'ملاءمة مدة الفيديو', 0.8 + features.durationFit * 0.44, 'أفضل نافذة قصيرة 15–34 ثانية.');
  const noveltyF = addFactor('novelty', 'تفرد المحتوى', 0.82 + features.novelty * 0.44, 'الزوايا الجديدة تتفوق على المتشابه.');
  const affinity = platform.categoryAffinity[input.category] ?? 1;
  const categoryF = addFactor('category', 'ملاءمة التصنيف للمنصة', affinity, 'مدى توافق نوع المحتوى مع جمهور المنصة.');
  const mediaF = addFactor('media', 'توافق نوع الوسيط', MEDIA_MULTIPLIERS[mediaType] * (feasible ? 1 : 0.6), 'بعض المنصات تطلب فيديو فقط.');
  const spamF = addFactor('spam', 'مخاطر السبام', 1 - features.spamRisk * 0.55, 'الترويج المباشر المفرط يخفض التوزيع.');
  const riskF = addFactor('risk', 'مخاطر التوزيع (سياسة)', 1 - features.politicalRisk * 0.45, 'قد يحدّ التوزيع في بعض المناطق.');
  const timingF = addFactor('timing', 'التوقيت الحالي', 0.9 + features.timingScore * 0.18, 'النشر في ساعات الذروة يعطي دفعة أولية.');

  const goalBias = input.goal === 'reach' ? 1.08 : input.goal === 'sales' ? 0.94 : 1;
  const baseReach = platform.baselineReach * (mediaType === 'video' ? 1.18 : mediaType === 'image' ? 1.02 : 0.9);
  // حاصل الضرب يُطبَّع حول 1.0 حتى لا تنهار التوقعات عند تحسين واحد أو اثنين
  const product = hookF * clarityF * emotionF * ctaF * hashF * visualF * durationF * noveltyF *
    categoryF * mediaF * spamF * riskF * timingF;
  const shaped = Math.pow(product, 0.55);
  // مكافأة للتوافق الكامل: كل الميزات الأساسية فوق 0.7
  const synergyBonus = 1 + [features.hookStrength, features.clarity, features.ctaStrength, features.visualScore].filter((x) => x > 0.7).length * 0.04;
  let reach = baseReach * shaped * synergyBonus * goalBias;
  reach = Math.max(40, reach);

  const engagementBase = platform.medianEngagement * (1 + (features.emotionalIntensity - 0.45) * 0.5 + (features.ctaStrength - 0.4) * 0.4);
  const engagementRate = clamp(engagementBase * (0.82 + features.hookStrength * 0.42) * (1 - features.spamRisk * 0.3) * (feasible ? 1 : 0.7), 0.002, 0.32);
  const interactions = reach * engagementRate;
  const likeShare = 0.78;
  const commentShare = 0.085 + features.ctaStrength * 0.05;
  const shareShare = 0.075 + features.emotionalIntensity * 0.05;
  const saveShare = Math.max(0.02, 1 - likeShare - commentShare - shareShare);
  const likes = interactions * likeShare;
  const comments = interactions * commentShare;
  const shares = interactions * shareShare;
  const saves = interactions * saveShare;

  const virality = clamp(
    (shares / Math.max(1, reach)) * 12 + (features.emotionalIntensity - 0.4) * 0.8 + (features.hookStrength - 0.5) * 0.5 + 0.3,
    0.02, 0.98,
  );

  const sigma = platformSigma(platform, features);
  const seed = hashText(`${input.title}${input.caption}${platform.id}`);
  const confidence = monteCarlo(reach, sigma, seed);
  const confidenceLevel = clamp(0.9 - sigma * 0.35 - (feasible ? 0 : 0.08), 0.58, 0.92);

  const impressions = reach * (1.18 + platform.audienceRank * 0.01);
  const views = mediaType === 'video' ? reach * (1.35 + (1 - features.hookStrength) * 0.4) : reach * 0.92;

  // مقياس 0–100 مركزي حول 62: محتوى متوسط = ~60، ممتاز يصل إلى 90+
  const quality =
    features.hookStrength * 30 +
    features.clarity * 15 +
    features.emotionalIntensity * 14 +
    features.ctaStrength * 12 +
    features.hashtagScore * 6 +
    features.visualScore * 13 +
    features.durationFit * 5 +
    features.novelty * 5;
  const platformFit = clamp((affinity - 0.7) / 0.6, 0, 1) * 16;
  const penalties = features.spamRisk * 26 + features.politicalRisk * 6 + (features.wordCount < 4 ? 6 : 0);
  const rawScore = clamp(quality * 0.92 + platformFit + 3 - penalties, 5, 97);
  // معامل توافق الصيغة: فرق يصل إلى ±18% في النتيجة النهائية
  const formatAlignment = 1 + (affinity - 1) * 0.55;
  const score = clamp(rawScore * (feasible ? 1 : 0.72) * goalWeights.reach * formatAlignment, 3, 99);

  const forecast: PlatformForecast = {
    platformId: platform.id,
    feasible,
    infeasibleReason: feasible ? undefined : `هذه المنصة لا تدعم الوسيط الحالي (${mediaType === 'image' ? 'صورة' : mediaType === 'text' ? 'نص' : 'فيديو'}).`,
    reach: Math.round(reach),
    impressions: Math.round(impressions),
    views: Math.round(views),
    likes: Math.round(likes),
    comments: Math.round(comments),
    shares: Math.round(shares),
    saves: Math.round(saves),
    engagementRate,
    virality,
    confidence,
    confidenceLevel,
    factors,
    bestHours: platform.bestHours,
    peakDayHours: platform.bestHours[Math.floor(platform.bestHours.length / 2)] ?? 19,
    score: Math.round(score),
    verdict: score >= 82 ? 'excellent' : score >= 66 ? 'good' : score >= 48 ? 'average' : 'weak',
    reachRatioToMedian: reach / (platform.baselineReach * (platform.medianEngagement / 0.05) * 0.8),
  };
  return forecast;
}

export function predict(input: ContentInput): PredictionResult {
  const features = analyzeFeatures(input);
  const forecasts = PLATFORMS.map((p) => predictPlatform(p, features, input));
  const seed = hashText(`${input.title}|${input.caption}|${input.category}|${input.goal}`);
  const ranked = [...forecasts].sort((a, b) => goalScore(b, input.goal) - goalScore(a, input.goal));
  const best = ranked.filter((p) => p.feasible).slice(0, 3).map((p) => p.platformId);
  const top = forecasts.reduce((acc, p) => (p.score > acc.score ? p : acc), forecasts[0]);
  const overallVerdict =
    features.warnings.length > 0
      ? 'المحتوى واعد لكن هناك تحسينات ضرورية قبل النشر.'
      : top.score >= 75
        ? 'محتوى قوي وجاهز لتحقيق نتائج جيدة.'
        : top.score >= 55
          ? 'محتوى جيد، ويحتاج ضبطاً في الهوك والدعوة للتفاعل ليصل لأفضل أداء.'
          : 'المحتوى يحتاج إعادة صياغة أو تحسيناً بصرياً قبل النشر.';
  return {
    features,
    platforms: forecasts,
    bestPlatforms: best,
    generatedAt: new Date().toISOString(),
    seed,
    mediaType: input.media.type,
    overallVerdict,
  };
}

export const ALL_MEDIA_TYPES: MediaType[] = ['video', 'image', 'text'];
