/**
 * أدوات تحليل النصوص العربية/متعددة اللغات:
 * تطبيع، كلمات، مقاطع، قراءة، كشف لغة، هاشتاقات، إيموجي، لهجة.
 */

import { LANGUAGES, SUPPORTED_LANGUAGES, type LangCode } from './constants';

const ARABIC_DIACRITICS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E8\u06EA-\u06ED]/g;
const TATWEEL = /\u0640/g;
const ZERO_WIDTH = /[\u200B-\u200D\uFEFF]/g;

const ARABIC_LETTER = /[\u0600-\u06FF]/;
const LATIN_LETTER = /[A-Za-z]/;
const EMOJI_REGEX = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{1F3FB}-\u{1F3FF}]/gu;

/** تطبيع عربي: إزالة تشكيل وتطويل، توحيد الألف والياء والهاء. */
export function normalizeArabic(text: string): string {
  return text
    .replace(ZERO_WIDTH, '')
    .replace(ARABIC_DIACRITICS, '')
    .replace(TATWEEL, '')
    .replace(/[إأآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ة/g, 'ه')
    .toLowerCase();
}

/** تطبيع عام للنص للبحث في القواميس. */
export function normalizeText(text: string): string {
  return normalizeArabic(text)
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** كلمات النص (تدعم العربية واللاتينية والصينية) */
export function tokenize(text: string): string[] {
  const cleaned = text.replace(/https?:\/\/\S+/g, ' ').replace(/[@#][\w\u0600-\u06FF_]+/g, ' ');
  const matches = cleaned.match(/[\u0600-\u06FF]+|[A-Za-z][A-Za-z'’-]*|[\u4E00-\u9FFF\u3040-\u30FF\uAC00-\uD7AF]+|\d+(?:[.,]\d+)?/g);
  return matches ?? [];
}

/** كلمات المحتوى بعد إسقاط كلمات الوقف */
export function contentWords(text: string, stopwords: Set<string>): string[] {
  return tokenize(text)
    .map((w) => normalizeArabic(w))
    .filter((w) => w.length > 1 && !stopwords.has(w) && !/^\d+$/.test(w));
}

export interface LanguageGuess {
  lang: LangCode;
  confidence: number;
  scores: Array<{ lang: LangCode; score: number }>;
}

const LATIN_HINTS: Record<string, string[]> = {
  en: ['the', 'and', 'you', 'this', 'that', 'with', 'for', 'are', 'your', 'our', 'from', 'have', 'will', 'not', 'just', 'about'],
  fr: ['le', 'la', 'les', 'des', 'une', 'est', 'avec', 'pour', 'dans', 'vous', 'nous', 'pas', 'plus', 'sur', 'que', 'au', 'aux', 'être'],
  es: ['el', 'la', 'los', 'las', 'que', 'con', 'para', 'una', 'por', 'como', 'más', 'pero', 'sus', 'este', 'esta', 'muy', 'hola'],
  de: ['der', 'die', 'das', 'und', 'mit', 'für', 'auf', 'nicht', 'ein', 'eine', 'ist', 'sind', 'auch', 'aber', 'wir', 'ich', 'du'],
  tr: ['ve', 'bir', 'bu', 'için', 'ile', 'çok', 'daha', 'gibi', 'olarak', 'ben', 'sen', 'biz', 'değil', 'var', 'yok', 'nasıl'],
  pt: ['o', 'a', 'os', 'as', 'que', 'com', 'para', 'uma', 'por', 'como', 'mais', 'não', 'você', 'muito', 'isso', 'são'],
  it: ['il', 'lo', 'la', 'gli', 'che', 'con', 'per', 'una', 'sono', 'non', 'più', 'questo', 'come', 'ma', 'anche', 'molto'],
  id: ['yang', 'dan', 'di', 'ke', 'dari', 'ini', 'itu', 'dengan', 'untuk', 'pada', 'adalah', 'tidak', 'saya', 'kamu'],
  nl: ['de', 'het', 'een', 'en', 'van', 'op', 'met', 'voor', 'is', 'zijn', 'niet', 'dat', 'dit', 'ik', 'ook', 'maar'],
};

/** كشف اللغة محلياً عبر إحصاء الحروف وكلمات الوقف. */
export function detectLanguage(text: string): LanguageGuess {
  const sample = text.slice(0, 4000);
  const letters = sample.replace(/[^\p{L}\s]/gu, ' ');
  const words = letters.toLowerCase().split(/\s+/).filter(Boolean);
  const scores = new Map<string, number>();

  const total = Math.max(1, words.length);
  const scriptCounts = {
    arabic: 0,
    latin: 0,
    cjk: 0,
    hebrew: 0,
    devanagari: 0,
    hangul: 0,
    kana: 0,
  };
  for (const ch of sample) {
    if (ARABIC_LETTER.test(ch)) scriptCounts.arabic++;
    else if (LATIN_LETTER.test(ch)) scriptCounts.latin++;
    else if (/[\u3040-\u30FF]/.test(ch)) scriptCounts.kana++;
    else if (/[\uAC00-\uD7AF]/.test(ch)) scriptCounts.hangul++;
    else if (/[\u4E00-\u9FFF]/.test(ch)) scriptCounts.cjk++;
    else if (/[\u0590-\u05FF]/.test(ch)) scriptCounts.hebrew++;
    else if (/[\u0900-\u097F]/.test(ch)) scriptCounts.devanagari++;
  }

  if (scriptCounts.arabic > 0) {
    const rtlWords = words.filter((w) => ARABIC_LETTER.test(w));
    const hint = (list: string[]) => rtlWords.filter((w) => list.includes(normalizeArabic(w))).length;
    // مؤشرات فارسية/أردية
    const faHints = ['است', 'هست', 'نیست', 'این', 'آن', 'با', 'برای', 'که', 'در', 'به', 'از', 'می', 'های'].filter((w) => rtlWords.includes(w)).length;
    const urHints = ['ہے', 'ہیں', 'کی', 'کا', 'کے', 'میں', 'سے', 'نہیں', 'یہ', 'وہ', 'اور', 'کو'].filter((w) => sample.includes(w)).length;
    const egyptian = ['ازاي', 'إزاي', 'ايه', 'إيه', 'ده', 'دي', 'عشان', 'بتاع', 'كده', 'حاجة', 'مش', 'خالص', 'أوي', 'قوي', 'يعني'].filter((w) => normalizeArabic(sample).includes(w)).length;
    const gulf = ['وش', 'شلون', 'كيفك', 'وايد', 'زين', 'الحين', 'هالحين', 'عشان', 'ياخي', 'ترا', 'ترى', 'ابي', 'أبي', 'صج'].filter((w) => normalizeArabic(sample).includes(w)).length;
    void egyptian; void gulf; void hint;
    if (faHints >= 2 && (sample.includes('ی') || sample.includes('ک') || rtlWords.some((w) => w.endsWith('ها') || w.endsWith('می')))) {
      scores.set('fa', 0.85);
    } else if (urHints >= 2) {
      scores.set('ur', 0.85);
    } else {
      scores.set('ar', 0.95);
    }
  }

  if (scriptCounts.hebrew > scriptCounts.arabic * 0.5 && scriptCounts.hebrew > 0) scores.set('he', Math.max(scores.get('he') ?? 0, 0.9));
  if (scriptCounts.kana > 0) scores.set('ja', 0.95);
  else if (scriptCounts.hangul > 0) scores.set('ko', 0.95);
  else if (scriptCounts.cjk > 0) scores.set('zh', (scores.get('zh') ?? 0) + 0.8);
  if (scriptCounts.devanagari > 0) scores.set('hi', 0.9);

  if (scriptCounts.latin > 0) {
    for (const [lang, hints] of Object.entries(LATIN_HINTS)) {
      const meta = LANGUAGES[lang as LangCode];
      if (!meta) continue;
      let hits = 0;
      for (const w of words) {
        if (meta.stopwords.has(w) || hints.includes(w)) hits++;
      }
      const uniq = new Set(words).size || 1;
      const boost = ['tr'].includes(lang) ? (sample.match(/[çğışöüÇĞİŞÖÜ]/g)?.length ?? 0) / 10 : 0;
      const score = (hits / Math.min(uniq, 80)) * 2.2 + boost;
      if (score > 0) scores.set(lang, Math.max(scores.get(lang) ?? 0, score));
    }
    if (scores.size === 0 || Math.max(...scores.values()) < 0.05) scores.set('en', 0.5);
  }

  if (scores.size === 0) scores.set('en', 0.3);
  // العربية حاضرة بقوة إن وُجدت
  if (scriptCounts.arabic > scriptCounts.latin) {
    scores.set('ar', Math.max(0.6, scores.get('ar') ?? 0));
  }
  void total;

  const sorted = [...scores.entries()]
    .map(([lang, score]) => ({ lang: lang as LangCode, score }))
    .filter((s) => LANGUAGES[s.lang])
    .sort((a, b) => b.score - a.score);
  const best = sorted[0] ?? { lang: 'en' as LangCode, score: 0.3 };
  const sum = sorted.slice(0, 3).reduce((acc, s) => acc + s.score, 0) || 1;
  return {
    lang: best.lang,
    confidence: Math.min(0.98, Math.max(0.3, best.score / sum)),
    scores: sorted.slice(0, 4),
  };
}

export interface Hashtag {
  raw: string;
  tag: string;
  lang: string;
}

export function extractHashtags(text: string): Hashtag[] {
  const out: Hashtag[] = [];
  const seen = new Set<string>();
  const re = /#([\p{L}\p{N}_\u0600-\u06FF]+)/gu;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const tag = m[1];
    const key = normalizeArabic(tag);
    if (seen.has(key)) continue;
    seen.add(key);
    const guess = detectLanguage(tag);
    out.push({ raw: m[0], tag, lang: guess.lang });
  }
  return out;
}

export function extractMentions(text: string): string[] {
  const re = /@([\p{L}\p{N}_.]+)/gu;
  const out: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) out.push(`@${m[1]}`);
  return [...new Set(out)];
}

export function extractEmojis(text: string): string[] {
  return text.match(EMOJI_REGEX) ?? [];
}

export function extractLinks(text: string): string[] {
  return text.match(/https?:\/\/[^\s]+/g) ?? [];
}

/** تقدير عدد المقاطع الصوتية (لقراءة النص) — تقريب للأداء البصري. */
export function estimateSyllables(word: string): number {
  if (ARABIC_LETTER.test(word)) {
    const letters = normalizeArabic(word).replace(/[^ء-ي]/g, '');
    const longVowels = (letters.match(/[اويين]/g) ?? []).length;
    return Math.max(1, Math.round(letters.length / 2.1) + Math.floor(longVowels / 4));
  }
  const w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return 1;
  const groups = w.match(/[aeiouy]+/g)?.length ?? 1;
  const silentE = w.endsWith('e') && groups > 1 ? 1 : 0;
  return Math.max(1, groups - silentE);
}

/** لهجة تقريبية للعربية — مزايا إضافية للتوصيات. */
export type Dialect = 'gulf' | 'egyptian' | 'levantine' | 'maghrebi' | 'msa' | 'mixed' | 'unknown';

/**
 * علامات اللهجة: الوزن 2 = حصرية تقريباً، 1 = مشتركة بين أكثر من لهجة.
 * إعطاء المشترك وزناً أخف يمنع التعادلات الكاذبة (مثل «وش» الخليجية/الشامية).
 */
const DIALECT_MARKERS: Record<Exclude<Dialect, 'mixed' | 'unknown' | 'msa'>, Array<[string, number]>> = {
  gulf: [
    ['وش', 1], ['شلون', 2], ['وايد', 2], ['زين', 1], ['الحين', 2], ['ترا', 2], ['ترى', 2], ['ابغى', 2],
    ['ابي', 1], ['أبي', 1], ['صج', 2], ['يعطيك', 1], ['يبه', 2], ['ياخي', 2], ['ماكو', 2], ['عساك', 2], ['هلا', 1], ['شخبار', 2],
  ],
  egyptian: [
    ['ازاي', 2], ['إزاي', 2], ['ايه', 1], ['إيه', 1], ['ده', 1], ['دي', 1], ['عشان', 1], ['بتاع', 2], ['كده', 2],
    ['حاجة', 1], ['مش', 1], ['خالص', 1], ['أوي', 2], ['يعني', 1], ['بقى', 1], ['لسه', 2], ['شوية', 1], ['جماعة', 1], ['بجد', 2],
  ],
  levantine: [
    ['شو', 1], ['هيك', 2], ['منيح', 2], ['كتير', 2], ['هلق', 2], ['هلّأ', 2], ['بدي', 2], ['عم', 1], ['لسات', 1],
    ['عنجد', 2], ['شوي', 1], ['كيفك', 1], ['مرحبا', 1], ['يا هلا', 1], ['زلمة', 2], ['شب', 1], ['هالحكي', 2],
  ],
  maghrebi: [
    ['واش', 2], ['بزاف', 2], ['ديال', 2], ['هاد', 2], ['كاين', 2], ['مزيان', 2], ['باش', 2], ['دابا', 2], ['كيفاش', 2], ['خويا', 2], ['زوينة', 2],
  ],
};

export function detectDialect(text: string): Dialect {
  const norm = normalizeArabic(text);
  if (!ARABIC_LETTER.test(norm)) return 'unknown';
  const tokens = new Set(tokenize(text).map(normalizeArabic));
  const hits: Array<[Exclude<Dialect, 'mixed' | 'unknown' | 'msa'>, number, number]> = [];
  for (const [dialect, markers] of Object.entries(DIALECT_MARKERS) as Array<[keyof typeof DIALECT_MARKERS, Array<[string, number]>]>) {
    let total = 0;
    let distinct = 0;
    let strong = 0;
    for (const [marker, weight] of markers) {
      const n = normalizeArabic(marker);
      // مطابقة كاملة للكلمة القصيرة، واحتواء للعبارات
      const found = n.includes(' ') ? norm.includes(n) : tokens.has(n);
      if (found) { total += weight; distinct += 1; if (weight >= 2) strong += 1; }
    }
    hits.push([dialect, total, distinct + strong * 0.5]);
  }
  hits.sort((a, b) => b[1] - a[1] || b[2] - a[2]);
  const top = hits[0];
  const second = hits[1];
  if (!top || top[1] === 0) return 'msa';
  // «مختلطة» فقط عند تقارب حقيقي بين لهجتين مختلفتين ووجود إشارات كافية
  if (second && top[1] > 0 && second[1] === top[1] && top[2] === second[2] && top[1] >= 3) return 'mixed';
  return top[0];
}

/** قراءة سهلة: تقدير زمن القراءة بالثواني. */
export function readingTimeSeconds(text: string): number {
  const words = tokenize(text);
  const syllables = words.reduce((acc, w) => acc + estimateSyllables(w), 0);
  const arWords = words.filter((w) => ARABIC_LETTER.test(w)).length;
  const wpm = arWords > words.length / 2 ? 150 : 200;
  void syllables;
  return (words.length / wpm) * 60;
}

/** طول النص بالحروف مع تجاهل المسافات الزائدة */
export function effectiveLength(text: string): number {
  return text.replace(/\s+/g, ' ').trim().length;
}

/** استخراج الكيانات البسيطة: أرقام، أسعار، نسب مئوية، تواريخ. */
export interface NumbersInfo {
  count: number;
  percents: number[];
  prices: string[];
  largeNumbers: number[];
}

export function extractNumbers(text: string): NumbersInfo {
  const percents = [...text.matchAll(/(\d+(?:[.,]\d+)?)\s*[%٪]/g)].map((m) => Number(m[1].replace(',', '.')));
  const prices = text.match(/[$€£]\s?\d+(?:[.,]\d+)?|\d+(?:[.,]\d+)?\s?(?:ريال|درهم|دينار|جنيه|دولار|يورو|SAR|AED|USD|EUR)/gi) ?? [];
  const nums: number[] = [...text.matchAll(/\d+(?:[.,]\d+)?/g)].map((m) => Number((m[0] ?? '0').replace(',', '.')));
  return {
    count: nums.length,
    percents,
    prices: [...new Set(prices.map((p) => p.trim()))].slice(0, 5),
    largeNumbers: nums.filter((n) => n >= 100),
  };
}

/** الكلمات المتكررة ذات الدلالة */
export function topKeywords(text: string, lang: LangCode, limit = 8): Array<{ word: string; count: number }> {
  const meta = LANGUAGES[lang] ?? LANGUAGES.ar;
  const counts = new Map<string, { word: string; count: number }>();
  for (const w of tokenize(text)) {
    const norm = normalizeArabic(w);
    if (norm.length < (meta.cjk ? 1 : 3)) continue;
    if (meta.stopwords.has(norm)) continue;
    if (/^\d+$/.test(norm)) continue;
    const entry = counts.get(norm);
    if (entry) entry.count++;
    else counts.set(norm, { word: w, count: 1 });
  }
  return [...counts.values()].sort((a, b) => b.count - a.count || b.word.length - a.word.length).slice(0, limit);
}

export function languageName(lang: LangCode): string {
  return LANGUAGES[lang]?.nameAr ?? 'غير معروفة';
}

export const SUPPORTED_SCRIPT_LANGS = SUPPORTED_LANGUAGES.map((l) => l.code);
