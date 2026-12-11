/**
 * مصنّفات محلية: تصنيف المحتوى، كشف اللغة/اللهجة، وصناعة Hook وCTA وهاشتاقات
 * بدون أي نموذج خارجي.
 */

import { CATEGORY_ORDER, LANGUAGES, type Category, type LangCode } from './constants';
import { detectDialect, normalizeArabic, normalizeText, tokenize, type Dialect } from './text';
import { clamp } from './util';

export interface CategoryResult {
  category: Category;
  confidence: number;
  scores: Array<{ category: Category; score: number }>;
}

const VISUAL_CATEGORY_HINTS: Partial<Record<Category, string>> = {
  comedy: 'ألوان دافئة ومشرقة + تعبيرات وجوه مبالغ فيها',
  food: 'ألوان دافئة (أحمر/برتقالي) وتفاصيل قريبة ',
  beauty: 'خلفية نظيفة وألوان وردية/باستيل',
  tech: 'ألوان باردة، تباين عالٍ، خلفيات داكنة',
  travel: 'سماوات واسعة، مشاهد طبيعية، إضاءة طبيعية',
  fitness: 'تباين قوي وإضاءة درامية',
  fashion: 'خلفيات محايدة وتكوينات عمودية',
  art: 'تشبع لوني مرتفع وحدود واضحة',
  cars: 'بريق معدني وانعكاسات',
  pets: 'لقطات قريبة وخلفيات بسيطة',
  news: 'نصوص على الشاشة وألوان حمراء',
  finance: 'ألوان رسمية وأزرق داكن',
  gaming: 'نيون وإضاءة RGB',
  music: 'إضاءة مسرحية وألوان بنفسجية/زرقاء',
  sports: 'مروج خضراء وحركة',
  religion: 'عمارة وألوان هادئة',
  parenting: 'ألوان ناعمة ووجوه مبتسمة',
  motivational: 'سماء مفتوحة/شروق',
  lifestyle: 'ألوان ترابية وهادئة',
  storytelling: 'خلفيات بسيطة وتركيز على الوجه',
  challenge: 'لقطات فعلية وحواف حادة',
  science: 'أزرق فضائي وتفاصيل دقيقة',
  marketing: 'خلفيات مسطحة وعناصر ترويجية',
};

export function classifyContent(title: string, caption: string, opts?: { lang?: LangCode; visual?: { warmth: number; brightness: number; saturation: number } }): CategoryResult {
  const text = `${title} ${caption}`;
  const lang = opts?.lang;
  const norm = normalizeText(text);
  const tokens = new Set(tokenize(text).map(normalizeArabic));
  const scores = new Map<Category, number>();

  const langs: LangCode[] = lang ? [lang, 'ar', 'en'] : ['ar', 'en'];
  for (const category of CATEGORY_ORDER) {
    let score = 0;
    for (const l of langs) {
      const meta = LANGUAGES[l];
      const markers = meta?.markers?.[category];
      if (!markers) continue;
      for (const marker of markers) {
        const m = normalizeArabic(marker);
        if (!m) continue;
        if (m.includes(' ')) {
          if (norm.includes(m)) score += 2.2;
        } else if (tokens.has(m) || norm.includes(m)) {
          score += m.length <= 4 ? 1.1 : 1.6;
        }
      }
    }
    if (score > 0) scores.set(category, score);
  }

  // إشارات بصرية خفيفة
  if (opts?.visual) {
    const v = opts.visual;
    const add = (c: Category, s: number) => scores.set(c, (scores.get(c) ?? 0) + s);
    if (v.warmth > 0.2) { add('food', 0.5); add('lifestyle', 0.3); }
    if (v.warmth < -0.2) { add('tech', 0.5); add('science', 0.3); }
    if (v.brightness > 0.55 && v.saturation > 0.4) { add('comedy', 0.3); add('fashion', 0.25); }
    if (v.brightness < 0.35) { add('gaming', 0.35); add('tech', 0.25); }
  }

  // ترتيب ثلاثي وترجيح
  const ranked = [...scores.entries()].sort((a, b) => b[1] - a[1]);
  const total = ranked.reduce((acc, [, s]) => acc + s, 0);
  if (!ranked.length) {
    return {
      category: opts?.visual && opts.visual.warmth > 0.2 ? 'food' : 'lifestyle',
      confidence: 0.32,
      scores: [],
    };
  }
  const top = ranked[0][0];
  const second = ranked[1];
  const dominance = second ? ranked[0][1] / Math.max(1, ranked[1][1]) : 3;
  const confidence = clamp(0.38 + (ranked[0][1] / Math.max(4, total)) * 0.5 + Math.min(0.12, dominance * 0.04), 0.3, 0.95);
  return {
    category: top,
    confidence,
    scores: ranked.slice(0, 4).map(([category, score]) => ({ category, score: Math.round((score / Math.max(1, ranked[0][1])) * 100) })),
  };
}

export function visualHint(category: Category): string | undefined {
  return VISUAL_CATEGORY_HINTS[category];
}

export interface LanguageInsight {
  lang: LangCode;
  dialect: Dialect;
  dialectLabel: string;
  tone: 'فصحى رسمية' | 'عامية خفيفة' | 'عامية كثيفة';
}

export function analyzeLanguageStyle(text: string, lang: LangCode): LanguageInsight {
  const dialect = detectDialect(text);
  const labels: Record<Dialect, string> = {
    gulf: 'خليجية', egyptian: 'مصرية', levantine: 'شامية', maghrebi: 'مغاربية', msa: 'فصحى', mixed: 'مختلطة', unknown: 'غير محددة',
  };
  const informal = ['وش', 'شلون', 'كده', 'هيك', 'بزاف', 'كتير', 'زين', 'مرة', 'أوي', 'جداً', 'خلص'].filter((w) => normalizeArabic(text).includes(w)).length;
  const tone = informal >= 3 ? 'عامية كثيفة' : informal >= 1 ? 'عامية خفيفة' : 'فصحى رسمية';
  return { lang, dialect, dialectLabel: labels[dialect], tone };
}

/** كهّرب/عدّل هوكاً محلياً */
export function suggestHooks(title: string, caption: string, lang: LangCode, category: Category): string[] {
  const base = (caption || title).trim().split('\n')[0].slice(0, 110);
  if (lang === 'ar') {
    const isQuestion = /[؟?]/.test(base);
    const variants = [
      `لو عندك 3 ثوانٍ فقط، هذا اللي لازم تعرفه: ${stripTrailing(base)}`,
      isQuestion ? base : `سؤال: ${stripTrailing(base)} — وش رايك؟`,
      `أغلب الناس تغلط في هذا: ${stripTrailing(base)}`,
      `${category === 'marketing' ? 'الآن فقط' : 'جديد'}: ${stripTrailing(base)} 👇`,
      `وقفتني هذه المعلومة: ${stripTrailing(base)}`,
    ];
    return [...new Set(variants.map((v) => v.slice(0, 140)))];
  }
  const variants = [
    `If you only have 3 seconds, read this: ${base}`,
    isQuestion(base) ? base : `Question: ${base} — what do you think?`,
    `Most people get this wrong: ${base}`,
    `New: ${base} 👇`,
    `This stopped me: ${base}`,
  ];
  return [...new Set(variants.map((v) => v.slice(0, 140)))];
}

function stripTrailing(s: string): string {
  return s.replace(/[.!。]+$/g, '').trim();
}
function isQuestion(s: string): boolean {
  return /[؟?]/.test(s);
}

export function suggestCTAs(lang: LangCode, category: Category): string[] {
  if (lang === 'ar') {
    const byCategory: Partial<Record<Category, string[]>> = {
      marketing: ['اطلب الآن قبل نفاد الكمية 👇', 'احفظ العرض وشاركه مع من يحتاجه', 'اكتب "أبيها" لتصلك التفاصيل'],
      educational: ['احفظ المنشور للرجوع إليه 📌', 'شاركني سؤالك في التعليقات', 'أي جزء تبي شرحاً أعمق له؟'],
      comedy: ['وش الموقف اللي صار لك؟ 😂', 'تابعني للمزيد من المواقف', 'شاركها مع الشخص اللي تفكر فيه'],
      food: ['احفظ الوصفة وجربها الليلة', 'أي مكوّن تحب نضيفه؟', 'صوّر تطبيقك وشاركني @'],
      lifestyle: ['جربها اليوم وقلي كيف صارت', 'احفظها لروتينك', 'وش أول خطوة عندك؟'],
      travel: ['احفظ الخريطة لرحلتك القادمة', 'وش وجهتك المفضلة؟', 'شاركها مع رفيق السفر'],
      fitness: ['جرب التمرين وقلي الإحساس', 'احفظ البرنامج للأسبوع', 'وش أصعب تمرين عندك؟'],
    };
    return byCategory[category] ?? ['ما رأيك؟ اكتب في التعليقات 👇', 'احفظ المنشور وأعد مشاركته', 'تابعني للمزيد من هذا النوع'];
  }
  const byCategory: Partial<Record<Category, string[]>> = {
    marketing: ['Order now before it sells out 👇', 'Save the deal and share it', 'Comment "info" for details'],
    educational: ['Save this for later 📌', 'Ask your question below', 'Which part should I explain next?'],
    comedy: ['What happened to you? 😂', 'Follow for more', 'Share it with that one person'],
    food: ['Save the recipe and try it tonight', 'What would you add?', 'Tag your foodie friend'],
  };
  return byCategory[category] ?? ['What do you think? Comment below 👇', 'Save and share', 'Follow for more content like this'];
}

export function suggestHashtags(title: string, caption: string, lang: LangCode, category: Category): string[] {
  const text = `${title} ${caption}`;
  const norm = normalizeText(text);
  const keywords = [...new Set(tokenize(norm).filter((w) => w.length > 3))].slice(0, 3);
  const base: Record<string, string[]> = {
    ar: ['#اكسبلور', '#ترند', '#محتوى_عربي', '#سعودية', '#خليجي', '#ريلز'],
    en: ['#explore', '#trending', '#content', '#creator', '#reels'],
  };
  const catTags: Partial<Record<Category, string[]>> = {
    comedy: ['#كوميدي', '#ضحك'],
    marketing: ['#عروض', '#تخفيضات'],
    educational: ['#تعلم', '#معلومات'],
    food: ['#وصفات', '#طبخ'],
    travel: ['#سفر', '#رحلات'],
    tech: ['#تقنية', '#تقنيات'],
    fitness: ['#لياقة', '#تمارين'],
    science: ['#علوم', '#فضاء'],
  };
  const k = keywords.map((w) => `#${w.replace(/\s+/g, '_')}`);
  const pool = lang === 'ar' ? [...(base.ar ?? []), ...(catTags[category] ?? [])] : [...(base.en ?? []), ...(catTags[category] ?? [])];
  return [...new Set([...pool.slice(0, 3), ...k, ...pool.slice(3)])].slice(0, 6);
}
