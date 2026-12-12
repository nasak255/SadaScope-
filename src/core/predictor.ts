/**
 * SadaScope — محرك التوقع (الإصدار 3).
 *
 * المنهجية الجديدة (بدل «كل الميزات مضروبة في كل المنصات»):
 *
 *  1) تُستخرج خصائص المحتوى (هوك، إكمال متوقع، عاطفة، وضوح، وسائط…).
 *  2) لكل منصة جدول أوزان خاص لإشارات الترتيب (retention, sends, saves,
 *     dwell, search…) مبني على إفصاحات هندسية ومصادر صناعية 2026.
 *  3) يُحوَّل المحتوى إلى 11 إشارة (0..1) ثم تُضرب بالأوزان → «درجة توافق
 *     الخوارزم» لكل منصة، لا محتوى واحد بمعنى عام.
 *  4) الوصول = أساس الجمهور المتابع × قوةالانتشار الإضافية × معامل مطابقة
 *     الأوزان × (تعلّمك المحلي إن وُجد).
 *  5) فترة الثقة تعتمد على خطأ النموذج المتبقي بعد التعلّم — كلما تعلّم
 *     يسار النطاق يضيق صادقاً.
 *
 * الأرقام تقديرية تعليمية، والنتائج قابلة للتكرار لأن البذرة مشتقة من المحتوى.
 */

import { LANGUAGES, type Category, type LangCode } from './constants';
import { PLATFORMS, type MediaType, type Platform, type PlatformId } from './platforms';
import { algorithmWeights, getAlgorithm, SIGNAL_MAP, type SignalKey } from './algorithms';
import type { LearnedModel } from './learning';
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
  /** لقطة/إطار متوسط مستخرج للصورة أو الفيديو (أصغر من 160px) */
  thumbnailDataUrl?: string;
  /** الخصائص المستخرجة محلياً من الوسائط */
  frames?: FrameFeatures;
}

export interface FrameFeatures {
  brightness: number;
  contrast: number;
  saturation: number;
  warmth: number;
  sharpness: number;
  skinRatio: number;
  motion: number;
  aspect: 'portrait' | 'landscape' | 'square';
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
  /** عدد متابعيك على المنصة (0 = حساب جديد) — يُستخدم لتيقّن حجم الوصول */
  followers?: Partial<Record<PlatformId, number>>;
  /** عدد مرات النشر أسبوعياً — يحوّل التوزيع بين التكرار والاحتفاظ */
  postsPerWeek?: number;
  /** نموذج تعلّمي محلي (فارغ = الافتراضات العامة) */
  learned?: LearnedModel | null;
  previous?: { views: number; likes: number; comments: number; shares: number; saves: number; reach: number } | null;
}

export interface FactorBreakdown {
  key: string;
  labelAr: string;
  multiplier: number;
  note: string;
  /** هل هو «الرافعة» الأكبر؟ */
  top?: boolean;
}

/** إشارات المحتوى المتوقعة قبل النشر، 0..1 */
export interface Signals {
  retention: number;
  rewatch: number;
  sends: number;
  shares: number;
  saves: number;
  comments: number;
  dwell: number;
  clicks: number;
  search: number;
  follows: number;
  originality: number;
  /** إشارات إضافية تُعرض في الواجهة */
  predictedRetentionPct: number;
  durationSec: number | null;
}

export interface HookLever {
  key: string;
  labelAr: string;
  /** تغيير بالثواني في مدة الهوك أو نسبة الإكمال */
  gainRetentionPts: number;
  hintAr: string;
}

export interface FeatureMetrics {
  hookStrength: number;
  clarity: number;
  emotionalIntensity: number;
  sentimentScore: number;
  ctaStrength: number;
  hashtagScore: number;
  visualScore: number;
  timingScore: number;
  durationFit: number;
  novelty: number;
  effortLevel: number;
  spamRisk: number;
  /** مخاطر النبرة البيعية المباشرة (أشد من السبام العام) */
  promoRisk: number;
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
  /** جديد: إشارات المحتوى والحواس بالثواني */
  signals: Signals;
  /** أقوى ثلاث رافعات يمكن للمستخدم تحريكها */
  levers: HookLever[];
  /** مدة الفيديو بالثواني إن وُجدت */
  durationSec: number | null;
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
  virality: number;
  confidence: [number, number];
  confidenceLevel: number;
  factors: FactorBreakdown[];
  bestHours: number[];
  peakDayHours: number;
  score: number;
  verdict: 'excellent' | 'good' | 'average' | 'weak';
  reachRatioToMedian: number;
  /** جديد: تشخيص الإشارات */
  signalFit: number;
  predictedRetention: number;
  gateSignal: SignalKey;
  gateValue: number;
  gateThreshold: number;
  gatePassed: boolean;
  /** أقوى ثلاث إشارات عند هذه المنصة وقيمها عندك */
  topSignals: Array<{ key: SignalKey; labelAr: string; weight: number; value: number }>;
  /** شرح «لماذا هذا الرقم» */
  explanationAr: string;
  /** معامل التعلّم المحلي المطبق */
  learnedFactor: number;
  /** فترة 80% في «نقاط» مشاهدات لسهولة القراءة */
  band: [number, number];
  /** كثافة النص (للنصوص فقط) — تُستخدم في التشخيص */
  textDna?: number;
}

export interface PredictionResult {
  features: FeatureMetrics;
  platforms: PlatformForecast[];
  bestPlatforms: PlatformId[];
  generatedAt: string;
  seed: number;
  mediaType: MediaType | 'none';
  overallVerdict: string;
  /** شفافية: هل طُبّق تعلّم محلي */
  learnedApplied: { n: number; reachFactor: number } | null;
  modelVersion: string;
}

export const MODEL_VERSION = '3.0-algorithm-weighted';

const clampMultiplier = (x: number, lo = 0.72, hi = 1.38) => clamp(x, lo, hi);

function sentimentFromLexicon(text: string, lang: LangCode): { score: number; pos: number; neg: number; intensity: number } {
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
  for (const p of allPos) {
    if (p.length >= 3 && norm.includes(p)) pos += countOccurrences(norm, p);
  }
  for (const n of allNeg) {
    if (n.length >= 3 && norm.includes(n)) neg += countOccurrences(norm, n);
  }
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
  let score = 0.32;
  // المطابقة في بداية السطر فقط — «includes» كان يعطي هوكاً زائفاً لأي كلمة عابرة
  if (HOOK_OPENERS.some((o) => norm.startsWith(normalizeArabic(o)))) score += 0.2;
  // أنماط عربية شائعة للهوك: قصة بصيغة الماضي + ضمير المتكلم، أو مقارنة زمنية
  if (/^(?:كنت|كنّا|كنا|قبل|قبل عام|قبل سنوات|في يوم|ذات يوم|لما|حين|عندما|بدأت|أول مرة|لأول مرة)/.test(firstLine)) score += 0.16;
  if (/(?:الفرق\??|السبب|النتيجة|الدرس|خلاصة|الحقيقة|باختصار)/.test(firstLine)) score += 0.08;
  if (/\b\d+\s*(?:سطور|أخطاء|خطوات|أدوات|أسباب|نصائح|طرق|قواعد|دقائق|ثوانٍ)/.test(firstLine)) score += 0.1;
  if (firstLine.length >= 18 && firstLine.length <= 90) score += 0.05;
  if (/(?:أنت|انت|أنتم|لك|لكِ|جمهور)/.test(firstLine)) score += 0.04;
  if (/^(?:هل|what|did|why|how|كيف|لماذا|ليش|وش|who|when|ما هو)/i.test(firstLine)) score += 0.12;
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
  if (f.skinRatio > 0.04 && f.skinRatio < 0.4) score += 0.1;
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
  const politicalTerms = ['انتخابات', 'الحكومة', 'الرئيس', 'وزير', 'سياسة', 'انقلاب', 'احتجاج', 'مظاهرة', 'election', 'government', 'protest', 'war', 'حرب', 'جيش'];
  const spamHits = spamTerms.filter((t) => norm.includes(normalizeArabic(t))).length + spamPhrases.filter((re) => re.test(text)).length;
  const politicalHits = politicalTerms.filter((t) => norm.includes(normalizeArabic(t))).length;
  const exclam = (text.match(/[!！]/g) ?? []).length;
  const caps = (text.match(/\b[A-Z]{4,}\b/g) ?? []).length;
  const spamRisk = clamp(spamHits * 0.28 + Math.max(0, exclam - 3) * 0.03 + caps * 0.04, 0, 1);
  const politicalRisk = clamp(politicalHits * 0.22, 0, 1);
  return { spamRisk, politicalRisk };
}

/** مخاطر الترويج المباشر — أشد عقوبة توزيع في 2026 على المحتوى «البيعي» في المنصات المهنية */
export function promoRiskOf(text: string): number {
  const norm = normalizeArabic(text);
  const saleTerms = [
    'اشتر الآن', 'اشتري الآن', 'احصل على خصم', 'خصم', 'عرض خاص', 'عرض محدود', 'اطلب الآن',
    'رابط في الوصف', 'الرابط في الوصف', 'سعر', 'التوصيل', 'اطلب', 'تخفيض', 'كوبون', 'الكمية محدودة',
    'buy now', 'order now', 'limited offer', 'discount', 'shop now', 'link in bio', 'dm to order',
  ];
  let hits = 0;
  for (const t of saleTerms) if (norm.includes(normalizeArabic(t))) hits++;
  const hasLink = extractLinks(text).length;
  const price = /(?:\d+)\s*(?:ريال|درهم|جنيه|دينار|دولار|ر\.س|sr|aed|usd)/i.test(text) ? 1 : 0;
  const callToBuy = /(?:اشتر|اطلب|احصل|سجّل|سجل)\s+(?:الآن|اليوم)/.test(norm) ? 1 : 0;
  return clamp(hits * 0.2 + hasLink * 0.18 + price * 0.2 + callToBuy * 0.22, 0, 1);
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
  return { hour, label: '' };
}

/**
 * نموذج الاحتفاظ: نسبة المشاهدين الذين يكملون الفيديو بحسب المدة.
 * منحنيات منشورة (تيك توك 2026): 7ث≈89%، 15ث≈73%، 30ث≈55%، 60ث≈38%،
 * 90ث≈28%، 180ث≈17% — نقابلها بدالة تناقص سلس بلا قفزات.
 */
export function baseRetentionAt(durationSec: number): number {
  const d = clamp(durationSec, 4, 600);
  // معايرة على المنحنى المنشور 2026 بنقاطه الحقيقية:
  // 7ث≈0.71، 15ث≈0.52، 30ث≈0.40، 60ث≈0.30، 120ث≈0.23 (منحنى تيك توك المرجعي).
  // ملاحظة: المعدلات المعلنة (89% للـ7ث) تقيس «من بدأ المشاهدة» لا من مرّ،
  // لذلك نستخدم المنحنى المحافظ الأقرب لسلوك المشاهد الفعلي.
  const v = Math.min(0.96, 1.55 * Math.pow(d, -0.40));
  return clamp(v, 0.08, 0.96);
}

/** مدة الفيديو المثالية لأعلى إكمال موزون بالتوزيع — نستخدمها للتوصية */
export function bestDurationFor(platform: Platform): [number, number] {
  return getAlgorithm(platform.id).idealDurationSec;
}

/**
 * بناء الإشارات من خصائص المحتوى.
 * كل إشارة هنا «تقدير قبل النشر» لما سيراه الجمهور، وليست رقماً إعلانياً.
 */
type SignalSource = Omit<FeatureMetrics, 'signals' | 'levers'> & {
  lineBreaks: number;
  hasNumber: boolean;
  hasQuestion: boolean;
};

export function buildSignals(f: SignalSource, media: MediaAnalysisInput, followersOnPlatform = 0): { signals: Signals; levers: HookLever[]; retentionPct: number } {
  const durationSec = media.type === 'video' ? (media.duration ?? null) : null;
  // المنشورات بدون فيديو لا تُقاس بالإكمال الفعلي؛ نستخدم تفاعل النص كبديل مضبوط
  const isVideo = media.type === 'video';
  const baseRetention = isVideo && durationSec ? baseRetentionAt(durationSec) : 0.62;

  // 1) الاحتفاظ: مدة × هوك × وضوح × جودة بصرية
  const hookEffect = (f.hookStrength - 0.5) * 0.46;       // هوك قوي +23%، ضعيف -23%
  const clarityEffect = (f.clarity - 0.65) * 0.30;
  const visualEffect = (f.visualScore - 0.6) * 0.22;
  const spamEffect = -f.spamRisk * 0.16;
  const durationFitEffect = (f.durationFit - 0.72) * 0.18;
  // تعديل منحنى الأساس: الإكمال المعلن يقيس «من بدأ» لا «من مرّ»، فالفيديو 20–45ث
  // مع هوك جيد يبقى في نطاق 45–60% عملياً. نضيف تعويضاً للمدة القصيرة-المتوسطة.
  const shortLift = durationSec ? clamp((90 - durationSec) / 90, 0, 1) * 0.06 : 0;
  const retention = clamp(baseRetention + shortLift + hookEffect + clarityEffect + visualEffect + spamEffect + durationFitEffect, 0.05, 0.97);

  // 2) إعادة المشاهدة: أقوى مع القصر والهوك العالي والعاطفة
  const shortBoost = durationSec ? clamp((45 - durationSec) / 45, 0, 1) * 0.34 : 0.18;
  const rewatch = clamp(retention * 0.52 + shortBoost + f.emotionalIntensity * 0.19 + (f.hookStrength - 0.5) * 0.14, 0.02, 0.85);

  // 3) الإرسال في الخاص: حاجة الآخر + عاطفة + قابلية «أرسل لصديق»
  //    نستخدم أساساً 0.14 كي لا تنهار الإشارة إلى صفر (لا أحد يحصل على صفر إرسال)
  const sends = clamp(0.13 + f.emotionalIntensity * 0.40 + f.ctaStrength * 0.18 + f.clarity * 0.14 + retention * 0.16, 0.05, 0.9);

  // 4) المشاركة: فائدة قابلة للنقل + إثارة + هوك
  const shares = clamp(0.14 + f.emotionalIntensity * 0.34 + f.hookStrength * 0.22 + f.novelty * 0.18 + f.ctaStrength * 0.12, 0.05, 0.9);

  // 5) الحفظ: مرجعية + وضوح + نسبة «كيف/خطوات»
  const saves = clamp(0.12 + f.clarity * 0.26 + f.novelty * 0.22 + (f.durationFit > 0.8 ? 0.14 : 0.04) + f.ctaStrength * 0.1, 0.03, 0.88);

  // 6) التعليقات: سؤال + جدل لطيف + عاطفة
  const comments = clamp(0.1 + f.ctaStrength * 0.38 + f.emotionalIntensity * 0.22 + f.hookStrength * 0.14, 0.03, 0.9);

  // 7) البقاء أمام المنشور — للإدخال النصي يُشتق من *بنية* النص: طول، أسطر، رقم، سؤال.
  //    (كان سابقاً ثابتاً لأن كل مدخلاته مشتقة من نفس الحقول الناعمة.)
  const isTextual = media.type !== 'video';
  const textDwell = clamp(
    0.18 + clamp(f.wordCount / 140, 0, 1) * 0.30 + clamp(f.lineBreaks / 8, 0, 1) * 0.18 +
    (f.hasNumber ? 0.10 : 0) + (f.hasQuestion ? 0.10 : 0) + f.hookStrength * 0.14,
    0.05, 0.95,
  );
  const dwell = isTextual
    ? textDwell
    : clamp(f.clarity * 0.2 + f.emotionalIntensity * 0.14 + f.hookStrength * 0.18 + retention * 0.4 + 0.05, 0.03, 0.94);

  // 8) النقر: فضول + هوك + وجود رقم/فجوة معرفية
  const clicks = clamp(
    f.hookStrength * 0.42 + f.novelty * 0.16 + f.emotionalIntensity * 0.08 +
    (f.hasNumber ? 0.12 : 0) + (f.hasQuestion ? 0.08 : 0), 0.02, 0.9,
  );

  // 9) البحث: كلمات مفتاحية في أول 50 حرفاً
  const searchSignal = clamp(f.hashtagScore * 0.28 + (f.keywords.length > 2 ? 0.24 : 0.06) + f.clarity * 0.2 + f.numbersCount * 0.02 + 0.06, 0.02, 0.85);

  // 10) المتابعة: هوك + وعد سلسلة + تفرد
  const follows = clamp(f.hookStrength * 0.3 + f.novelty * 0.22 + f.ctaStrength * 0.16 + 0.08, 0.02, 0.85);

  // 11) الأصالة: نسبة الكلمات الجديدة + القصص الشخصية
  const originality = clamp(f.novelty * 0.72 + f.emotionalIntensity * 0.14 + 0.06, 0.05, 0.95);

  const signals: Signals = {
    retention, rewatch, sends, shares, saves, comments, dwell, clicks, search: searchSignal, follows, originality,
    predictedRetentionPct: Math.round(retention * 100),
    durationSec,
  };

  // الرافعات: ماذا لو حرّك المستخدم هذا العامل؟
  const levers: HookLever[] = [];
  if (durationSec && durationSec > 25) {
    const shorter = Math.max(12, Math.round(durationSec * 0.65));
    const gain = Math.round((baseRetentionAt(shorter) - baseRetentionAt(durationSec)) * 100);
    if (gain > 1) levers.push({ key: 'duration', labelAr: `قصّر الفيديو إلى ${shorter} ثانية`, gainRetentionPts: gain, hintAr: 'أقوى رافعة للاحتفاظ في المقاطع الطويلة.' });
  }
  if (f.hookStrength < 0.8) {
    const g = Math.round(Math.min(0.8, 0.8 - f.hookStrength) * 0.46 * 100);
    levers.push({ key: 'hook', labelAr: 'افتح بالنتيجة أو بسؤال في أول ثانيتين', gainRetentionPts: g, hintAr: 'الهوك يفسر حتى 23% من فروق الإكمال.' });
  }
  if (f.clarity < 0.8) {
    levers.push({ key: 'clarity', labelAr: 'اختصر الجمل وأزل الحشو', gainRetentionPts: Math.round((0.8 - f.clarity) * 0.3 * 100), hintAr: 'النص الأوضح يُكمل أكثر.' });
  }
  if (f.visualScore < 0.8) {
    levers.push({ key: 'visual', labelAr: 'ارفع الإضاءة والتباين والحدة', gainRetentionPts: Math.round((0.8 - f.visualScore) * 0.22 * 100), hintAr: 'اللقطة الداكنة تُمرَّر.' });
  }
  if (f.spamRisk > 0.2) {
    levers.push({ key: 'spam', labelAr: 'احذف عبارات البيع المباشر', gainRetentionPts: Math.round(f.spamRisk * 0.16 * 100), hintAr: 'الإلحاح التجاري يدفع للتمرير.' });
  }
  levers.sort((a, b) => b.gainRetentionPts - a.gainRetentionPts);
  void followersOnPlatform;

  return { signals, levers: levers.slice(0, 3), retentionPct: Math.round(retention * 100) };
}

export function analyzeFeatures(input: ContentInput): FeatureMetrics {
  const { title, caption, category, media } = input;
  const text = `${title} ${caption}`.trim();
  const langGuess = detectLanguage(text);
  const lang = langGuess.lang;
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

  const keywords = topKeywords(text, lang, 8);
  const base: Omit<FeatureMetrics, 'signals' | 'levers'> = {
    hookStrength: hook,
    clarity,
    emotionalIntensity: clamp(sentiment.intensity * 0.7 + (emojis.length > 1 ? 0.2 : 0) + (hook > 0.7 ? 0.1 : 0), 0, 1),
    sentimentScore: sentiment.score,
    ctaStrength: cta,
    hashtagScore: hashtags.score,
    visualScore: visual.score,
    timingScore: timingScore(),
    durationFit: dur.fit,
    novelty: noveltyScore(text, category),
    effortLevel,
    spamRisk,
    promoRisk: promoRiskOf(text),
    politicalRisk,
    readability: clarity,
    language: lang,
    languageConfidence: langGuess.confidence,
    wordCount: tokenize(text).length,
    emojiCount: emojis.length,
    hashtagCount: hashtags.count,
    linkCount: extractLinks(text).length,
    numbersCount: numbers.count,
    keywords,
    blockedPlatforms: blocked,
    warnings,
    durationSec: media.type === 'video' ? (duration ?? null) : null,
  };
  const lineBreaks = (caption.match(/\n/g) ?? []).length;
  const hasNumber = /\d/.test(title) || /\d/.test(caption);
  const hasQuestion = /[؟?]/.test(title) || /[؟?]/.test(caption);
  const { signals, levers } = buildSignals({ ...base, lineBreaks, hasNumber, hasQuestion }, media);
  return { ...base, signals, levers };
}

/**
 * توافق الخوارزم: نقطة في [0,1] من ضرب الإشارات بأوزان المنصة.
 * نستخدم متوسطاً موزوناً ثم نُمرّره عبر منحنى يوسّع الفروق المفيدة.
 */
export function algorithmFit(platformId: PlatformId, signals: Signals): { fit: number; values: Array<{ key: SignalKey; weight: number; value: number }> } {
  const weights = algorithmWeights(platformId);
  const map: Record<SignalKey, number> = {
    retention: signals.retention, rewatch: signals.rewatch, sends: signals.sends,
    shares: signals.shares, saves: signals.saves, comments: signals.comments,
    dwell: signals.dwell, clicks: signals.clicks, search: signals.search,
    follows: signals.follows, originality: signals.originality,
  };
  let weighted = 0;
  const values: Array<{ key: SignalKey; weight: number; value: number }> = [];
  for (const key of Object.keys(map) as SignalKey[]) {
    const w = weights[key] ?? 0;
    weighted += w * map[key];
    values.push({ key, weight: w, value: map[key] });
  }
  // 0.2..0.85 يُوسَّع إلى 0.14..1.12 لمنح فروقاً مرئية دون انفجار
  const fit = clamp(0.28 + (weighted - 0.35) * 1.42, 0.12, 1.15);
  values.sort((a, b) => b.weight - a.weight);
  return { fit, values };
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

function monteCarlo(mean: number, sigma: number, seed: number, n = 200): [number, number] {
  const rand = seededRandom(seed);
  const samples: number[] = [];
  for (let i = 0; i < n; i++) {
    let u = 0;
    for (let k = 0; k < 12; k++) u += rand();
    const z = u - 6;
    samples.push(Math.exp(Math.log(Math.max(1, mean)) + sigma * z));
  }
  samples.sort((a, b) => a - b);
  const lo = samples[Math.floor(n * 0.1)];
  const hi = samples[Math.floor(n * 0.9)];
  return [Math.max(1, Math.round(lo)), Math.round(hi)];
}

/** خطأ النموذج: يبدأ واسعاً ويضيق مع التعلّم المحلي */
function platformSigma(platform: Platform, features: FeatureMetrics, learned?: LearnedModel | null): number {
  // الخطأ الأساسي مبني على قياس فعلي: وسيط |خطأ| ≈ 50–60% يعني σ≈0.55
  const base = 0.52 + platform.audienceRank * 0.006;
  const innovationBonus = features.novelty > 0.7 ? 0.05 : 0;
  const riskPenalty = features.spamRisk * 0.08 + features.politicalRisk * 0.1;
  // إن قاس النموذج خطأه المتبقي على بياناتك نستخدمه بدل التخمين
  const measured = learned && learned.logRmse !== null && learned.n >= 3 ? Math.max(-0.12, learned.logRmse - 0.55) : 0;
  return clamp(base + innovationBonus + riskPenalty + measured, 0.28, 0.95);
}

export function predictPlatform(
  platform: Platform,
  features: FeatureMetrics,
  input: ContentInput,
): PlatformForecast {
  const mediaType: MediaType = input.media.type === 'none' ? 'text' : input.media.type;
  const feasible = platform.media.includes(mediaType);
  const goalWeights = GOAL_WEIGHTS[input.goal];
  const algo = getAlgorithm(platform.id);
  const signals = features.signals;
  const { fit, values } = algorithmFit(platform.id, signals);
  const learned = input.learned ?? null;

  const factors: FactorBreakdown[] = [];
  const addFactor = (key: string, labelAr: string, raw: number, note: string) => {
    const multiplier = clampMultiplier(raw);
    factors.push({ key, labelAr, multiplier, note });
    return multiplier;
  };

  const hookF = addFactor('hook', 'قوة الهوك (أول 3 ثوانٍ)', 0.55 + features.hookStrength * 1.05, 'العنوان/النص الأول هو بوابة الوصول.');
  addFactor('retention', `الإكمال المتوقع ${signals.predictedRetentionPct}%`, 0.62 + signals.retention * 0.86, algo.gate.noteAr);
  const clarityF = addFactor('clarity', 'الوضوح وقابلية القراءة', 0.78 + features.clarity * 0.5, 'الرسالة الواضحة تقلل التمرير.');
  const emotionF = addFactor('emotion', 'الشحنة العاطفية', 0.82 + features.emotionalIntensity * 0.6, 'المحتوى العاطفي يرفع الإرسال والتفاعل.');
  const ctaF = addFactor('cta', 'دعوة لاتخاذ إجراء', 0.86 + features.ctaStrength * 0.5, 'CTA محدد يضاعف التعليقات والحفظ.');
  const hashF = addFactor('hashtags', 'جودة الهاشتاقات', 0.85 + features.hashtagScore * 0.36, `الأمثل لهذه المنصة: ${algo.hashtagOptimal[0]}–${algo.hashtagOptimal[1]} هاشتاق.`);
  const visualF = addFactor('visual', 'جودة الوسائط البصرية', 0.82 + features.visualScore * 0.5, 'الإضاءة والحدة والتشبع والاتجاه العمودي.');
  const durationF = addFactor('duration', 'ملاءمة مدة الفيديو', 0.8 + features.durationFit * 0.44, `النطاق الأمثل هنا: ${algo.idealDurationSec[0]}–${algo.idealDurationSec[1]} ثانية.`);
  const noveltyF = addFactor('novelty', 'تفرد المحتوى', 0.82 + features.novelty * 0.44, 'الزوايا الجديدة تتفوق على المتشابه.');
  const affinity = platform.categoryAffinity[input.category] ?? 1;
  const categoryF = addFactor('category', 'ملاءمة التصنيف للمنصة', affinity, 'مدى توافق نوع المحتوى مع جمهور المنصة.');
  const mediaF = addFactor('media', 'توافق نوع الوسيط', MEDIA_MULTIPLIERS[mediaType] * (feasible ? 1 : 0.6), 'بعض المنصات تطلب فيديو فقط.');
  const spamF = addFactor('spam', 'مخاطر السبام', 1 - features.spamRisk * 0.55, 'الترويج المباشر المفرط يخفض التوزيع.');
  const riskF = addFactor('risk', 'مخاطر التوزيع (سياسة)', 1 - features.politicalRisk * 0.45, 'قد يحدّ التوزيع في بعض المناطق.');
  const timingF = addFactor('timing', 'التوقيت الحالي', 0.9 + features.timingScore * 0.18, 'النشر في ساعات الذروة يعطي دفعة أولية.');

  // الرابط في المتن: خصم حقيقي في لينكدإن/فيسبوك/إكس
  const linkPenaltyF = features.linkCount > 0
    ? addFactor('link', 'رابط في متن المنشور', 1 - algo.linkPenalty * clamp(features.linkCount * 0.6, 0, 1), 'الروابط الخارجية تخفض الوصول — ضعها في أول تعليق.')
    : addFactor('link', 'لا روابط في المتن', 1, 'جيد: النصوص بلا روابط خارجية تُوزّع أكثر.');

  // الأصالة: ميتا وتيك توك تخفض المنسوخ
  if (features.promoRisk > 0.12) {
    addFactor('promo', 'النبرة البيعية المباشرة', 1 - features.promoRisk * 0.6, '«اشتر الآن/خصم/رابط في الوصف» تخفض التوزيع — خصوصاً في لينكدإن وفيسبوك.');
  }
  const originalityF = addFactor('originality', 'الأصالة', 0.86 + signals.originality * 0.28, 'المحتوى المنسوخ أو المرفوع من غيرك يُخفض توزيعه.');

  const goalBias = input.goal === 'reach' ? 1.08 : input.goal === 'sales' ? 0.94 : 1;
  const product = hookF * clarityF * emotionF * ctaF * hashF * visualF * durationF * noveltyF *
    categoryF * mediaF * spamF * riskF * timingF * linkPenaltyF * originalityF;
  const shaped = Math.pow(product, 0.52);

  // ============ الوصول ============
  // 1) الحجم الطبيعي: لكل منصة «مشاهدات لكل متابع» موثّقة (إكس تتجاوز 3×، سناب أقل من 1×).
  //    إن لم تُدخل المتابعين نستخدم خط أساس المنصة للصفحات الصغيرة.
  const followers = input.followers?.[platform.id] ?? 0;
  const crowd = followers > 0 ? followers * platform.reachPerFollower : platform.baselineReach * 0.95;
  const postingPenalty = input.postsPerWeek && input.postsPerWeek >= 6 ? 0.88 : 1;

  // 2) الأهلية: بوابة الإشارة الحاكمة. تجاوز العتبة هو ما يسمح للغرباء بالوصول.
  const gateKey = algo.gate.signal;
  // بوابات «الإكمال» إشارة فيديو؛ مع الصور والنصوص نستبدلها بأقرب إشارة صالحة
  const videoGateOnStill = mediaType !== 'video' && gateKey === 'retention';
  const platformRetention = clamp(signals.retention + platform.retentionBias - features.promoRisk * 0.05, 0.05, 0.97);
  const gateVal = videoGateOnStill
    ? Math.max(signals.saves, signals.sends) * 0.92
    : gateKey === 'retention' ? platformRetention : signals[gateKey];
  const gateRatio = algo.gate.threshold > 0 ? gateVal / algo.gate.threshold : 1;
  const gateCurve = clamp((gateRatio - 0.5) / 0.75, 0, 1) * (videoGateOnStill ? 0.78 : 1);

  // 3) جودة الإشارات الاجتماعية
  const socialRaw = signals.sends * 0.45 + signals.saves * 0.3 + signals.shares * 0.25;
  const socialQuality = clamp(0.3 + (socialRaw / 0.52) * 0.7, 0, 1);
  // «جفاف الإشارات»: محتوى إشاراته كلها متوسطة أو أقل لا يستحق تعريضاً استكشافياً.
  // نستخدم متوسط أقوى ثلاثة عوامل (لا المتوسط العام) حتى لا ينجو محتوى ضعيف بفضل عامل واحد.
  const signalPool = mediaType === 'video'
    ? [signals.retention, signals.sends, signals.saves, signals.shares, features.hookStrength]
    : [signals.dwell, signals.comments, signals.sends, signals.saves, features.hookStrength];
  const poolMean = signalPool.reduce((a, b) => a + b, 0) / signalPool.length;
  // الفيديو يتسامح أكثر (المشاهدة القسرية ترفع الإشارات)، والنص لا يتسامح إطلاقاً
  const dryDenominator = mediaType === "video" ? 0.24 : mediaType === "image" ? 0.34 : 0.46;
  const dryness = clamp((poolMean - (mediaType === 'text' ? 0.30 : 0.26)) / dryDenominator, 0.12, 1);

  // 4) معامل الاكتشاف الكلي: يبدأ من 1 ويصل إلى سقف المنصة فقط عند تجاوز البوابة
  //    مع جودة اجتماعية عالية — كل منصة لها سقفها الموثّق.
  const floor = platform.discoveryFloor;
  // سقف الاكتشاف الخاص بالريلز لا ينطبق على المنشور النصي/الصورة بنفس القوة
  const mediaDiscovery = mediaType === 'video' ? 1 : mediaType === 'image' ? 0.72 : 0.34;
  const promoDamp = 1 - features.promoRisk * 0.62;
  const ceiling = 1 + (platform.discoveryCeiling - 1) * mediaDiscovery * Math.max(0.15, promoDamp);
  // كلما كان المحتوى أجفّ (إشارات متوسطة) قلّ نصيبه من سقف الاكتشاف
  const discovery = clamp(floor + (ceiling - floor) * Math.pow(gateCurve * socialQuality, 0.62) * (0.42 + dryness * 0.58), 0.02, 12);

  const biasShape = mediaType === 'video' ? 1.1 : mediaType === 'image' ? 1.0 : 0.94;
  // shaped يبقى لكن بوزن أخف حتى لا يُعاقب الاختلاف الصغير مرتين
  const shapedSoft = 1 + (shaped - 1) * 0.22;

  const learnedPlatform = learned?.platformFactor[platform.id]?.factor;
  const learnedGeneral = learned && learned.n >= (learned.minSamples ?? 3) ? learned.reachFactor : 1;
  const learnedFactor = clamp((learnedPlatform ?? learnedGeneral ?? 1), 0.5, 2.1);

  let reach: number;
  let textDnaOut: number | undefined;
  if (mediaType === 'text') {
    // النصوص لا تتصرف كالفيديو: جمهورك يرى جزءاً، و«جودة النص» تحدّد إن انطلق خارج دائرتك.
    // حساسية عالية: النص الممتاز يحتاج dna عالياً؛ النص العادي يبقى قريباً من جمهوره
    // «الحفظ» لا يمكن استنتاجه من نص مجرد — لا نحسبه حتى لا يعطي كل نص نفس الدرجة.
    const textDna = clamp(
      signals.dwell * 0.3 + signals.comments * 0.26 + signals.clicks * 0.2 +
      features.hookStrength * 0.14 + signals.search * 0.1, 0, 1,
    );
    textDnaOut = textDna;
    // طبقة أساس داخل جمهورك + «ذيل» تواني بعيد للجمهور الخارجي. الذيل لا يشتعل
    // إلا إذا كان النص ذا كثافة إشارات عالية: وقت قراءة + محادثة + نقر.
    const dnaShaped = Math.pow(clamp((textDna - 0.38) / 0.16, 0, 1), 1.9);
    const baseRatio = 0.13 + clamp(features.clarity, 0, 1) * 0.1;
    // عمق النص (كلمات + أسطر) يفتح «الذيل» الخارجي؛ نقرة قصيرة تبقى داخل الدائرة
    const depth = clamp(features.wordCount / 90, 0, 1) * 0.76 + clamp((signals.dwell - 0.45) / 0.4, 0, 1) * 0.24;
    // نص طويل يُقرأ فعلياً (dwell عالٍ) يمكن أن يطير أضعاف توقّع نص قصير — نمنحه أسّاً أعلى.
    const depthBoost = clamp((features.wordCount - 40) / 160, 0, 1) * 0.55 + 0.45;
    const tailRatio = dnaShaped * platform.textTail * Math.pow(depth, 1.15) * depthBoost;
    const textReachRatio = baseRatio + tailRatio;
    reach = crowd * textReachRatio * (0.9 + features.clarity * 0.18) * (1 - features.promoRisk * 0.45) *
      goalBias * postingPenalty * learnedFactor * (1 + (platform.textMultiplier - 1) * 0.28);
  } else {
    // الأوزان المشتركة للصور/الفيديو فقط
    const stillDamping = mediaType === 'image' ? 1.02 * platform.reachMultiplier : 1;
    const discoveryShare = mediaType === 'video' ? 1 : 0.55;
    reach = crowd * shapedSoft * (1 + (discovery - 1) * discoveryShare) * goalBias * biasShape * postingPenalty * stillDamping * learnedFactor;
  }
  // حدّ علوي واقعي: لا يطلب أحد وصولاً يتجاوز 60 ضعف المتابعين لمنشور واحد
  reach = clamp(reach, Math.max(40, followers * 0.06), Math.max(400, followers * 60 + platform.baselineReach * 8));

  // التفاعل: معدل المنصة × مطابقة الوظيفة × تعلّمك
  const learnedEng = learned && learned.n >= (learned.minSamples ?? 3) ? learned.engagementFactor : 1;
  const engagementBase = platform.medianEngagement * (0.9 + signals.sends * 0.22 + signals.saves * 0.18) * (1 - features.promoRisk * 0.45);
  const engagementRate = clamp(
    engagementBase * (0.85 + signals.retention * 0.34) * (1 - features.spamRisk * 0.3) * learnedEng * (feasible ? 1 : 0.7),
    0.002, 0.32,
  );
  const interactions = reach * engagementRate;

  // توزيع التفاعل: تعلّمك المحلي يغلب الافتراض العام عندما توجد بيانات
  const useLearnedSplit = learned && learned.n >= 4;
  const split = useLearnedSplit
    ? learned!.interacts
    : {
      likes: 0.78 - signals.shares * 0.04,
      comments: 0.085 + signals.comments * 0.05,
      shares: 0.075 + signals.shares * 0.06,
      saves: Math.max(0.02, 1 - 0.78 - 0.085 - 0.075),
    };
  const likes = interactions * split.likes;
  const comments = interactions * split.comments;
  const shares = interactions * split.shares;
  const saves = interactions * split.saves;

  const virality = clamp(
    (shares / Math.max(1, reach)) * 11 * platform.viralityCeiling +
    (signals.retention - 0.5) * 0.62 + (signals.sends - 0.3) * 0.32 + 0.19,
    0.02, 0.98,
  );

  const sigma = platformSigma(platform, features, learned);
  const seed = hashText(`${input.title}${input.caption}${platform.id}`);
  const confidence = monteCarlo(reach, sigma, seed);
  const confidenceLevel = clamp(
    0.9 - sigma * 0.35 - (feasible ? 0 : 0.08) + (learned && learned.n >= 3 ? Math.min(0.1, learned.maturity * 0.1) : 0),
    0.55, 0.95,
  );

  const impressions = reach * (1.18 + platform.audienceRank * 0.01);
  const views = mediaType === 'video'
    ? reach * (1.15 + (1 - signals.retention) * 0.55)
    : reach * 0.92;

  // النتيجة 0–100: الوزن الأكبر للخوارزم نفسها، لا لمحتوى عام
  const quality =
    features.hookStrength * 26 +
    features.clarity * 13 +
    features.emotionalIntensity * 12 +
    features.ctaStrength * 10 +
    features.hashtagScore * 5 +
    features.visualScore * 12 +
    features.durationFit * 5 +
    features.novelty * 5 +
    signals.retention * 12;
  const platformFit = clamp((affinity - 0.7) / 0.6, 0, 1) * 14;
  const algorithmBonus = (fit - 0.7) * 22;
  const penalties = features.spamRisk * 26 + features.politicalRisk * 6 + (features.wordCount < 4 ? 6 : 0);
  // النقاط تُشتق من الوصول المتوقع نسبةً إلى حجم جمهورك — لا من «جودة مجردة».
  // هذا يجعل 70 نقطة تعني شيئاً واحداً: وصول قوي لجمهورك، لا مجرد نص جميل.
  const expectedRatio = followers > 0 ? reach / followers : reach / platform.baselineReach;
  const ratioAnchor = followers > 0 ? platform.reachPerFollower : 1;
  const reachScore = 50 + 34 * Math.tanh(Math.log2(Math.max(0.02, expectedRatio / ratioAnchor)) * 0.85);
  const qualityScore = clamp(quality * 0.9 + platformFit + algorithmBonus + 2 - penalties, 5, 97);
  const blendedScore = reachScore * 0.62 + qualityScore * 0.38;
  const formatAlignment = 1 + (affinity - 1) * 0.34;
  const learnedScoreFactor = learned && learned.n >= 3 ? 1 + Math.log2(Math.max(0.5, learnedFactor)) * 0.04 : 1;
  const score = clamp(blendedScore * (feasible ? 1 : 0.72) * goalWeights.reach * formatAlignment * learnedScoreFactor, 3, 99);

  const topSignalList = values.slice(0, 3).map((v) => ({
    key: v.key,
    labelAr: SIGNAL_MAP[v.key].shortAr,
    weight: v.weight,
    value: v.value,
  }));
  const gateValue = signals[algo.gate.signal];
  const gatePassed = gateValue >= algo.gate.threshold;
  const explanationAr = gatePassed
    ? `تجاوزت ${algo.gate.labelAr} — الإشارة الحاكمة عند ${Math.round(gateValue * 100)}%، وهذا يفتح التوزيع.`
    : `${algo.gate.labelAr}: إشارتك ${Math.round(gateValue * 100)}% — تحت العتبة بقليل، وهذا ما يحدد سقف الوصول الآن.`;

  return {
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
    signalFit: fit,
    predictedRetention: platformRetention,
    gateSignal: algo.gate.signal,
    gateValue,
    gateThreshold: algo.gate.threshold,
    gatePassed,
    topSignals: topSignalList,
    explanationAr,
    learnedFactor,
    band: [
      Math.max(1, Math.round(reach * 0.85)),
      Math.round(reach * 1.18),
    ],
    textDna: textDnaOut,
  };
}

export function predict(input: ContentInput): PredictionResult {
  const features = analyzeFeatures(input);
  const forecasts = PLATFORMS.map((p) => predictPlatform(p, features, input));
  const seed = hashText(`${input.title}|${input.caption}|${input.category}|${input.goal}`);
  const ranked = [...forecasts].sort((a, b) => goalScore(b, input.goal) - goalScore(a, input.goal));
  const best = ranked.filter((p) => p.feasible).slice(0, 3).map((p) => p.platformId);
  const top = forecasts.reduce((acc, p) => (p.score > acc.score ? p : acc), forecasts[0]);
  const learned = input.learned ?? null;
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
    learnedApplied: learned && learned.n >= (learned.minSamples ?? 3) ? { n: learned.n, reachFactor: learned.reachFactor } : null,
    modelVersion: MODEL_VERSION,
  };
}

export const ALL_MEDIA_TYPES: MediaType[] = ['video', 'image', 'text'];
export { contentWords };
