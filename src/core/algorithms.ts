/**
 * SadaScope — خريطة إشارات الترتيب لكل منصة (2026).
 *
 * الفكرة: المنصات لا «تقيّم المحتوى» بمعيار واحد؛ كل واحدة تتعلّم توقّع
 * سلوكيات مختلفة (إكمال المشاهدة، الإرسال في الخاص، الحفظ، البقاء أمام
 * المنشور، البحث…) ثم تزنها. لذلك التوقع الدقيق يحتاج أوزاناً مختلفة لكل منصة،
 * وليس معادلة واحدة مضروبة في معامل.
 *
 * المصادر: إفصاحات هندسية رسمية (ميتا، لينكدإن، إكس)، تحليلات بيانات ضخمة
 * (Metricool 24.4M منشور، Socialinsider 69M فيديو)، وإحصاءات صناعية 2025–2026.
 * كل الأرقام نسبية وقابلة للتعديل، وليست وعوداً بالأداء.
 */

import type { PlatformId } from './platforms';

/** إشارات الترتيب المشتركة — قيمها 0..1 */
export type SignalKey =
  | 'retention'
  | 'rewatch'
  | 'sends'
  | 'shares'
  | 'saves'
  | 'comments'
  | 'dwell'
  | 'clicks'
  | 'search'
  | 'follows'
  | 'originality';

export interface SignalDef {
  key: SignalKey;
  labelAr: string;
  shortAr: string;
  /** لماذا تهم */
  whyAr: string;
  /** كيف ترفعها عملياً */
  improveAr: string;
}

export const SIGNALS: SignalDef[] = [
  {
    key: 'retention',
    labelAr: 'نسبة إكمال المشاهدة',
    shortAr: 'إكمال',
    whyAr: 'أثقل إشارة في تيك توك ويوتيوب شورتس، وأساس «التوقّف أم التمرير» في ريلز.',
    improveAr: 'اقطع أول 3 ثوانٍ من أي مقدمة، وابدأ بالنتيجة أو السؤال. قصّر المدة 15%.',
  },
  {
    key: 'rewatch',
    labelAr: 'إعادة المشاهدة (اللووب)',
    shortAr: 'إعادة',
    whyAr: 'إعادة المشاهدة تُقرأ كاهتمام حقيقي وتضاعف مدة المشاهدة بدون زيادة الطول.',
    improveAr: 'اختم بسؤال أو لقطة تعود لبداية الفيديو ليُشاهد مرتين.',
  },
  {
    key: 'sends',
    labelAr: 'الإرسال في الرسائل الخاصة',
    shortAr: 'إرسال',
    whyAr: 'إنستغرام وفيسبوك وثريدز يعدّون الإرسال في الخاص أقوى من اللايك بمرات.',
    improveAr: 'اكتب شيئاً يقول «أرسل هذا لشخص تعرفه» — موقف مشترك أو نصيحة عملية.',
  },
  {
    key: 'shares',
    labelAr: 'المشاركة العامة وإعادة النشر',
    shortAr: 'مشاركة',
    whyAr: 'في إكس: نسخ الرابط يعادل 40 لايك تقريباً. وفي فيسبوك المشاركة الخاصة إشارة أقوى من العامة.',
    improveAr: 'أضف فائدة قابلة للنقل: قائمة، رقم، أو خطأ شائع يمكن تصحيحه لغيرك.',
  },
  {
    key: 'saves',
    labelAr: 'الحفظ والتنزيل',
    shortAr: 'حفظ',
    whyAr: 'الحفظ يعني «سأعود لهذا» — إشارة نية قوية في إنستغرام وبنترست.',
    improveAr: 'حوّل المحتوى إلى مرجع: خطوات مرقّمة أو أرقام أو قالب قابل للاستخدام.',
  },
  {
    key: 'comments',
    labelAr: 'التعليقات والمحادثة',
    shortAr: 'تعليق',
    whyAr: 'المنشور الذي يفتح نقاشاً يبقى في التوزيع أطول؛ ثريدز ولينكدإن يفضّلانه على اللايك.',
    improveAr: 'اطرح سؤالاً محدداً بإجابتين، لا سؤالاً عاماً مثل «ما رأيكم؟».',
  },
  {
    key: 'dwell',
    labelAr: 'مدة البقاء أمام المنشور',
    shortAr: 'بقاء',
    whyAr: 'لينكدإن يبني ترتيبه على «عمق القراءة»، وإكس يزن الثواني أمام المنشور صراحةً.',
    improveAr: 'اكتب 900–1300 حرفاً في لينكدإن بسطر أول قوي، ووزّع الأسطر.',
  },
  {
    key: 'clicks',
    labelAr: 'النقر والفضول',
    shortAr: 'نقر',
    whyAr: 'نقرات المنشور والملف تدل على اهتمام يتجاوز التمرير (وزنها انخفض في إكس 2026).',
    improveAr: 'افتح فجوة معرفية في السطر الأول وأغلقها في النهاية.',
  },
  {
    key: 'search',
    labelAr: 'الظهور في البحث',
    shortAr: 'بحث',
    whyAr: 'نحو 37% من اكتشاف تيك توك يأتي من البحث، وبنترست ويوتيوب منصات بحث أصلاً.',
    improveAr: 'ضع الكلمة المفتاحية في أول 50 حرفاً من الوصف والعنوان.',
  },
  {
    key: 'follows',
    labelAr: 'المتابعة من المنشور',
    shortAr: 'متابعة',
    whyAr: 'المتابعة الجديدة توسّع جمهورك الدائم وترفع توزيع منشوراتك القادمة.',
    improveAr: 'قدّم سلسلة متكرّرة («الجزء 2 غداً») بدل منشور منفرد.',
  },
  {
    key: 'originality',
    labelAr: 'الأصالة',
    shortAr: 'أصالة',
    whyAr: 'تيك توك أضاف إشارة أصالة في 2026، وميتا تخفض المحتوى المنسوخ وإعادة الرفع.',
    improveAr: 'لا تعد رفع محتوى غيرك مع ترجمة أو تعديل سرعة؛ أضف زاويتك وتجربتك.',
  },
];

export const SIGNAL_MAP: Record<SignalKey, SignalDef> = Object.fromEntries(
  SIGNALS.map((s) => [s.key, s]),
) as Record<SignalKey, SignalDef>;

export interface SignalGate {
  signal: SignalKey;
  /** العتبة التي بعدها يبدأ التوزيع الحقيقي */
  threshold: number;
  labelAr: string;
  noteAr: string;
}

export type AlgorithmPlatform = Exclude<PlatformId, 'youtube'>;

export interface PlatformAlgorithm {
  id: AlgorithmPlatform;
  /** اسم الإشارة الحاكمة كما يفهمها صانع المحتوى */
  gate: SignalGate;
  /** أوزان نسبية — تُطبَّع تلقائياً إلى 1 */
  rawWeights: Record<SignalKey, number>;
  /** كيف يصل المحتوى فعلياً */
  distribution: 'progressive' | 'burst' | 'evergreen';
  distributionAr: string;
  /** أفضل مدة للفيديو بالثواني */
  idealDurationSec: [number, number];
  /** أفضل طول نص بالحروف */
  idealCaptionChars: [number, number];
  /** عدد الهاشتاقات الأمثل */
  hashtagOptimal: [number, number];
  /** نسبة خصم الوصول عند وجود رابط في متن المنشور */
  linkPenalty: number;
  /** شرح مختصر لآلية الترتيب */
  mechanicsAr: string[];
  /** ما لا يستطيع أي نموذج معرفته قبل النشر */
  unknownsAr: string[];
}

const W = (w: Partial<Record<SignalKey, number>>): Record<SignalKey, number> => ({
  retention: 0, rewatch: 0, sends: 0, shares: 0, saves: 0, comments: 0,
  dwell: 0, clicks: 0, search: 0, follows: 0, originality: 0, ...w,
});

const ALGORITHMS: Record<AlgorithmPlatform, PlatformAlgorithm> = {
  tiktok: {
    id: 'tiktok',
    gate: {
      signal: 'retention', threshold: 0.7,
      labelAr: 'بوابة الإكمال: 70%',
      noteAr: 'أقل من ~70% إكمال يصعب تجاوز البركة الأولى (200–500 مشاهدة)؛ فوقها يتوسّع التوزيع.',
    },
    rawWeights: W({ retention: 30, rewatch: 13, shares: 12, originality: 10, saves: 9, search: 7, comments: 6, sends: 5, follows: 5, dwell: 2, clicks: 1 }),
    distribution: 'progressive',
    distributionAr: 'يوزّع على برك تدريجية: 200–500 ثم 5–10 آلاف ثم أوسع إذا ثبت الإكمال.',
    idealDurationSec: [21, 45],
    idealCaptionChars: [40, 150],
    hashtagOptimal: [2, 4],
    linkPenalty: 0.5,
    mechanicsAr: [
      'الاحتفاظ والمشاهدة الكاملة يمثّلان نحو 40–50% من وزن الترتيب.',
      'المشاركة تزن أضعاف اللايك، والحفظ أكثر من اللايك بخمس مرات تقريباً.',
      'الفيديوهات 60–180 ثانية تنال وصولاً أعلى فقط إن صمد الإكمال.',
    ],
    unknownsAr: ['أصوات الترند المحلية اللحظية', 'حساسية الجمهور للصوت واللهجة', 'حالة المنافسة في نفس الساعة'],
  },
  instagram: {
    id: 'instagram',
    gate: {
      signal: 'retention', threshold: 0.55,
      labelAr: 'بوابة أول 3 ثوانٍ',
      noteAr: 'نحو نصف المشاهدين يمرّرون قبل الثانية الثالثة؛ البقاء بعدها يفتح التوزيع لغير المتابعين.',
    },
    rawWeights: W({ retention: 26, sends: 18, saves: 14, rewatch: 9, shares: 8, search: 6, comments: 5, dwell: 4, follows: 4, clicks: 3, originality: 3 }),
    distribution: 'progressive',
    distributionAr: 'اختبار تدريجي غير متابعين ثم توسيع عند ارتفاع «الإرسال/الوصول».',
    idealDurationSec: [30, 60],
    idealCaptionChars: [125, 500],
    hashtagOptimal: [3, 5],
    linkPenalty: 0.25,
    mechanicsAr: [
      'أهم ثلاث إشارات: مدة المشاهدة، اللايكات/الوصول، الإرسال في الخاص/الوصول.',
      'الإرسال يتفوّق على اللايك خاصة مع الجمهور غير المتابع.',
      'الريلز 30–60 ثانية تحقق أعلى نسبة وصول، وفوق 3 دقائق لا يُنصح به.',
      'العلامة المائية والحدود والإطار والاعتماد على النص وحده تخفض التوزيع.',
    ],
    unknownsAr: ['أداء الأصدقاء المقربين ودوائر «المفضلة»', 'جودة الصوت الأصلي مقابل الصوت الرائج'],
  },
  youtubeShorts: {
    id: 'youtubeShorts',
    gate: {
      signal: 'retention', threshold: 0.7,
      labelAr: 'بوابة «بقي أم مرّر»',
      noteAr: 'فوق 70% اختار المشاهد البقاء؛ أقل من 60% نادراً ما يتحرك الشورت.',
    },
    rawWeights: W({ retention: 32, rewatch: 14, shares: 12, search: 10, saves: 8, originality: 6, comments: 5, clicks: 4, follows: 4, sends: 3, dwell: 2 }),
    distribution: 'evergreen',
    distributionAr: 'توزيع مستمر طويل الأمد عبر البحث والتوصيات، لا دفعة واحدة.',
    idealDurationSec: [22, 45],
    idealCaptionChars: [40, 120],
    hashtagOptimal: [1, 2],
    linkPenalty: 0.1,
    mechanicsAr: [
      'الترتيب يبدأ من نسبة «اختيار المشاهدة» ثم متوسط النسبة المشاهدة وإعادة المشاهدة.',
      'المشاركة > الحفظ > تحويلات الاشتراك > التعليقات واللايكات.',
      'فيديو 22–45 ثانية هو النطاق الأقوى؛ الحسابات الصغيرة تحصل على وصول أعلى من ريلز وتيك توك.',
    ],
    unknownsAr: ['سلوك الجمهور خارج مقاطعك السابقة', 'توقيت الصعود داخل عجلة التوصيات'],
  },
  linkedin: {
    id: 'linkedin',
    gate: {
      signal: 'dwell', threshold: 0.55,
      labelAr: 'بوابة عمق القراءة (30 ثانية)',
      noteAr: 'المنشور الذي يُقرأ 30 ثانية أو أكثر يُصنَّف «بقاءً طويلاً» ويُرفع توزيعه.',
    },
    rawWeights: W({ dwell: 30, comments: 18, shares: 12, retention: 10, saves: 9, clicks: 6, sends: 5, follows: 5, search: 3, originality: 1, rewatch: 1 }),
    distribution: 'burst',
    distributionAr: 'نافذة ذهبية 60–90 دقيقة؛ التفاعل المبكر يحدد وصول اليوم كله.',
    idealDurationSec: [30, 120],
    idealCaptionChars: [900, 1300],
    hashtagOptimal: [2, 3],
    linkPenalty: 0.5,
    mechanicsAr: [
      'الإشارة الأساسية «عمق القراءة»: وقت التوقّف وجودة التعليق والحفظ والإرسال.',
      'التعليق يزن ضعف اللايك تقريباً؛ الحفظ أكثر؛ وسداد الكاتب للتعليقات يضاعف الوصول.',
      'الروابط في متن المنشور تُخصم من الوصول بقوة — ضعها في أول تعليق.',
      'الـ PDF والكاروسيل الأعلى تفاعلاً، ثم الصور المتعددة، ثم الفيديو، ثم النص، والرابط الأخير.',
    ],
    unknownsAr: ['شبكة العلاقات من الدرجة الثانية', 'جودة النقاش داخل التعليقات لاحقاً'],
  },
  facebook: {
    id: 'facebook',
    gate: {
      signal: 'retention', threshold: 0.5,
      labelAr: 'بوابة منتصف الفيديو',
      noteAr: 'الريلز الذي يُشاهد 50% أو أكثر يتوسّع توزيعه بوضوح.',
    },
    rawWeights: W({ retention: 24, shares: 20, comments: 14, sends: 10, dwell: 8, rewatch: 6, saves: 5, search: 4, clicks: 3, follows: 3, originality: 3 }),
    distribution: 'progressive',
    distributionAr: 'اكتشاف واسع لغير المتابعين، مع دفعة للريلز المنشور في نفس اليوم.',
    idealDurationSec: [15, 60],
    idealCaptionChars: [80, 300],
    hashtagOptimal: [0, 2],
    linkPenalty: 0.45,
    mechanicsAr: [
      'نصف ما يراه المستخدم تقريباً محتوى موصى به من حسابات لا يتابعها.',
      'المشاركة الخاصة في ماسنجر/واتساب أقوى من العامة، والتعليق الجوهري أقوى من اللايك.',
      'المنشورات التي تحتوي رابطاً خارجياً لا تشكّل سوى نسبة ضئيلة من المشاهدات — ضع الرابط في تعليق.',
      'سرعة التفاعل في أول 30–60 دقيقة إشارة توزيع قوية، والمحتوى المنسوخ يُخفض.',
    ],
    unknownsAr: ['ارتباط المشاهد بصانع المحتوى', 'استبيانات الاهتمام الداخلية للمشاهدين'],
  },
  x: {
    id: 'x',
    gate: {
      signal: 'comments', threshold: 0.3,
      labelAr: 'بوابة المحادثة',
      noteAr: 'بدون ردود أو بقاء حقيقي، المنشور لا يخرج من شبكة متابعيك.',
    },
    rawWeights: W({ comments: 22, dwell: 20, shares: 16, saves: 9, sends: 8, search: 6, clicks: 5, follows: 4, retention: 6, originality: 2, rewatch: 2 }),
    distribution: 'burst',
    distributionAr: 'غالباً خلال 48 ساعة، والردود تمدّ العمر قليلاً؛ ما بعده يندر ظهوره.',
    idealDurationSec: [0.1, 45],
    idealCaptionChars: [120, 280],
    hashtagOptimal: [1, 2],
    linkPenalty: 0.3,
    mechanicsAr: [
      'الأوزان الحالية: نسخ الرابط ≈ 40 ضعف اللايك، والرد ≈ 7 أضعاف، وإعادة النشر 1.4×، واللايك 1×.',
      'وقت البقاء أمام المنشور إشارة مباشرة، ويُحسب حتى 30 ثانية.',
      'الردود وإعادة النشر من المتابعين تُخصم 0.75× كي تبقى المنشورات الأصلية في المقدمة.',
      'الروابط الخارجية تقلل الوصول، والمنشور الطويل القابل للقراءة يتفوق على السطر الواحد.',
    ],
    unknownsAr: ['بصمة تفاعلك السابقة لدى كل متابع', 'موجة الموضوع اللحظية'],
  },
  threads: {
    id: 'threads',
    gate: {
      signal: 'comments', threshold: 0.5,
      labelAr: 'بوابة النقاش',
      noteAr: 'المنشور الذي يفتح حواراً ينتقل أبعد بكثير من منشور يجمع لايكات فقط.',
    },
    rawWeights: W({ comments: 26, shares: 16, dwell: 14, sends: 10, retention: 10, saves: 7, clicks: 4, search: 4, follows: 4, originality: 3, rewatch: 2 }),
    distribution: 'progressive',
    distributionAr: 'توزيع مشابه لإنستغرام لكن بوزن أعلى للمحادثة.',
    idealDurationSec: [10, 45],
    idealCaptionChars: [80, 400],
    hashtagOptimal: [0, 1],
    linkPenalty: 0.2,
    mechanicsAr: [
      'يرتّب المحتوى مثل إنستغرام لكنه يكافئ الردود والردود المتبادلة أكثر من اللايك.',
      'المنشور الذي يبدأ نقاشاً بين المعلّقين أنفسهم يعيش أطول.',
      'الترويج المباشر والروابط الثقيلة تضعف الوصول.',
    ],
    unknownsAr: ['خصائص «Dear Algo» التي عدّلها المستخدم', 'دائرة المتابعين المتبادلين'],
  },
  snapchat: {
    id: 'snapchat',
    gate: {
      signal: 'retention', threshold: 0.75,
      labelAr: 'بوابة المشاهدة الكاملة',
      noteAr: 'سناب يفضّل من يُكمل القصة؛ القفز السريع يقتل التوزيع.',
    },
    rawWeights: W({ retention: 30, sends: 18, rewatch: 14, shares: 10, dwell: 6, comments: 6, follows: 4, originality: 4, saves: 3, clicks: 3, search: 2 }),
    distribution: 'burst',
    distributionAr: 'اندفاع سريع خلال ساعات، وعمر المحتوى قصير جداً.',
    idealDurationSec: [5, 30],
    idealCaptionChars: [20, 120],
    hashtagOptimal: [0, 1],
    linkPenalty: 0.1,
    mechanicsAr: [
      'الاكتشاف يعتمد على الاشتراكات والقصص أكثر من الخوارزمية المفتوحة.',
      'المشاهدة الكاملة وإعادة المشاهدة والإرسال هي المحركات الرئيسية.',
      'القصص اليومية تبني الولاء أكثر من المنشورات المنفردة.',
    ],
    unknownsAr: ['عدد المشاهدين النشطين في تلك اللحظة', 'خريطة القصص المحلية'],
  },
  pinterest: {
    id: 'pinterest',
    gate: {
      signal: 'saves', threshold: 0.4,
      labelAr: 'بوابة الحفظ والزيارة',
      noteAr: 'البِن الذي يُحفظ أو يفتح رابطاً يدخل دائرة توزيع أوسع.',
    },
    rawWeights: W({ saves: 28, search: 20, clicks: 14, retention: 10, dwell: 8, shares: 6, sends: 4, follows: 4, originality: 2, comments: 2, rewatch: 2 }),
    distribution: 'evergreen',
    distributionAr: 'المحتوى يعيش أشهراً؛ التوزيع تراكمي عبر البحث واللوحات.',
    idealDurationSec: [15, 60],
    idealCaptionChars: [100, 500],
    hashtagOptimal: [0, 0],
    linkPenalty: 0,
    mechanicsAr: [
      'محرك بحث بصري: الكلمات المفتاحية في العنوان والوصف أهم من الهاشتاقات.',
      'الحفظ والنقر للخارج هما الهدف، والرابط مسموح ومرغوب.',
      'الصور العمودية عالية الجودة والمواضيع العملية (وصفات، ديكور، أزياء) تتفوق.',
    ],
    unknownsAr: ['مطابقة الصورة لاهتمامات لوحة المستخدم', 'الموسمية'],
  },
};

/** منصة يوتيوب الطويل تتشابه مع شورتس في الإشارات الأساسية */
export function getAlgorithm(id: PlatformId): PlatformAlgorithm {
  if (id === 'youtube') return ALGORITHMS.youtubeShorts;
  return ALGORITHMS[id];
}

const weightCache = new Map<AlgorithmPlatform, Record<SignalKey, number>>();

/** أوزان مطبَّعة مجموعها 1 بالضبط */
export function algorithmWeights(id: PlatformId): Record<SignalKey, number> {
  const algo = getAlgorithm(id);
  const key = algo.id;
  const cached = weightCache.get(key);
  if (cached) return cached;
  const total = SIGNALS.reduce((acc, s) => acc + (algo.rawWeights[s.key] ?? 0), 0);
  const out = {} as Record<SignalKey, number>;
  for (const s of SIGNALS) out[s.key] = total > 0 ? (algo.rawWeights[s.key] ?? 0) / total : 1 / SIGNALS.length;
  weightCache.set(key, out);
  return out;
}

/** الإشارات الخمس الأثقل في المنصة — للشرح والمقارنة */
export function topSignals(id: PlatformId, n = 5): Array<{ def: SignalDef; weight: number }> {
  const w = algorithmWeights(id);
  return SIGNALS
    .map((def) => ({ def, weight: w[def.key] }))
    .sort((a, b) => b.weight - a.weight)
    .slice(0, n);
}

export const ALGORITHM_IDS = Object.keys(ALGORITHMS) as AlgorithmPlatform[];

/** تاريخ آخر مراجعة لبيانات الخوارزميات — يُعرض في الواجهة للشفافية */
export const ALGORITHM_AS_OF = '2026-12';
