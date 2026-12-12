/**
 * محرك التوصيات — يبني خطة عمل قابلة للتنفيذ من نتائج التحليل والتوقع.
 * كل توصية تحمل: الأولوية، السبب، الإجراء، والأثر المتوقع.
 */

import { CTA_STRATEGIES, type Category, type LangCode } from './constants';
import type { PlatformId } from './platforms';
import { PLATFORM_MAP } from './platforms';
import type { PredictionResult } from './predictor';
import type { SentimentResult } from './sentiment';
import { getAlgorithm } from './algorithms';

export type RecommendationPriority = 'critical' | 'high' | 'medium' | 'low';

export interface Recommendation {
  id: string;
  title: string;
  detail: string;
  priority: RecommendationPriority;
  impact: string;
  category: 'hook' | 'visual' | 'text' | 'timing' | 'platform' | 'audience' | 'sentiment' | 'safety' | 'measurement';
  actionLabel?: string;
}

export interface PublishingPlan {
  bestPlatform: PlatformId | null;
  bestHour: number;
  alternateHours: number[];
  crossPost: PlatformId[];
  avoid: PlatformId[];
  hashtagPack: string[];
  captionVariants: string[];
}

export interface RecommendationBundle {
  recommendations: Recommendation[];
  plan: PublishingPlan;
  priorityScore: number;
}

const PRIORITY_WEIGHT: Record<RecommendationPriority, number> = { critical: 4, high: 3, medium: 2, low: 1 };

function rec(
  id: string,
  title: string,
  detail: string,
  priority: RecommendationPriority,
  impact: string,
  category: Recommendation['category'],
  actionLabel?: string,
): Recommendation {
  return { id, title, detail, priority, impact, category, actionLabel };
}

const EMPTY_SENTIMENT: SentimentResult | null = null;

export function buildRecommendations(
  prediction: PredictionResult,
  sentiment: SentimentResult | null = EMPTY_SENTIMENT,
  opts: { category: Category; lang: LangCode; caption: string; title: string; goal?: string } = { category: 'marketing', lang: 'ar', caption: '', title: '' },
): RecommendationBundle {
  const f = prediction.features;
  const recs: Recommendation[] = [];

  if (f.hookStrength < 0.62) {
    recs.push(rec('hook', 'قوّي الهوك في أول 3 ثوانٍ',
      'افتح بسؤال، رقم، أو مفاجأة بدل مقدمة تقليدية. الهوك هو العامل الأول في قرار التمرير.',
      'critical', '+18% إلى +35% في معدل الثبات', 'hook', 'اقترح هوكاً'));
  } else if (f.hookStrength < 0.8) {
    recs.push(rec('hook-plus', 'ارفع حدة الهوك',
      'أضف كلمة إثارة واحدة أو رقماً في أول سطر، فالهوك الحالي جيد لكن يمكن أن يكون أقوى.',
      'medium', '+6% إلى +12% في الوصول', 'hook'));
  }

  if (f.clarity < 0.65) {
    recs.push(rec('clarity', 'اختصار الجمل وتقسيم النص',
      'جمل طويلة أو حشو كلمات يشتت المشاهد. استهدف جملة من 8–14 كلمة، وفقرة قصيرة واحدة لكل فكرة.',
      'high', '+10% في إكمال القراءة/المشاهدة', 'text'));
  }

  if (f.ctaStrength < 0.45) {
    recs.push(rec('cta', 'أضف دعوة واحدة واضحة للتفاعل',
      'سؤال مباشر أو طلب حفظ/مشاركة، في آخر 2 ثوانٍ أو السطر الأخير. لا تجمع أكثر من دعوة واحدة.',
      'high', '+20% إلى +45% في التعليقات', 'text', 'اقترح CTA'));
  }

  if (f.hashtagCount === 0 && opts.caption.length > 60) {
    recs.push(rec('hashtags', 'استخدم 3–5 هاشتاقات دقيقة',
      'هاشتاقان محليان + هاشتاقان لنوع المحتوى + هاشتاق للمنصة. تجنب الهاشتاقات العامة جداً.',
      'medium', '+8% في الاكتشاف', 'text', 'ولّد هاشتاقات'));
  } else if (f.hashtagCount > 10) {
    recs.push(rec('hashtags-over', 'قلّل الهاشتاقات',
      'حشو الهاشتاقات قد يعاقبك التوزيع. أبقها بين 3 و5 فقط.',
      'high', 'خفض مخاطرة السبام', 'safety'));
  }

  if (f.visualScore < 0.62) {
    recs.push(rec('visual', 'حسّن جودة الوسائط',
      'ارفع الإضاءة والتباين، حسّن الحدة، واستخدم 9:16 للفيديو والصور. اللقطات الداكنة تقلل الثبات.',
      'high', '+12% إلى +22% في الوصول البصري', 'visual', 'فحص الوسائط'));
  }

  if (f.durationFit < 0.7 && prediction.mediaType === 'video') {
    // التوصية أصبحت مبنية على النطاق المثالي لكل منصة، لا على رقم عام واحد
    const best = [...prediction.platforms].filter((p) => p.feasible).sort((a, b) => b.score - a.score)[0];
    const ideal = best ? getAlgorithm(best.platformId).idealDurationSec : [21, 45] as [number, number];
    recs.push(rec('duration', 'اضبط مدة الفيديو',
      `النطاق الأمثل على ${best ? PLATFORM_MAP[best.platformId].nameAr : 'المنصات القصيرة'} هو ${ideal[0]}–${ideal[1]} ثانية. الأطول يحتاج قصة تحتفظ بالمشاهد.`,
      'high', '+12% إلى +18% في معدل الإكمال', 'visual'));
  }

  if (f.spamRisk > 0.45) {
    recs.push(rec('spam', 'خفف الترويج المباشر',
      'قلّل طلبات المتابعة والتكرار، وقدّم قيمة قبل البيع. المنصات تقلّل توزيع المحتوى المليء بشعارات البيع.',
      'critical', 'منع تراجع الوصول العضوي', 'safety'));
  }

  if (f.politicalRisk > 0.3) {
    recs.push(rec('policy', 'راجع حساسية المحتوى',
      'المحتوى السياسي قد يُقيَّد في بعض الدول والمنصات. راجع سياسات المنصة وجهّز صياغة بديلة.',
      'high', 'تجنب القيود المفاجئة', 'safety'));
  }

  if (sentiment) {
    if (sentiment.label === 'negative') {
      recs.push(rec('sentiment-neg', 'عدّل النبرة قبل النشر',
        'المشاعر السلبية قد تصنع جدلاً غير مفيد إذا لم يكن مناسباً. جرّب بداية متعاطفة وحلاً في النهاية.',
        'high', 'حماية سمعة الحساب', 'sentiment'));
    } else if (sentiment.label === 'neutral' && f.emotionalIntensity < 0.4) {
      recs.push(rec('sentiment-flat', 'أضف شحنة عاطفية',
        'أضف مثالاً شخصياً أو لحظة حقيقية. المحتوى المحايد تماماً يقلل التذكر والمشاركة.',
        'medium', '+10% إلى +18% في المشاركات', 'sentiment'));
    }
    if (sentiment.dominantEmotion === 'anticipation') {
      recs.push(rec('anticipation', 'استغل الترقب بذكر موعد واضح',
        'المشاعر السائدة ترقب — أضف "غداً الساعة 8" أو عدّاً تنازلياً لتحويل الترقب لتنبيهات.',
        'medium', '+25% في الفيديوهات المحفوظة', 'audience'));
    }
  }

  // توصية «البوابة»: أهم إشارة ترتيب في أفضل منصة لم تتجاوز عتبتها → أعلى أثر محتمل
  const feasibleAll = prediction.platforms.filter((p) => p.feasible);
  const bestAll = [...feasibleAll].sort((a, b) => b.score - a.score)[0];
  if (bestAll && !bestAll.gatePassed) {
    const algo = getAlgorithm(bestAll.platformId);
    const gateDef = algo.gate;
    const sigName = gateDef.labelAr;
    recs.push(rec('gate', `تجاوز ${sigName} — هذا سقفك الحالي`,
      `قيمة إشارتك ${Math.round(bestAll.gateValue * 100)}% مقابل عتبة ${Math.round(gateDef.threshold * 100)}%. ${gateDef.noteAr} أعلى إشارة عندك: ${bestAll.topSignals[0]?.labelAr ?? ''}.`,
      'critical', 'قد يضاعف التوزيع عند تجاوز العتبة', 'platform'));
  }

  const feasible = prediction.platforms.filter((p) => p.feasible);
  const best = [...feasible].sort((a, b) => b.score - a.score)[0];
  if (best) {
    const p = PLATFORM_MAP[best.platformId];
    recs.push(rec('best-platform', `انشر أولاً على ${p.nameAr}`,
      `أعلى توافق لهذا المحتوى (${best.score}/100). ${p.strengthsAr[0]}.`,
      'high', `فرق +${Math.max(1, Math.round(best.score - feasible.reduce((a, b) => a + b.score, 0) / feasible.length))} نقطة عن متوسط منصاتك`,
      'platform'));
    const low = feasible.filter((x) => x.score < 45);
    for (const l of low.slice(0, 2)) {
      const lp = PLATFORM_MAP[l.platformId];
      recs.push(rec(`avoid-${l.platformId}`, `أجّل النشر على ${lp.nameAr}`,
        `${lp.challengesAr[0]}. التوقع الحالي ${l.score}/100، وسجّلها كمنصة ثانوية لاحقاً.`,
        'low', 'توفير جهد على قنوات منخفضة العائد', 'platform'));
    }
    recs.push(rec('timing', `أفضل وقت للنشر: الساعة ${best.bestHours[0]}:00`,
      `ساعات الذروة لهذه المنصة: ${best.bestHours.map((h) => `${h}:00`).join('، ')}. التزم بجدول ثابت 3 مرات أسبوعياً على الأقل.`,
      'medium', '+10% في أول ساعتين من الوصول', 'timing'));
  }

  const catCta = CTA_STRATEGIES[opts.category] ?? CTA_STRATEGIES.marketing;
  recs.push(rec('signature', 'طبّق وصفة تصنيفك',
    catCta[0] + '. ' + (catCta[1] ?? ''),
    'medium', 'تماسك مع توقعات الجمهور', 'audience'));

  if (!f.keywords.length || f.wordCount < 6) {
    recs.push(rec('substance', 'أضف جوهراً واضحاً للنص',
      'النص قصير جداً ليفهم الخوارزم الجمهور المستهدف. أضف سياقاً وأسماء أشياء محددة (منتج، مكان، اسم).',
      'high', 'تحسين الاستهداف ووضوح الرسالة', 'text'));
  }

  recs.push(rec('measure', 'قِس النتائج بعد 24 ساعة',
    'سجّل الفعلي في تبويب "الحالة" ليقارن SadaScope توقعاته بالواقع ويتعلم من بياناتك محلياً.',
    'low', 'دقة أعلى في التوقعات القادمة', 'measurement'));

  const priorityScore = recs.reduce((acc, r) => acc + PRIORITY_WEIGHT[r.priority], 0) / Math.max(1, recs.length);

  return { recommendations: recs, plan: buildPlan(prediction, opts), priorityScore: Math.round(priorityScore * 25) };
}

export function buildPlan(prediction: PredictionResult, opts: { caption: string; title: string; lang: LangCode; category: Category }): PublishingPlan {
  const feasible = prediction.platforms.filter((p) => p.feasible).sort((a, b) => b.score - a.score);
  const best = feasible[0] ?? null;
  const bestPlatform = best?.platformId ?? null;
  const bestHours = best?.bestHours ?? [19];
  const crossPost = feasible.slice(1, 4).map((p) => p.platformId);
  const avoid = prediction.platforms.filter((p) => !p.feasible || p.score < 42).map((p) => p.platformId);
  const tags = buildHashtagPack({ category: opts.category, caption: opts.caption, title: opts.title, lang: opts.lang });
  const variants = buildCaptionVariants(opts.caption || opts.title, opts.lang, -1);
  return {
    bestPlatform,
    bestHour: bestHours[0] ?? 19,
    alternateHours: bestHours.slice(1, 4),
    crossPost,
    avoid,
    hashtagPack: tags,
    captionVariants: variants,
  };
}

const HASHTAG_POOL: Partial<Record<Category, { ar: string[]; en: string[] }>> = {
  comedy: { ar: ['#كوميدي', '#ضحك', '#فرفشة'], en: ['#comedy', '#funny', '#humor'] },
  marketing: { ar: ['#عروض', '#تخفيضات', '#تسويق'], en: ['#sale', '#marketing', '#promo'] },
  educational: { ar: ['#تعلم', '#معلومات', '#تعليم'], en: ['#learn', '#tips', '#howto'] },
  news: { ar: ['#أخبار', '#الآن', '#تحديث'], en: ['#news', '#breaking', '#update'] },
  lifestyle: { ar: ['#يوميات', '#لايف_ستايل', '#روتين'], en: ['#lifestyle', '#daily', '#routine'] },
  tech: { ar: ['#تقنية', '#ذكاء_اصطناعي', '#تطبيقات'], en: ['#tech', '#ai', '#gadgets'] },
  food: { ar: ['#وصفات', '#طبخ', '#أكل_بيتي'], en: ['#recipe', '#foodie', '#cooking'] },
  travel: { ar: ['#سفر', '#رحلات', '#سياحة'], en: ['#travel', '#wanderlust', '#explore'] },
  motivational: { ar: ['#تحفيز', '#نجاح', '#تطوير_ذاتي'], en: ['#motivation', '#success', '#mindset'] },
  music: { ar: ['#موسيقى', '#أغاني', '#جديد'], en: ['#music', '#newmusic', '#song'] },
  sports: { ar: ['#رياضة', '#مباراة', '#كرة'], en: ['#sports', '#match', '#football'] },
  gaming: { ar: ['#قيمنق', '#ألعاب', '#جيمنج'], en: ['#gaming', '#gamer', '#gameplay'] },
  fashion: { ar: ['#موضة', '#ستايل', '#تنسيق'], en: ['#fashion', '#style', '#ootd'] },
  beauty: { ar: ['#عناية_بالبشرة', '#مكياج', '#جمال'], en: ['#skincare', '#makeup', '#beauty'] },
  finance: { ar: ['#مالية', '#استثمار', '#توفير'], en: ['#finance', '#investing', '#money'] },
  parenting: { ar: ['#أمومة', '#تربية', '#أطفال'], en: ['#parenting', '#momlife', '#kids'] },
  art: { ar: ['#فن', '#رسم', '#تصميم'], en: ['#art', '#drawing', '#design'] },
  religion: { ar: ['#تذكير', '#إيمان', '#خير'], en: ['#faith', '#reflection', '#spiritual'] },
  cars: { ar: ['#سيارات', '#محركات', '#تجربة_قيادة'], en: ['#cars', '#automotive', '#drive'] },
  pets: { ar: ['#حيوانات_أليفة', '#قطط', '#كلاب'], en: ['#pets', '#cats', '#dogs'] },
  storytelling: { ar: ['#قصة', '#تجربتي', '#حكاية'], en: ['#storytime', '#mystory', '#journey'] },
  challenge: { ar: ['#تحدي', '#جربت', '#24ساعة'], en: ['#challenge', '#itried', '#24hours'] },
  fitness: { ar: ['#رياضة', '#لياقة', '#تمرين'], en: ['#fitness', '#workout', '#gym'] },
  science: { ar: ['#علوم', '#معلومات', '#فضاء'], en: ['#science', '#facts', '#space'] },
};

export function buildHashtagPack(opts: { category: Category; caption: string; title: string; lang: LangCode }): string[] {
  const text = `${opts.title} ${opts.caption}`;
  const base = HASHTAG_POOL[opts.category] ?? HASHTAG_POOL.marketing!;
  const pool = opts.lang === 'ar' ? base.ar : base.en;
  const extras = opts.lang === 'ar'
    ? ['#اكسبلور', '#ترند', '#محتوانا_العربي', '#ريلز', '#تيك_توك']
    : ['#explore', '#trending', '#creator', '#reels', '#fyp'];
  const existing = (text.match(/#[\p{L}\p{N}_]+/gu) ?? []);
  const merged = [...new Set([...existing, ...pool, ...extras])];
  return merged.slice(0, 7);
}

/** صياغات بديلة للوصف */
export function buildCaptionVariants(caption: string, lang: LangCode, count = 3): string[] {
  if (!caption.trim()) return [];
  const lines = caption.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  const first = lines[0] ?? caption;
  const rest = lines.slice(1).join('\n');
  const hooksAr = [
    `هل جربت هذا من قبل؟ ${first}`,
    `${first} — والأهم في النهاية 👇`,
    `وقفة سريعة: ${first}`,
  ];
  const hooksEn = [
    `Have you tried this? ${first}`,
    `${first} — the best part is at the end 👇`,
    `Quick one: ${first}`,
  ];
  const suffixesAr = ['\n\nما رأيك؟ اكتب في التعليقات 👇', '\n\nاحفظ المنشور لتعود إليه لاحقاً 📌', '\n\nشارك من يحتاج هذا 🤝'];
  const suffixesEn = ['\n\nWhat do you think? Comment below 👇', '\n\nSave this for later 📌', '\n\nShare it with someone who needs it 🤝'];
  const hooks = lang === 'ar' ? hooksAr : hooksEn;
  const suffixes = lang === 'ar' ? suffixesAr : suffixesEn;
  const out: string[] = [];
  const n = count < 0 ? hooks.length : Math.min(count, hooks.length);
  for (let i = 0; i < n; i++) {
    if (i % 2 === 0) out.push(`${hooks[i]}\n${rest}${suffixes[i % suffixes.length]}`.trim());
    else out.push(`${first}${rest ? '\n' + rest : ''}${suffixes[i % suffixes.length]}`.trim());
  }
  return [...new Set(out.map((s) => s.slice(0, 2200)))];
}
