/**
 * SadaScope — إعدادات المنصات ومعايير الأداء.
 *
 * الأرقام مستمدة من تقارير صناعية منشورة (Buffer 2025/2026، Socialinsider 2026)
 * وتُستخدم كنقاط مرجعية (baselines) قابلة للتعديل، وليست وعوداً بالأداء.
 */

import type { Category } from './constants';

export type PlatformId =
  | 'instagram'
  | 'tiktok'
  | 'youtube'
  | 'youtubeShorts'
  | 'x'
  | 'facebook'
  | 'linkedin'
  | 'threads'
  | 'snapchat'
  | 'pinterest';

export type MediaType = 'video' | 'image' | 'text';

export interface Platform {
  id: PlatformId;
  nameAr: string;
  nameEn: string;
  color: string;
  gradient: string;
  icon: string;
  /** ترتيب حجم الجمهور عالمياً (تقديري) */
  audienceRank: number;
  /** متوسط معدل التفاعل كما في تقارير Buffer 2026 (وسيط، عبر المنشورات) */
  medianEngagement: number;
  /** متوسط المشاهدات المنخفضة لصفحة نمطية (~1K متابع) */
  baselineReach: number;
  /** الوسائط المدعومة */
  media: MediaType[];
  maxCaption: number;
  idealMinutes: [number, number];
  /** أفضل فترات النشر (ساعة محلية، تقديرية) */
  bestHours: number[];
  languages: string[];
  /** تفضيلات أنواع المحتوى: القيمة بين 0.6 و 1.35 */
  categoryAffinity: Partial<Record<Category, number>>;
  /** مزايا المنصة */
  strengthsAr: string[];
  /** تحديات المنصة */
  challengesAr: string[];
  /** الجمهور النمطي */
  audienceAr: string;
  hashtagNoteAr: string;
}

const all = ['ar', 'en', 'fr', 'es', 'de', 'tr', 'pt', 'it', 'ru', 'id', 'ur', 'fa', 'hi', 'ja', 'ko', 'zh', 'he', 'nl'];

export const PLATFORMS: Platform[] = [
  {
    id: 'tiktok', nameAr: 'تيك توك', nameEn: 'TikTok', color: '#25F4EE', gradient: 'linear-gradient(135deg,#25F4EE,#FE2C55)',
    icon: 'TikTok', audienceRank: 2, medianEngagement: 0.046, baselineReach: 1200,
    media: ['video'], maxCaption: 2200, idealMinutes: [0.25, 1.5], bestHours: [12, 15, 18, 21, 23],
    languages: all,
    categoryAffinity: {
      comedy: 1.3, challenge: 1.3, music: 1.2, gaming: 1.15, food: 1.12, fashion: 1.1, beauty: 1.12, sports: 1.08,
      lifestyle: 1.05, motivational: 1.02, storytelling: 1.06, pets: 1.1, art: 1.05, cars: 1.02, travel: 1.04,
      marketing: 0.9, educational: 0.95, news: 0.82, finance: 0.78, tech: 0.85, parenting: 0.92, religion: 0.82,
    },
    strengthsAr: ['أسرع نمو في الوصول غير المتصل للمتابعين', 'ملائم جداً للمحتوى العفوي والترفيهي', 'خوارزمية تكافئ إعادة المشاهدة والتفاعل السريع'],
    challengesAr: ['المنافسة عالية والاحتفاظ بالمشاهد صعب بعد 3 ثوانٍ', 'المحتوى الجاد يضعف أمام الترفيه', 'الروابط الخارجية شبه مقيدة'],
    audienceAr: 'الجيل Z والأجيال الشابة (16–34)، جمهور ترفيهي وتفاعلي', hashtagNoteAr: '2–4 هاشتاقات محددة أفضل من الحشو',
  },
  {
    id: 'instagram', nameAr: 'إنستغرام', nameEn: 'Instagram', color: '#E1306C', gradient: 'linear-gradient(135deg,#f9ce34,#ee2a7b,#6228d7)',
    icon: 'Instagram', audienceRank: 3, medianEngagement: 0.0545, baselineReach: 900,
    media: ['video', 'image'], maxCaption: 2200, idealMinutes: [0.1, 1.0], bestHours: [11, 13, 17, 19, 21],
    languages: all,
    categoryAffinity: {
      fashion: 1.3, beauty: 1.28, lifestyle: 1.22, food: 1.15, travel: 1.18, art: 1.12, pets: 1.1, music: 1.05,
      comedy: 1.08, fitness: 1.1, sports: 1.0, motivational: 1.05, marketing: 1.0, storytelling: 1.05, cars: 1.02,
      educational: 0.95, news: 0.85, tech: 0.95, finance: 0.88, gaming: 0.95, religion: 0.85, parenting: 1.02, challenge: 1.06,
    },
    strengthsAr: ['وسائط بصرية عالية التأثير (ريلز + ستوري)', 'المشاركة في الرسائل الخاصة ترفع النتائج', 'مثالي للعلامات الشخصية والتجارية'],
    challengesAr: ['الوصول العضوي تراجع والمنافسة ارتفعت', 'الروابط في الوصف محدودة', 'السقف الإبداعي يحتاج جهداً في الإنتاج'],
    audienceAr: '18–44، ميل بصري عالٍ وحساسية للجودة', hashtagNoteAr: '3–5 هاشتاقات + كلمات مفتاحية في الوصف',
  },
  {
    id: 'youtubeShorts', nameAr: 'يوتيوب شورتس', nameEn: 'YouTube Shorts', color: '#FF0033', gradient: 'linear-gradient(135deg,#FF0000,#FF6B00)',
    icon: 'YouTube', audienceRank: 1, medianEngagement: 0.0441, baselineReach: 1500,
    media: ['video'], maxCaption: 5000, idealMinutes: [0.5, 1.0], bestHours: [12, 15, 18, 20, 22],
    languages: all,
    categoryAffinity: {
      comedy: 1.15, educational: 1.15, tech: 1.12, gaming: 1.15, food: 1.1, sports: 1.1, travel: 1.08, music: 1.1,
      lifestyle: 1.05, storytelling: 1.08, motivational: 1.05, news: 1.0, art: 1.05, cars: 1.08, pets: 1.05,
      fashion: 1.0, beauty: 1.0, marketing: 0.95, finance: 0.95, religion: 0.92, parenting: 0.98, challenge: 1.08,
    },
    strengthsAr: ['وصول مستدام طويل الأمد عبر البحث والتوصيات', 'أفضل منصة للبناء التدريجي للجمهور', 'تحويل جيد من شورتس إلى الفيديو الطويل'],
    challengesAr: ['البداية بطيئة للقنوات الجديدة', 'يحتاج عنواناً قوياً وليس وصفاً فقط', 'معدلات تفاعل أقل من تيك توك'],
    audienceAr: 'كل الأعمار (18–49 أساساً)، جمهور يبحث ويتابع بجدية', hashtagNoteAr: 'هاشتاق واحد شعبي يكفي+عنوان قابل للبحث',
  },
  {
    id: 'linkedin', nameAr: 'لينكدإن', nameEn: 'LinkedIn', color: '#0A66C2', gradient: 'linear-gradient(135deg,#0A66C2,#00A0DC)',
    icon: 'LinkedIn', audienceRank: 8, medianEngagement: 0.062, baselineReach: 650,
    media: ['video', 'image', 'text'], maxCaption: 3000, idealMinutes: [0.5, 2.0], bestHours: [8, 10, 12, 17],
    languages: all,
    categoryAffinity: {
      marketing: 1.25, educational: 1.22, finance: 1.25, tech: 1.18, news: 1.1, motivational: 1.15, storytelling: 1.1,
      science: 1.15, art: 1.0, travel: 0.9, food: 0.85, comedy: 0.85, music: 0.75, gaming: 0.7, fashion: 0.85,
      beauty: 0.75, lifestyle: 0.9, sports: 0.85, parenting: 0.85, religion: 0.7, cars: 0.9, pets: 0.8, challenge: 0.85,
    },
    strengthsAr: ['أعلى، وسيط معدل تفاعل بين المنصات الكبرى', 'الجمهور المهني جاهز للقرارات والشراء', 'المحتوى التعليمي والتحليلي يعيش طويلاً'],
    challengesAr: ['المحتوى الترفيهي البحت يفشل', 'يلزم صوت شخصي وتجربة حقيقية لا إعلاناً مباشراً', 'الانتظام مهم بشكل خاص'],
    audienceAr: 'م professionals 25–55، أصحاب قرار ورواد أعمال', hashtagNoteAr: '2–3 هاشتاقات مهنية دقيقة',
  },
  {
    id: 'facebook', nameAr: 'فيسبوك', nameEn: 'Facebook', color: '#1877F2', gradient: 'linear-gradient(135deg,#1877F2,#4267B2)',
    icon: 'Facebook', audienceRank: 1, medianEngagement: 0.056, baselineReach: 420,
    media: ['video', 'image', 'text'], maxCaption: 63206, idealMinutes: [0.5, 3.0], bestHours: [9, 12, 15, 19],
    languages: all,
    categoryAffinity: {
      news: 1.2, lifestyle: 1.1, food: 1.1, parenting: 1.15, religion: 1.1, motivational: 1.1, comedy: 1.05,
      travel: 1.02, marketing: 1.0, educational: 1.0, sports: 1.05, pets: 1.08, cars: 1.02, fashion: 1.0,
      tech: 0.95, finance: 0.95, art: 1.0, music: 0.95, gaming: 0.85, beauty: 1.0, storytelling: 1.05, challenge: 0.95,
    },
    strengthsAr: ['أكبر قاعدة جمهور عمرية متنوعة', 'ممتاز للمجموعات والمحتوى المحلي', 'الفيديو القصير يعمل جيداً داخل المنصة'],
    challengesAr: ['تضاؤل الوصول للمتابعين الجدد', 'الجمهور الأصغر يفضّل منصات أخرى', 'الإعلانات تزاحم المحتوى العضوي'],
    audienceAr: '25–54، عائلات ومجتمعات محلية', hashtagNoteAr: 'هاشتاق أو اثنان، النص الوصفي أهم',
  },
  {
    id: 'x', nameAr: 'إكس (تويتر)', nameEn: 'X (Twitter)', color: '#1D9BF0', gradient: 'linear-gradient(135deg,#1D9BF0,#0F1419)',
    icon: 'Twitter', audienceRank: 7, medianEngagement: 0.025, baselineReach: 550,
    media: ['text', 'image', 'video'], maxCaption: 280, idealMinutes: [0.1, 2.2], bestHours: [8, 11, 14, 18, 21],
    languages: all,
    categoryAffinity: {
      news: 1.35, tech: 1.2, sports: 1.18, finance: 1.15, marketing: 1.05, comedy: 1.1, gaming: 1.08,
      educational: 1.0, motivational: 1.0, travel: 1.0, music: 1.0, art: 1.0, cars: 1.02, science: 1.12,
      food: 0.95, lifestyle: 0.95, fashion: 0.95, beauty: 0.9, parenting: 0.9, religion: 0.85, pets: 1.0, storytelling: 0.95, challenge: 1.0,
    },
    strengthsAr: ['سرعة انتشار الأخبار والآراء', 'نقاش مباشر مع الجمهور', 'المحتوى النصي القصير يعمل بلا إنتاج مكلف'],
    challengesAr: ['وسيط معدل التفاعل من الأدنى', 'الوصول يعتمد على التفاعل الأول القوي', 'الروابط تقلل الوصول'],
    audienceAr: '20–45، جمهور تقني وإعلامي ومتابع للأخبار', hashtagNoteAr: '1–2 هاشتاق، ثم محادثة حقيقية',
  },
  {
    id: 'threads', nameAr: 'ثريدز', nameEn: 'Threads', color: '#101010', gradient: 'linear-gradient(135deg,#000000,#434343)',
    icon: 'AtSign', audienceRank: 9, medianEngagement: 0.036, baselineReach: 480,
    media: ['text', 'image', 'video'], maxCaption: 500, idealMinutes: [0.1, 1.5], bestHours: [9, 12, 16, 20],
    languages: all,
    categoryAffinity: {
      comedy: 1.2, lifestyle: 1.18, storytelling: 1.15, marketing: 0.9, news: 1.05, tech: 1.1, educational: 1.0,
      fashion: 1.05, beauty: 1.02, food: 1.05, travel: 1.02, music: 1.05, art: 1.05, sports: 1.02, gaming: 1.0,
      finance: 0.95, parenting: 1.02, religion: 0.9, cars: 0.98, pets: 1.05, motivational: 1.05, challenge: 1.02,
    },
    strengthsAr: ['نمو متسارع وجمهور شبابي نشط', 'المحتوى النصي العميق يجد تفاعلاً', 'قرب من إنستغرام في التوزيع'],
    challengesAr: ['لا توجد بعد أدوات تحليل ناضجة', 'الجمهور ما زال قيد التشكل', 'المحتوى الترويجي المباشر يُرفض'],
    audienceAr: '18–34، جمهور حواري يحب الآراء والقصص', hashtagNoteAr: 'هاشتاق واحد أو بدون، الجملة الأولى هي الهوك',
  },
  {
    id: 'snapchat', nameAr: 'سناب شات', nameEn: 'Snapchat', color: '#FFFC00', gradient: 'linear-gradient(135deg,#FFFC00,#FFB800)',
    icon: 'Ghost', audienceRank: 6, medianEngagement: 0.04, baselineReach: 700,
    media: ['video', 'image'], maxCaption: 250, idealMinutes: [0.1, 1.0], bestHours: [8, 12, 16, 20, 23],
    languages: ['ar', 'en', 'fr', 'de', 'es', 'pt', 'nl', 'tr'],
    categoryAffinity: {
      lifestyle: 1.25, comedy: 1.25, fashion: 1.1, beauty: 1.15, music: 1.1, food: 1.05, travel: 1.05, sports: 1.05,
      pets: 1.08, gaming: 1.0, storytelling: 1.05, fitness: 1.02, science: 0.9, marketing: 0.95, educational: 0.85, news: 0.9,
      tech: 0.9, finance: 0.8, parenting: 0.9, art: 1.0, religion: 0.8, cars: 0.95, motivational: 0.95, challenge: 1.1,
    },
    strengthsAr: ['قوة كبيرة في الخليج والشرق الأوسط', 'المحتوى الحصري للمتابعين يبني الولاء', 'تفاعل يومي عالٍ مع الفئة الشابة'],
    challengesAr: ['الاكتشاف يعتمد على الاشتراكات أكثر من الخوارزمية', 'العمر الافتراضي للمحتوى قصير جداً', 'وصول أقل خارج منطقة الخليج'],
    audienceAr: '13–34، قوي في السعودية والإمارات والكويت', hashtagNoteAr: 'لا تعتمد على الهاشتاقات، اعتمد على التوقيت',
  },
  {
    id: 'pinterest', nameAr: 'بنترست', nameEn: 'Pinterest', color: '#E60023', gradient: 'linear-gradient(135deg,#E60023,#BD081C)',
    icon: 'Boxes', audienceRank: 10, medianEngagement: 0.04, baselineReach: 600,
    media: ['image', 'video'], maxCaption: 500, idealMinutes: [0.15, 2.0], bestHours: [9, 14, 19, 22],
    languages: ['ar', 'en', 'fr', 'es', 'de', 'pt', 'it', 'nl'],
    categoryAffinity: {
      food: 1.3, fashion: 1.28, art: 1.2, lifestyle: 1.18, travel: 1.15, beauty: 1.15, parenting: 1.1, marketing: 1.05,
      educational: 1.05, tech: 0.9, comedy: 0.8, music: 0.85, sports: 0.8, gaming: 0.7, news: 0.75, finance: 1.0,
      religion: 0.8, cars: 1.0, pets: 1.02, motivational: 1.05, storytelling: 0.95, challenge: 0.85,
    },
    strengthsAr: ['محتوى يعيش لأشهر وليس ساعات', 'قرارات شراء وخطط مستقبلية (وصفات، ديكور)', 'بحث فعلي عن المحتوى البصري'],
    challengesAr: ['لا يصلح للمحتوى العاجل أو الترفيهي', 'التفاعل المباشر أقل من المنصات الاجتماعية', 'يحتاج صوراً عمودية عالية الجودة'],
    audienceAr: '25–50، ميل للبحث والاكتشاف والتخطيط', hashtagNoteAr: '3–5 كلمات مفتاحية وصفية لا هاشتاقات فقط',
  },
];

export const PLATFORM_MAP: Record<PlatformId, Platform> = Object.fromEntries(
  PLATFORMS.map((p) => [p.id, p]),
) as Record<PlatformId, Platform>;

export function getPlatform(id: PlatformId): Platform {
  return PLATFORM_MAP[id];
}

export const ALL_PLATFORMS = PLATFORMS.map((p) => p.id);

export function supportsMedia(id: PlatformId, media: MediaType): boolean {
  return getPlatform(id).media.includes(media);
}
