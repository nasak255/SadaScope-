/**
 * SadaScope — تعلّم محلي من محتواك أنت.
 *
 * الفكرة: التوقّع الاحترافي لا يُبنى من «قواعد» فقط، بل من الفرق بين
 * توقّع النموذج والنتيجة الحقيقية. لذلك نأخذ نتائج منشوراتك السابقة
 * (التي ترفعها أو تُدخل أرقامها) ونحسب:
 *
 *  1) معامل الوصول لكل منصة   — الفعلي ÷ المتوقّع، مع تقليص نحو 1 (Shrinkage)
 *     حتى لا يقلب منشور واحد التوقعات كلها.
 *  2) كلاسيكيات التفاعل        — كيفوزن اللايك/التعليق/المشاركة/الحفظ
 *     يتوزّع عند جمهورك تحديداً، مقارنةً بالافتراض العام للنموذج.
 *  3) حساسية الهوك للاحتفاظ   — هل زيادة قوة الهوك عندك ترفع الوصول فعلاً؟
 *  4) انحياز بصري/نصي          — هل صورك/فيديوهاتك تنال أعلى من التوقع؟
 *
 * كل المعاملات محصورة بحدود (roBounds) لأن الانحدار على 3–30 نقطة بيانات
 * يمكن أن ينفجر بسهولة؛ هذه الحدود هي ما يجعل «التعلّم» آمناً بدل أن يكون ضجيجاً.
 *
 * لا شبكة، لا خادم، لا تتبّع: دالة نقية + localStorage عند التخزين.
 */

import type { MediaType, PlatformId } from './platforms';
import type { Category, LangCode } from './constants';
import { PLATFORM_MAP } from './platforms';

export interface TrainingSample {
  id: string;
  createdAt: string;
  platformId: PlatformId;
  /** الميزات وقت التوقع — منقولة من تحليل المحتوى */
  features: {
    hookStrength: number;
    clarity: number;
    emotionalIntensity: number;
    ctaStrength: number;
    visualScore: number;
    durationFit: number;
    novelty: number;
    hashtagScore: number;
    spamRisk: number;
    durationSec?: number;
    captionChars: number;
    wordCount: number;
    hashtagCount: number;
    mediaKind: MediaType | 'none';
  };
  predicted: { reach: number; engagementRate: number };
  actual: {
    reach: number;
    likes: number;
    comments: number;
    shares: number;
    saves: number;
    /** اختياري: نسبة إكمال المشاهدة 0..1 التي عرضتها المنصة */
    retention?: number;
  };
  category: Category;
  goal: string;
  note?: string;
  /** من أين جاءت العينة */
  source: 'manual' | 'import' | 'history';
}

export interface LearnedModel {
  /** عدد العينات الداخلة فعلياً في التدريب */
  n: number;
  /** معامل الوصول العام (بعد التقليص) */
  reachFactor: number;
  /** معامل لكل منصة إن توفّرت عينات كافية */
  platformFactor: Partial<Record<PlatformId, { factor: number; n: number }>>;
  /** متوسط نسبة التفاعل الفعلية ÷ المتوقعة */
  engagementFactor: number;
  /** توزيع التفاعل المتحلّم عند جمهورك (مجموعها 1) */
  interacts: { likes: number; comments: number; shares: number; saves: number };
  /** معاملا انحدار: أثر الهوك على الوصول، وأثر الجودة البصرية */
  hookSlope: number;
  visualSlope: number;
  /** متوسط إكمال المشاهدة إن أدخله المستخدم */
  meanRetention: number | null;
  /** خطأ النموذج اللوغاريتمي (كلما قلّ زادت الثقة) */
  logRmse: number | null;
  /** 0..1 — كم أصبح النموذج شخصياً */
  maturity: number;
  /** أحدث عينة */
  lastTrainedAt: string | null;
  /** عتبة «معلوم» لكل منصة */
  minSamples: number;
}

export const EMPTY_MODEL: LearnedModel = {
  n: 0,
  reachFactor: 1,
  platformFactor: {},
  engagementFactor: 1,
  interacts: { likes: 0.78, comments: 0.085, shares: 0.075, saves: 0.06 },
  hookSlope: 0,
  visualSlope: 0,
  meanRetention: null,
  logRmse: null,
  maturity: 0,
  lastTrainedAt: null,
  minSamples: 3,
};

/** حدود الأمان لكل معامل — تُطبَّق على كل تعلّم */
export const LEARNING_BOUNDS = {
  reachFactor: [0.45, 2.2] as [number, number],
  platformFactor: [0.55, 1.9] as [number, number],
  engagementFactor: [0.55, 1.8] as [number, number],
  slope: [-0.35, 0.35] as [number, number],
} as const;

const clampN = (v: number, [lo, hi]: readonly [number, number]) => (v < lo ? lo : v > hi ? hi : v);

/** تقليص بايزي: كلما قلّت العينات رجع المعامل نحو 1 */
function shrink(observed: number, n: number, priorStrength = 2.2): number {
  if (!Number.isFinite(observed) || n <= 0) return 1;
  return (observed * n + 1 * priorStrength) / (n + priorStrength);
}

function median(values: number[]): number {
  if (!values.length) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** إزالة القيم الشاذة بقاعدة MAD — منشور واحد انفجاري لا يجب أن يعلّم النموذج كل شي */
function robustRatios(values: number[]): number[] {
  if (values.length < 4) return values;
  const med = median(values);
  const deviations = values.map((v) => Math.abs(v - med));
  const mad = median(deviations) || 0.0001;
  const limit = 3.5 * 1.4826 * mad;
  const kept = values.filter((v) => Math.abs(v - med) <= Math.max(limit, med * 0.9));
  return kept.length >= Math.max(2, Math.floor(values.length * 0.6)) ? kept : values;
}

export function validSample(s: Partial<TrainingSample> | null | undefined): s is TrainingSample {
  if (!s || typeof s !== 'object') return false;
  if (!s.platformId || !PLATFORM_MAP[s.platformId]) return false;
  if (!s.actual || typeof s.actual.reach !== 'number') return false;
  if (!Number.isFinite(s.actual.reach) || s.actual.reach <= 0) return false;
  if (!s.predicted || typeof s.predicted.reach !== 'number' || s.predicted.reach <= 0) return false;
  if (!s.features) return false;
  return true;
}

/** الانحدار المرتّب: نُقدّر معاملات خطية بسيطة بعد إزالة الشواذ */
function slope(xs: number[], ys: number[]): number {
  const n = Math.min(xs.length, ys.length);
  if (n < 4) return 0;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    den += (xs[i] - mx) ** 2;
  }
  if (den < 1e-9) return 0;
  const m = num / den;
  return Number.isFinite(m) ? m : 0;
}

export interface TrainOptions {
  /** أقل عدد عينات لكل منصة لتفعيل معاملها */
  minSamples?: number;
  /** وزن سابق: كم عينة وهمية بقيمة 1 نضيفها */
  priorStrength?: number;
}

/**
 * التدريب: دالة نقية (input → output) بلا آثار جانبية.
 * تُستدعى عند كل توقّع، لذلك يجب أن تبقى سريعة (O(n)) ومحصورة.
 */
export function trainLocalModel(samples: TrainingSample[], opts: TrainOptions = {}): LearnedModel {
  const minSamples = opts.minSamples ?? 2;
  const priorStrength = opts.priorStrength ?? 2.5;
  const clean = samples.filter(validSample);
  if (!clean.length) return { ...EMPTY_MODEL, minSamples: minSamples + 1 };

  const reachRatios = robustRatios(
    clean
      .map((s) => s.actual.reach / Math.max(1, s.predicted.reach))
      .filter((r) => Number.isFinite(r) && r > 0),
  );
  const reachFactor = clampN(
    shrink(reachRatios.length ? median(reachRatios) : 1, reachRatios.length, priorStrength),
    LEARNING_BOUNDS.reachFactor,
  );

  // تفاعل: الفعلي مقابل المتوقع، محصور
  const engRatios = clean
    .map((s) => {
      const act = s.actual.likes + s.actual.comments + s.actual.shares + s.actual.saves;
      const predRate = Math.max(0.0005, s.predicted.engagementRate);
      if (!Number.isFinite(act) || act < 0) return NaN;
      return act / Math.max(1, s.predicted.reach * predRate);
    })
    .filter((r) => Number.isFinite(r) && r > 0);
  const engagementFactor = clampN(clampN(shrink(median(engRatios), engRatios.length, priorStrength), LEARNING_BOUNDS.engagementFactor), LEARNING_BOUNDS.engagementFactor);

  // توزيع التفاعل عند جمهورك: مجاميع لا متوسطات، مع حد أدنى لئلا ينهار صنف
  const totals = clean.reduce(
    (acc, s) => {
      acc.likes += Math.max(0, s.actual.likes);
      acc.comments += Math.max(0, s.actual.comments);
      acc.shares += Math.max(0, s.actual.shares);
      acc.saves += Math.max(0, s.actual.saves);
      return acc;
    },
    { likes: 0, comments: 0, shares: 0, saves: 0 },
  );
  const totalInteractions = totals.likes + totals.comments + totals.shares + totals.saves;
  // نبدأ من التوزيع العام بوزن كأنه 6 عينات، ثم نضيف بيانات المستخدم
  const PRIOR_SPLIT = { likes: 0.78, comments: 0.085, shares: 0.075, saves: 0.06 };
  const PRIOR_WEIGHT = 6;
  const split = totalInteractions > 0
    ? {
      likes: (totals.likes + PRIOR_SPLIT.likes * PRIOR_WEIGHT) / (totalInteractions + PRIOR_WEIGHT),
      comments: (totals.comments + PRIOR_SPLIT.comments * PRIOR_WEIGHT) / (totalInteractions + PRIOR_WEIGHT),
      shares: (totals.shares + PRIOR_SPLIT.shares * PRIOR_WEIGHT) / (totalInteractions + PRIOR_WEIGHT),
      saves: (totals.saves + PRIOR_SPLIT.saves * PRIOR_WEIGHT) / (totalInteractions + PRIOR_WEIGHT),
    }
    : PRIOR_SPLIT;
  const splitSum = split.likes + split.comments + split.shares + split.saves;
  const interacts = {
    likes: split.likes / splitSum,
    comments: split.comments / splitSum,
    shares: split.shares / splitSum,
    saves: split.saves / splitSum,
  };

  // منصات: لكل منصة عيناتها الخاصة، وإلا يبقى المعامل 1 (أي نستخدم معاملها العام)
  const platformFactor: LearnedModel['platformFactor'] = {};
  for (const p of Object.keys(PLATFORM_MAP) as PlatformId[]) {
    const sub = clean.filter((s) => s.platformId === p);
    if (sub.length < minSamples) continue;
    const ratios = robustRatios(
      sub.map((s) => s.actual.reach / Math.max(1, s.predicted.reach)).filter((r) => Number.isFinite(r) && r > 0),
    );
    if (!ratios.length) continue;
    platformFactor[p] = {
      // تقليص أقوى للمنصات (عينة أو اثنتان لا تكفيان لبناء ثقة كاملة)
      factor: clampN(shrink(median(ratios), ratios.length, priorStrength * 1.15), LEARNING_BOUNDS.platformFactor),
      n: ratios.length,
    };
  }

  // الهوك: أثر قوة الهوك على لوغاريتم الوصول
  const hookSlope = clampN(
    slope(
      clean.map((s) => s.features.hookStrength),
      clean.map((s) => Math.log(Math.max(1, s.actual.reach))),
    ),
    LEARNING_BOUNDS.slope,
  );
  const visualSlope = clampN(
    slope(
      clean.map((s) => s.features.visualScore),
      clean.map((s) => Math.log(Math.max(1, s.actual.reach))),
    ),
    LEARNING_BOUNDS.slope,
  );

  const retentions = clean
    .map((s) => s.actual.retention)
    .filter((r): r is number => typeof r === 'number' && Number.isFinite(r) && r > 0 && r <= 1);
  const meanRetention = retentions.length ? retentions.reduce((a, b) => a + b, 0) / retentions.length : null;

  // الخطأ المتبقّي: RMSE على log(الفعلي/المتوقع) — يعطينا شكاً صادقاً في العرض
  const logErrs = clean.map((s) => Math.log(Math.max(1, s.actual.reach) / Math.max(1, s.predicted.reach)));
  const logRmse = logErrs.length >= 2
    ? Math.sqrt(logErrs.reduce((a, b) => a + b * b, 0) / logErrs.length)
    : null;

  // النضج: يشبع عند ~20 عينة
  const maturity = Math.min(1, Math.log1p(clean.length) / Math.log1p(20));
  const lastTrainedAt = clean
    .map((s) => s.createdAt)
    .filter((d) => typeof d === 'string')
    .sort()
    .at(-1) ?? null;

  return {
    n: clean.length,
    reachFactor,
    platformFactor,
    engagementFactor,
    interacts,
    hookSlope,
    visualSlope,
    meanRetention,
    logRmse,
    maturity,
    lastTrainedAt,
    minSamples: minSamples + 1,
  };
}

/** نموذج «متوسط» يساوي 1 — للعرض في الواجهة قبل وجود بيانات */
export function neutralModel(): LearnedModel {
  return { ...EMPTY_MODEL };
}

export interface LocalSignal {
  key: 'reach' | 'engagement' | 'split' | 'hook' | 'visual' | 'retention' | 'platform';
  labelAr: string;
  detailAr: string;
  /** معامل قابل للتطبيق (1 = محايد) */
  factor: number;
  n: number;
  tone: 'pos' | 'neg' | 'neutral';
}

/** ملخص بشري لما تعلّمه النموذج — يُعرض في لوحة التدريب */
export function describeLearned(model: LearnedModel, platformId?: PlatformId): LocalSignal[] {
  if (model.n === 0) return [];
  const out: LocalSignal[] = [];
  const tone = (f: number, eps = 0.03): LocalSignal['tone'] => (f > 1 + eps ? 'pos' : f < 1 - eps ? 'neg' : 'neutral');

  out.push({
    key: 'reach',
    labelAr: 'معامل وصولك العام',
    detailAr: model.reachFactor >= 1
      ? `توقعاتك تميل للتحفّظ: جمهورك يمنحك وصولاً أعلى بـ ${Math.round((model.reachFactor - 1) * 100)}% مما يتوقعه النموذج.`
      : `توقعاتك تميل للتفاؤل: الوصول الحقيقي أقل بـ ${Math.round((1 - model.reachFactor) * 100)}% من المتوقع.`,
    factor: model.reachFactor,
    n: model.n,
    tone: tone(model.reachFactor),
  });

  out.push({
    key: 'engagement',
    labelAr: 'معامل التفاعل',
    detailAr: `معدل تفاعل جمهورك ${model.engagementFactor >= 1 ? 'أعلى' : 'أقل'} من متوسط المنصة بـ ${Math.abs(Math.round((model.engagementFactor - 1) * 100))}%.`,
    factor: model.engagementFactor,
    n: model.n,
    tone: tone(model.engagementFactor),
  });

  const shareRatio = (model.interacts.shares + model.interacts.saves + model.interacts.comments) / model.interacts.likes;
  out.push({
    key: 'split',
    labelAr: 'بصمة تفاعل جمهورك',
    detailAr: shareRatio >= 0.36
      ? 'جمهورك «مشارِك»: النسب المهمة (تعليق/حفظ/مشاركة) تزن عندك أعلى من المعتاد — وهذه أقوى إشارات الترتيب.'
      : 'جمهورك «متفرّج»: اللايكات تهيمن. محتوى يطلب مشاركة أو حفظاً قد يغيّر هذا.',
    factor: 1 + (shareRatio - 0.36),
    n: model.n,
    tone: tone(1 + (shareRatio - 0.36), 0.05),
  });

  if (model.n >= 4) {
    out.push({
      key: 'hook',
      labelAr: 'أثر الهوك',
      detailAr: model.hookSlope > 0.05
        ? 'البيانات تؤكد: كل تحسن في الهوك يرفع وصولك فعلياً — الاستثمار في أول 3 ثوانٍ يدفع.'
        : model.hookSlope < -0.05
          ? 'عندك هوك قوي مع أداء أقل من المتوقع — راجع مطابقة الهوك للجمهور لا قوته.'
          : 'لا علاقة واضحة بين قوة الهوك ووصولك حتى الآن — عوامل أخرى تحكم.',
      factor: 1 + model.hookSlope,
      n: model.n,
      tone: tone(1 + model.hookSlope),
    });
    out.push({
      key: 'visual',
      labelAr: 'أثر الجودة البصرية',
      detailAr: model.visualSlope > 0.05
        ? 'صورتك/فيديوك مؤثرة: الجودة البصرية الأعلى تقود وصولاً أعلى عندك.'
        : model.visualSlope < -0.05
          ? 'جبته أعلى جودة مع نتائج أقل — قد تكون المشكلة في المحتوى نفسه أو التوقيت.'
          : 'الجودة البصرية ليست الفارق الأساسي في نتائجك.',
      factor: 1 + model.visualSlope,
      n: model.n,
      tone: tone(1 + model.visualSlope),
    });
  }

  if (model.meanRetention !== null) {
    out.push({
      key: 'retention',
      labelAr: 'إكمال المشاهدة عندك',
      detailAr: `متوسط ما يعرضه جمهورك ${Math.round(model.meanRetention * 100)}% من الفيديو — تعلمنا منه بدل الاستنتاج من الجودة فقط.`,
      factor: 1 + model.meanRetention * 0.2,
      n: model.n,
      tone: model.meanRetention >= 0.6 ? 'pos' : model.meanRetention < 0.4 ? 'neg' : 'neutral',
    });
  }

  if (platformId && model.platformFactor[platformId]) {
    const pf = model.platformFactor[platformId]!;
    out.push({
      key: 'platform',
      labelAr: 'معامل هذه المنصة',
      detailAr: `${pf.n} عينة خاصة بهذه المنصة: ${pf.factor >= 1 ? '+' : ''}${Math.round((pf.factor - 1) * 100)}% عن التوقع العام.`,
      factor: pf.factor,
      n: pf.n,
      tone: tone(pf.factor),
    });
  }

  return out;
}

/** هل النموذج جاهز لتأثير حقيقي؟ */
export function modelStatus(model: LearnedModel): { ready: boolean; labelAr: string; hintAr: string } {
  if (model.n === 0) return { ready: false, labelAr: 'لم يبدأ التدريب', hintAr: 'أضف أول نتيجة لمنشور منشور فعلاً.' };
  if (model.n < 3) return { ready: false, labelAr: 'جمع بيانات', hintAr: `أضف ${3 - model.n} نتيجة أخرى ليبدأ النموذج بالتحرك.` };
  if (model.n < 8) return { ready: true, labelAr: 'تعلّم أولي', hintAr: 'المعاملات تتحرك لكنها لا تزال عبرة نحو الافتراضات العامة.' };
  if (model.n < 20) return { ready: true, labelAr: 'نموذج شخصي', hintAr: 'التوقعات أصبحت تعكس جمهورك فعلياً.' };
  return { ready: true, labelAr: 'نموذج ناضج', hintAr: 'أكثر من 20 نتيجة: دقة عالية وهوامش أضيق.' };
}

/** أثر التعلّم على الثقة — كلما زادت العينات ضاق هامش الخطأ */
export function learnedConfidenceLift(model: LearnedModel): number {
  if (model.n === 0) return 0;
  const sampleLift = Math.min(0.42, Math.log1p(model.n) * 0.135);
  const errorPenalty = model.logRmse === null ? 0 : Math.min(0.16, Math.max(-0.12, (0.55 - model.logRmse) * 0.5));
  return sampleLift + errorPenalty;
}

export interface EvaluateResult {
  n: number;
  mape: number | null;
  mae: number | null;
  r2: number | null;
  baselineMape: number | null;
  /** نسبة التحسن مقابل توقع «متوسط التاريخ» */
  improvement: number | null;
  byPlatform: Array<{ platformId: PlatformId; n: number; mape: number }>;
}

/**
 * تقييم التعلّم على بياناتك: نقارن طريقين لكل عينة بإعادة تدريب على ما قبلها
 * (Walk-forward) — طريقة شريفة لقياس الدقة وليست تدريباً وتقييماً على نفس البيانات.
 */
export function evaluateLearning(samples: TrainingSample[], appliedModel: LearnedModel): EvaluateResult {
  const clean = samples.filter(validSample);
  if (!clean.length) return { n: 0, mape: null, mae: null, r2: null, baselineMape: null, improvement: null, byPlatform: [] };
  const sorted = [...clean].sort((a, b) => (a.createdAt ?? '').localeCompare(b.createdAt ?? ''));

  const preds: number[] = [];
  const actuals: number[] = [];
  const basePreds: number[] = [];
  const perPlatform = new Map<PlatformId, number[]>();

  for (let i = 0; i < sorted.length; i++) {
    const s = sorted[i];
    const history = sorted.slice(0, i);
    const local = trainLocalModel(history, { minSamples: 2 });
    const pf = local.platformFactor[s.platformId]?.factor ?? local.reachFactor;
    const rawPred = s.predicted.reach;
    const calibrated = rawPred * pf * (appliedModel.n ? 1 : 1);
    preds.push(calibrated);
    actuals.push(s.actual.reach);
    const histReach = history.length ? history.reduce((a, b) => a + b.actual.reach, 0) / history.length : rawPred;
    basePreds.push(histReach);
    const arr = perPlatform.get(s.platformId) ?? [];
    arr.push(Math.abs(calibrated - s.actual.reach) / Math.max(1, s.actual.reach));
    perPlatform.set(s.platformId, arr);
  }

  const mapeOf = (p: number[], a: number[]) => p.reduce((acc, v, i) => acc + Math.abs(v - a[i]) / Math.max(1, a[i]), 0) / p.length;
  const maeOf = (p: number[], a: number[]) => p.reduce((acc, v, i) => acc + Math.abs(v - a[i]), 0) / p.length;
  const meanActual = actuals.reduce((a, b) => a + b, 0) / actuals.length;
  const ssTot = actuals.reduce((a, b) => a + (b - meanActual) ** 2, 0);
  const ssRes = actuals.reduce((a, b, i) => a + (b - preds[i]) ** 2, 0);
  const mape = mapeOf(preds, actuals);
  const baselineMape = mapeOf(basePreds, actuals);

  return {
    n: clean.length,
    mape: Number.isFinite(mape) ? mape : null,
    mae: Number.isFinite(maeOf(preds, actuals)) ? maeOf(preds, actuals) : null,
    r2: ssTot > 0 ? 1 - ssRes / ssTot : null,
    baselineMape: Number.isFinite(baselineMape) ? baselineMape : null,
    improvement: baselineMape > 0 && Number.isFinite(mape) ? (baselineMape - mape) / baselineMape : null,
    byPlatform: [...perPlatform.entries()].map(([platformId, arr]) => ({
      platformId,
      n: arr.length,
      mape: arr.reduce((a, b) => a + b, 0) / arr.length,
    })),
  };
}

/**
 * «شبكة أمان»: نختبر صعوداً وهبوطاً على تاريخك نفسه (Leave-One-Out) ونختار
 * أقوى معامل يجعل خطأ التوقع أقل أو يساوي خطأ عدم التعلّم.
 * هذا ما يمنع التعلّم من إفساد التوقعات عندما تكون البيانات قليلة أو شاذة.
 */
export function tuneLearnedModel(samples: TrainingSample[], baseModel?: LearnedModel): LearnedModel {
  const model = baseModel ?? trainLocalModel(samples);
  const clean = samples.filter(validSample);
  if (clean.length < 3) return model;

  const sorted = [...clean].sort((a, b) => (a.createdAt ?? '').localeCompare(b.createdAt ?? ''));
  const evalAt = (alpha: number): number => {
    let total = 0;
    let count = 0;
    for (let i = 0; i < sorted.length; i++) {
      const s = sorted[i];
      const history = sorted.slice(0, i);
      const local = history.length >= 2 ? trainLocalModel(history) : null;
      const pf = local?.platformFactor[s.platformId]?.factor;
      const base = local && local.n >= 3 ? local.reachFactor : 1;
      const factor = 1 + ((pf ?? base) - 1) * alpha;
      const pred = s.predicted.reach * factor;
      total += Math.abs(Math.log(Math.max(1, pred) / Math.max(1, s.actual.reach)));
      count++;
    }
    return count ? total / count : Infinity;
  };

  const candidates = [0, 0.25, 0.5, 0.75, 1, 1.2];
  let bestAlpha = 1;
  let bestErr = Infinity;
  for (const a of candidates) {
    const err = evalAt(a);
    if (err < bestErr - 1e-6) { bestErr = err; bestAlpha = a; }
  }
  if (bestAlpha === 1) return model;

  // نضغط / نوسّع المعاملات نحو 1 بمعامل ألفا المختار
  const compress = (v: number) => clampN(1 + (v - 1) * bestAlpha, LEARNING_BOUNDS.reachFactor);
  const platformFactor: LearnedModel['platformFactor'] = {};
  for (const [k, v] of Object.entries(model.platformFactor)) {
    platformFactor[k as PlatformId] = { factor: compress(v!.factor), n: v!.n };
  }
  return {
    ...model,
    reachFactor: compress(model.reachFactor),
    platformFactor,
    engagementFactor: 1 + (model.engagementFactor - 1) * Math.min(1, bestAlpha),
    interacts: {
      likes: 0.78 + (model.interacts.likes - 0.78) * bestAlpha,
      comments: 0.085 + (model.interacts.comments - 0.085) * bestAlpha,
      shares: 0.075 + (model.interacts.shares - 0.075) * bestAlpha,
      saves: 0.06 + (model.interacts.saves - 0.06) * bestAlpha,
    },
  };
}

/** مترجم صفوف CSV/Loose-JSON القياسي إلى عينات تدريب */
export interface CsvRow {
  platformId?: string;
  reach: number;
  likes?: number;
  comments?: number;
  shares?: number;
  saves?: number;
  views?: number;
  predictedReach?: number;
  retention?: number;
  title?: string;
  date?: string;
}

export interface ImportMapping {
  platformId: PlatformId;
  predictedReach: number;
  features: TrainingSample['features'];
  category: Category;
  lang: LangCode;
}

/** بناء عينة يدوية من أرقام المنصة — ميزات افتراضية محايدة إن لم يُذكر المحتوى */
export function makeManualSample(params: {
  platformId: PlatformId;
  reach: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  retention?: number;
  predictedReach?: number;
  features?: Partial<TrainingSample['features']>;
  category?: Category;
  goal?: string;
  note?: string;
  id?: string;
  createdAt?: string;
}): TrainingSample {
  const neutralFeatures: TrainingSample['features'] = {
    hookStrength: 0.55, clarity: 0.7, emotionalIntensity: 0.5, ctaStrength: 0.45,
    visualScore: 0.6, durationFit: 0.8, novelty: 0.6, hashtagScore: 0.6, spamRisk: 0,
    captionChars: 0, wordCount: 0, hashtagCount: 0, mediaKind: 'none',
  };
  const reach = Math.max(1, Math.round(params.reach));
  return {
    id: params.id ?? `s-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: params.createdAt ?? new Date().toISOString(),
    platformId: params.platformId,
    features: { ...neutralFeatures, ...params.features },
    predicted: { reach: Math.max(1, Math.round(params.predictedReach ?? reach / 0.9)), engagementRate: 0.05 },
    actual: {
      reach,
      likes: Math.max(0, Math.round(params.likes || 0)),
      comments: Math.max(0, Math.round(params.comments || 0)),
      shares: Math.max(0, Math.round(params.shares || 0)),
      saves: Math.max(0, Math.round(params.saves || 0)),
      retention: params.retention,
    },
    category: params.category ?? 'marketing',
    goal: params.goal ?? 'reach',
    note: params.note,
    source: 'manual',
  };
}

/** استيراد صفوف CSV إلى عينات (بلا تنفيذ JS خارجي، آمن) */
export function samplesFromCsvRows(rows: CsvRow[], fallbackPlatform: PlatformId = 'instagram'): TrainingSample[] {
  const out: TrainingSample[] = [];
  for (const r of rows) {
    const platformId = (r.platformId && r.platformId in PLATFORM_MAP ? r.platformId : fallbackPlatform) as PlatformId;
    const reach = Number(r.reach ?? r.views);
    if (!Number.isFinite(reach) || reach <= 0) continue;
    out.push(makeManualSample({
      platformId,
      reach,
      likes: Number(r.likes) || 0,
      comments: Number(r.comments) || 0,
      shares: Number(r.shares) || 0,
      saves: Number(r.saves) || 0,
      retention: r.retention !== undefined ? Math.min(1, Math.max(0, Number(r.retention) > 1 ? Number(r.retention) / 100 : Number(r.retention))) : undefined,
      predictedReach: r.predictedReach,
      note: r.title,
      createdAt: r.date,
    }));
  }
  return out;
}
