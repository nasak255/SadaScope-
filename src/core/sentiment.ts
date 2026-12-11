/**
 * تحليل المشاعر المحلي: معجم عربي/متعدد اللغات + إيموجي + مبالغة + مواضيع الانفعال.
 * ينتج توزيعاً على 10 مشاعر وميلاً عاماً ونبرة مقترحة.
 */

import { LANGUAGES, type LangCode } from './constants';
import { detectLanguage, extractEmojis, normalizeArabic, tokenize } from './text';
import { clamp } from './util';

export type EmotionLabel =
  | 'joy' | 'trust' | 'surprise' | 'sadness' | 'anger'
  | 'fear' | 'disgust' | 'anticipation' | 'curiosity' | 'admiration';

export interface EmotionScore {
  label: EmotionLabel;
  score: number;
}

export interface SentimentResult {
  /** من -1 (سلبي) إلى 1 (إيجابي) */
  score: number;
  label: 'positive' | 'negative' | 'neutral' | 'mixed';
  confidence: number;
  emotions: EmotionScore[];
  dominantEmotion: EmotionLabel;
  positiveHits: string[];
  negativeHits: string[];
  emojiBalance: number;
  intensity: number;
  language: LangCode;
  summary: string;
  toneSuggestion: string;
}

const LEXICON: Record<EmotionLabel, string[]> = {
  joy: [
    'سعيد', 'سعادة', 'فرح', 'فرحة', 'مبسوط', 'ضحك', 'أضحك', 'مضحك', 'جميل', 'رائع', 'ممتاز', 'يضحكني', 'هههه', '😂', '😄', '😍', '🥳', '❤️',
    'happy', 'joy', 'fun', 'laugh', 'lol', 'haha', 'love', 'great', 'awesome', 'excited', 'delighted', 'joyful', '🎉',
    'heureux', 'joie', 'super', 'génial', 'feliz', 'alegría', 'genial', 'glücklich', 'freude', 'mutlu', 'harika',
    'felice', 'gioia', 'feliz', 'alegria', 'счастлив', 'радость', 'senang', 'bahagia', 'खुश', 'आनंद',
  ],
  trust: [
    'أثق', 'ثقة', 'موثوق', 'أمان', 'مصداقية', 'أفضل', 'ينصح', 'أنصح', 'مضمون', 'أصلي', 'بجودة', 'مفيد', 'موثوقة',
    'trust', 'reliable', 'safe', 'recommend', 'quality', 'authentic', 'proven', 'honest', 'valuable',
    'confiance', 'fiable', 'confianza', 'vertrauen', 'güven', 'confiança', 'fiducia', 'fiável',
    'доверять', 'надежный', 'percaya', 'विश्वास', '信頼', '신뢰', '信任',
  ],
  surprise: [
    'مفاجأة', 'صدمة', 'لا أصدق', 'واو', 'مذهل', 'غريب', 'غير متوقع', 'أوه', 'يا إلهي', '😲', '🤯', '😱', '😮',
    'surprise', 'shocking', 'unexpected', 'wow', 'amazing', 'unbelievable', 'mind-blowing', 'whoa',
    'surprise', 'incroyable', 'sorpresa', 'инcrível', 'überraschung', 'sürpriz', 'surpresa', 'sorpresa',
    'удивление', 'kejutan', 'आश्चर्य', 'びっくり', '놀라운', '惊喜',
  ],
  sadness: [
    'حزين', 'حزن', 'أسف', 'دموع', 'يبكي', 'مؤلم', 'وحيد', 'فقدت', 'وداع', 'كئيب', 'مكتئب', 'يؤلم', '😢', '😭', '💔', '😔',
    'sad', 'sadness', 'cry', 'tears', 'alone', 'loss', 'grief', 'heartbroken', 'depressed', 'lonely',
    'triste', 'tristesse', 'larmes', 'sad', 'tristeza', 'llanto', 'traurig', 'üzgün', 'üzücü', 'tristeza',
    'грусть', 'слезы', 'sedih', 'duka', 'उदास', '悲しい', '슬픈', '悲伤',
  ],
  anger: [
    'غاضب', 'غضب', 'أكره', 'كره', 'سيء', 'فظيع', 'مزعج', 'أسوأ', 'مستفز', 'ظلم', 'صراخ', '😡', '🤬', '😤',
    'angry', 'anger', 'hate', 'terrible', 'awful', 'annoying', 'worst', 'furious', 'scam', 'unfair',
    'colère', 'déteste', 'furieux', 'enojado', 'odio', 'wütend', 'hass', 'öfke', 'kızgın', 'arrabbiato', 'odio',
    'злой', 'ненавижу', 'marah', 'benci', 'गुस्सा', '怒り', '화남', '愤怒',
  ],
  fear: [
    'خوف', 'خائف', 'رعب', 'مرعب', 'خطر', 'تحذير', 'احترس', 'قلق', 'توتر', 'ريبة', 'مخيف', '😨', '😰', '😱',
    'fear', 'scary', 'danger', 'warning', 'afraid', 'terrified', 'anxious', 'risk', 'threat', 'panic',
    'peur', 'dangereux', 'effrayant', 'miedo', 'peligro', 'angst', 'gefahr', 'korku', 'tehlike', 'paura', 'paura',
    'страх', 'опасность', 'takut', 'bahaya', 'डर', '恐怖', '무서운', '恐惧',
  ],
  disgust: [
    'مقرف', 'قرف', 'بشع', 'اشمئزاز', 'مزيّف', 'كذاب', 'نصب', 'احتيال', 'زائف', 'ملل', 'ممل', 'بارد', '🤢', '🤮',
    'disgusting', 'gross', 'fake', 'scam', 'cringe', 'boring', 'yuck', 'nasty',
    'dégoûtant', 'faux', 'asqueroso', 'falso', 'ekelhaft', 'falsch', 'iğrenç', 'sahte', 'disgustoso',
    'отвратительно', 'фальшивый', 'menjijikkan', 'घृणा', '嫌恶', '역겨운', '恶心',
  ],
  anticipation: [
    'قريباً', 'انتظر', 'قادم', 'ترقب', 'جديد', 'غداً', 'بعد قليل', 'استعد', 'لا يفوتك', 'الحق', 'فرصة', 'عرض', 'تخفيض', 'حجز',
    'coming', 'soon', 'wait', 'expect', 'new', 'tomorrow', 'launch', 'deal', 'limited', 'don\'t miss', 'offer', 'sale',
    'bientôt', 'attendre', 'nouveau', 'oferta', 'nuevo', 'bald', 'neu', 'angebot', 'yakında', 'yeni', 'presto', 'nuovo',
    'скоро', 'новый', 'segera', 'baru', 'जल्द', 'まもなく', '곧', '即将',
  ],
  curiosity: [
    'كيف', 'لماذا', 'ليش', 'وش', 'ماذا لو', 'سر', 'السر', 'حقيقة', 'هل تعلم', 'اكتشف', 'تعرف', 'هل جربت', 'سؤال', '؟',
    'how', 'why', 'what if', 'secret', 'truth', 'did you know', 'discover', 'curious', 'wonder', 'question', '?',
    'comment', 'pourquoi', 'secret', 'por qué', 'secreto', 'warum', 'geheim', 'neden', 'sır', 'perché', 'segreto',
    'почему', 'секрет', 'mengapa', 'rahasia', 'क्यों', 'なぜ', '왜', '为什么',
  ],
  admiration: [
    'مبدع', 'إبداع', 'فخور', 'تحية', 'أحسنت', 'بطل', 'أسطورة', 'احترام', 'ملهم', 'تقدير', 'احترم', '👏', '🙌', '🔥', '💪',
    'inspire', 'proud', 'brilliant', 'legend', 'respect', 'impressive', 'talent', 'masterpiece', 'admire',
    'inspirant', 'fier', 'admirable', 'orgulloso', 'admiro', 'inspirierend', 'stolz', 'ilham', 'hayran', 'ammiro',
    'вдохновляет', 'гордый', 'kagum', 'बंगुर', '感動', '감동', '令人钦佩',
  ],
};

const EMOJI_EMOTION: Record<string, EmotionLabel> = {
  '😂': 'joy', '🤣': 'joy', '😄': 'joy', '😍': 'joy', '🥰': 'joy', '😊': 'joy', '❤️': 'joy', '💖': 'joy', '🥳': 'joy', '🎉': 'joy',
  '😢': 'sadness', '😭': 'sadness', '💔': 'sadness', '😔': 'sadness', '😞': 'sadness',
  '😡': 'anger', '🤬': 'anger', '😤': 'anger', '👎': 'anger',
  '😱': 'fear', '😨': 'fear', '😰': 'fear', '⚠️': 'fear',
  '🤢': 'disgust', '🤮': 'disgust', '🙄': 'disgust',
  '🤯': 'surprise', '😲': 'surprise', '😮': 'surprise', '😳': 'surprise',
  '🔥': 'admiration', '👏': 'admiration', '🙌': 'admiration', '💪': 'admiration', '✨': 'admiration', '💯': 'admiration', '🏆': 'admiration',
  '🤔': 'curiosity', '👀': 'curiosity', '❓': 'curiosity',
  '⏳': 'anticipation', '🔔': 'anticipation', '🛒': 'anticipation',
  '🤝': 'trust', '✅': 'trust', '🔒': 'trust', '💎': 'trust',
};

const POSITIVE_LABELS: EmotionLabel[] = ['joy', 'trust', 'anticipation', 'curiosity', 'admiration', 'surprise'];

const EMOTION_NAMES: Record<EmotionLabel, { ar: string; emoji: string }> = {
  joy: { ar: 'فرح', emoji: '😄' },
  trust: { ar: 'ثقة', emoji: '🤝' },
  surprise: { ar: 'دهشة', emoji: '🤯' },
  sadness: { ar: 'حزن', emoji: '😢' },
  anger: { ar: 'غضب', emoji: '😠' },
  fear: { ar: 'خوف', emoji: '😨' },
  disgust: { ar: 'نفور', emoji: '🤢' },
  anticipation: { ar: 'ترقّب', emoji: '⏳' },
  curiosity: { ar: 'فضول', emoji: '🤔' },
  admiration: { ar: 'إعجاب', emoji: '👏' },
};

export function emotionName(label: EmotionLabel): string {
  return EMOTION_NAMES[label].ar;
}
export function emotionEmoji(label: EmotionLabel): string {
  return EMOTION_NAMES[label].emoji;
}

function countHits(norm: string, tokens: Set<string>, list: string[]): { count: number; hits: string[] } {
  let count = 0;
  const hits: string[] = [];
  for (const term of list) {
    const t = normalizeArabic(term);
    if (!t) continue;
    if (/^[a-z\u0600-\u06FF]+$/.test(t) && t.length <= 3) {
      if (tokens.has(t)) { count++; hits.push(term); }
    } else if (norm.includes(t)) {
      count++;
      hits.push(term);
    }
  }
  return { count, hits };
}

export function analyzeSentiment(text: string, langHint?: LangCode): SentimentResult {
  const guess = langHint ?? detectLanguage(text).lang;
  const lang = guess;
  const norm = normalizeArabic(text);
  const tokens = new Set(tokenize(text).map(normalizeArabic));
  const emojis = extractEmojis(text);

  const raw: Record<EmotionLabel, number> = {
    joy: 0, trust: 0, surprise: 0, sadness: 0, anger: 0,
    fear: 0, disgust: 0, anticipation: 0, curiosity: 0, admiration: 0,
  };
  const positiveHits: string[] = [];
  const negativeHits: string[] = [];

  // استخدم قواميس اللغة الحالية + العربية + الإنجليزية للمزج
  const langs: LangCode[] = [...new Set([lang, 'ar', 'en'] as LangCode[])];
  for (const l of langs) {
    const meta = LANGUAGES[l];
    if (!meta) continue;
    for (const p of meta.pos) {
      const pn = normalizeArabic(p);
      if (pn.length < 3) continue;
      if (norm.includes(pn) && !positiveHits.includes(p)) positiveHits.push(p);
    }
    for (const n of meta.neg) {
      const nn = normalizeArabic(n);
      if (nn.length < 3) continue;
      if (norm.includes(nn) && !negativeHits.includes(n)) negativeHits.push(n);
    }
  }

  for (const [label, list] of Object.entries(LEXICON) as Array<[EmotionLabel, string[]]>) {
    const { count } = countHits(norm, tokens, list);
    raw[label] += count;
  }

  let emojiBalance = 0;
  for (const e of emojis) {
    const label = EMOJI_EMOTION[e];
    if (label) {
      raw[label] += 1.6;
      emojiBalance += POSITIVE_LABELS.includes(label) ? 1 : -1;
    }
  }
  // تراكم الصيغة: العلامات المباشرة والمعجم تؤثر في المجموع العام
  const posHitsCount = positiveHits.length;
  const negHitsCount = negativeHits.length;
  if (posHitsCount + negHitsCount > 0) {
    const posShare = posHitsCount / (posHitsCount + negHitsCount);
    raw.joy += posShare * 1.5;
    raw.trust += posShare * 1.0;
    raw.admiration += (1 - posShare) * 0.2;
    raw.sadness += (1 - posShare) * 1.2;
    raw.anger += (1 - posShare) * 1.1;
    raw.surprise += 0.4;
  }
  // الترقب/الفضول من علامات الترقيم والاستفهام
  if (/[؟?]/.test(text)) raw.curiosity += 0.7;
  if (/(عرض|خصم|تخفيض|حصري|جديد|قريباً|الآن فقط|offer|sale|discount|soon)/i.test(text)) raw.anticipation += 0.8;

  // المبالغة: تكرار حروف (رائـــع) أو علامات تعجب متعددة
  const exaggeration = (text.match(/([!！؟?])\1{1,}/g)?.length ?? 0) + (text.match(/([\u0600-\u06FF])\1{2,}/g)?.length ?? 0);
  const intensity = clamp(
    (positiveHits.length + negativeHits.length) / 6 + emojis.length / 10 + exaggeration * 0.1,
    0, 1,
  );

  const emotions: EmotionScore[] = (Object.keys(raw) as EmotionLabel[])
    .map((label) => ({ label, score: raw[label] }))
    .map((e) => ({ ...e, score: e.score * (e.label === 'curiosity' && /[؟?]/.test(text) ? 1.4 : 1) }));
  const total = emotions.reduce((acc, e) => acc + e.score, 0);
  const normalizedEmotions = emotions
    .map((e) => ({ ...e, score: total > 0 ? Math.round((e.score / total) * 1000) / 1000 : 0 }))
    .sort((a, b) => b.score - a.score);
  // بلا إشارات عاطفية: لا نختلق مشاعر — تعادَل + غلبة فضول محايدة
  const dominantEmotion = total > 0 ? normalizedEmotions[0]?.label ?? 'curiosity' : 'curiosity';

  const pos = positiveHits.length * 1 + (raw.joy + raw.trust + raw.admiration + raw.anticipation);
  const neg = negativeHits.length * 1 + (raw.sadness + raw.anger + raw.fear + raw.disgust);
  const sentimentRaw = (pos - neg) / Math.max(1, pos + neg);
  const score = clamp(sentimentRaw * 0.75 + emojiBalance * 0.06, -1, 1);
  const label: SentimentResult['label'] =
    pos > 1.2 && neg > 1.2 && Math.abs(score) < 0.25 ? 'mixed'
      : score > 0.14 ? 'positive'
        : score < -0.14 ? 'negative'
          : 'neutral';
  const confidence = clamp(0.45 + (positiveHits.length + negativeHits.length + emojis.length) / 12, 0.45, 0.97);
  const summary = total === 0 && label === 'neutral'
    ? 'لا توجد مؤشرات عاطفية قوية في النص — النبرة معلوماتية محايدة. أضف مثالاً أو سؤالاً لرفع التفاعل.'
    : buildSummary(label, dominantEmotion, score);

  return {
    score,
    label,
    confidence,
    emotions: normalizedEmotions,
    dominantEmotion,
    positiveHits: positiveHits.slice(0, 8),
    negativeHits: negativeHits.slice(0, 8),
    emojiBalance,
    intensity,
    language: lang,
    summary,
    toneSuggestion: toneSuggestion(label, dominantEmotion),
  };
}

function buildSummary(label: SentimentResult['label'], dominant: EmotionLabel, score: number): string {
  const pct = Math.round(Math.abs(score) * 100);
  const base: Record<SentimentResult['label'], string> = {
    positive: `المشاعر إيجابية بوضوح (${pct}%) — المحتوى يوحي بالحماس والقبول، وهي بيئة ممتازة للتفاعل.`,
    negative: `المشاعر سلبية (${pct}%) — انتبه: النبرة قد تولّد جدلاً أو رفضاً. حسّن السياق والخاتمة.`,
    neutral: 'النبرة محايدة/معلوماتية — ممتازة للتعليم والأخبار، لكنها تحتاج دفعة عاطفية لزيادة التفاعل.',
    mixed: 'المشاعر مختلطة — إيجابية وسلبية معاً. قد يصنع ذلك نقاشاً قوياً إن وُجّه بذكاء.',
  };
  return `${base[label]} المشعر الأبرز: ${emotionName(dominant)} ${emotionEmoji(dominant)}.`;
}

function toneSuggestion(label: SentimentResult['label'], dominant: EmotionLabel): string {
  if (label === 'negative') return 'حوّل النبرة للأمل أو الحل العملي، وابدأ بالتعاطف قبل الطرح.';
  if (label === 'neutral') return 'أضف قصة قصيرة أو مثالاً حياً لرفع الشحنة العاطفية دون فقدان المصداقية.';
  if (dominant === 'anticipation') return 'حافظ على الترقب، وذكّر الجمهور بالموعد أو الهدية في النهاية.';
  if (dominant === 'admiration') return 'عزّز الإعجاب بإظهار الجهد خلف الكواليس.';
  return 'نبرة متوازنة وجيدة — قدّم سؤالاً في الختام لتثبيت التفاعل.';
}
