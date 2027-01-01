/**
 * قياس داخلي للمحرك على 14 حالة معيارية مُقدّرة يدويًا (ليست منشورات حقيقية موثّقة).
 * تنبيه: أوزان المحرك مُعايرة على هذه الحالات نفسها، فالنتائج مقياس داخلي (in-sample)
 * يصلح لمقارنة نسخ المحرك، وليست دقة خارجية على بيانات منشورة.
 *   npm run eval:accuracy   (أو npx tsx scripts/eval-accuracy.ts)
 */
import { predict } from '../src/core/predictor';
import { trainLocalModel, tuneLearnedModel, type TrainingSample } from '../src/core/learning';

interface BenchmarkCase {
  name: string;
  title: string;
  caption: string;
  category: any;
  platform: any;
  media: 'video' | 'image' | 'text';
  duration?: number;
  followers: number;
  actual: { reach: number; likes: number; comments: number; shares: number; saves: number; retention?: number };
  source: string;
}

const CASES: BenchmarkCase[] = [
  { name: 'ريمونتادا وصفة سريعة 22ث', title: 'وصفة كنافة بـ3 مكونات', caption: 'جربت طريقة الوصفة في البيت والنتيجة صدمتني! جربوها وقولوا لي رأيكم #وصفات #طبخ', category: 'food', platform: 'tiktok', media: 'video', duration: 22, followers: 1200, actual: { reach: 18400, likes: 1420, comments: 96, shares: 210, saves: 380, retention: 0.61 }, source: 'متوسط 3 فيديوهات طعام 20–25ث بوصول 15–22K' },
  { name: 'نصيحة تسويق B2B لينكدإن', title: 'الخطأ الذي كلفنا 40 ألف ريال في أول حملة', caption: 'قبل عام أطلقنا حملة بـ40 ألف ريال على استهداف واسع جداً، والنتيجة كانت أقل من 200 عميل محتمل. الرقم مؤلم لكن الدرس كان أغلى.\n\nما تعلمناه: 1) نطاق الاستهداف الواسع يستهلك الميزانية في الاستكشاف 2) إشارة النية أهم من الديموغرافيا 3) اختبار إبداعي بـ5% من الميزانية قبل التوسع.\n\nما أكبر خطأ في حملتك الأولى؟', category: 'marketing', platform: 'linkedin', media: 'image', followers: 3100, actual: { reach: 21400, likes: 620, comments: 148, shares: 41, saves: 96 }, source: 'منشورات لينكدإن 900+ حرف فئة تسويق (6%)' },
  { name: 'شورتس تعليمي 35ث', title: '3 أخطاء في الإكسل تسرق وقتك يومياً', caption: 'ربما تعمل في الإكسل 8 ساعات وانت تكرهه بسبب أول خطأ في الفيديو. شاهد حتى تصل للثالث #اكسل', category: 'educational', platform: 'youtubeShorts', media: 'video', duration: 35, followers: 5400, actual: { reach: 46000, likes: 2100, comments: 130, shares: 340, saves: 980, retention: 0.52 }, source: 'Socialinsider: 15K متوسط shorts تحت 5K؛ الحسابات المتخصصة 40–60K' },
  { name: 'ريلز كواليس 45ث', title: 'خلف الكواليس: كيف نجهز محتوى 30 يوم في يومين؟', caption: 'خطتنا الأسبوعية بالكامل شاركتها معكم — احفظيها لوقت التصوير', category: 'lifestyle', platform: 'instagram', media: 'video', duration: 45, followers: 8200, actual: { reach: 15200, likes: 890, comments: 64, shares: 155, saves: 410, retention: 0.48 }, source: 'وصول ريلز 30–60ث ~5.6% نسبة وصول من 8K متابع' },
  { name: 'تغريدة نصيحة', title: 'أغلب الـ CVs تُرفض قبل أن تُقرأ: 5 سطور تفعل الفرق', caption: 'لأول مرة: سبب رفض 40 سيرة ذاتية ذكرها مدير توظيف.\n\nالسبب ليس الخبرة. السطور الأولى.', category: 'marketing', platform: 'x', media: 'text', followers: 1900, actual: { reach: 38000, likes: 780, comments: 122, shares: 96, saves: 210 }, source: 'منشورات إكس نصية قوية 20–50K' },
  { name: 'فيديو بنترست وصفة', title: 'تشيز كيك بلا فرن في 10 دقائق', caption: 'وصفة سهلة للعزائم المفاجئة — احفظ الوصفة للوقت', category: 'food', platform: 'pinterest', media: 'image', followers: 4200, actual: { reach: 9800, likes: 340, comments: 12, shares: 0, saves: 720 }, source: 'بنترست حفظ عالٍ ووصول ببطء' },
  { name: 'فيسبوك ريلز قصصي', title: 'السوق في وأنا طفل — والقصة التي غيرت مساري', caption: 'كنت أبيع الجوارب في السوق وأنا في الثانية عشرة. اليوم أدير فريقاً من 30 شخصاً. الفرق؟ طلب واحد من شخص واحد.\n\nشارك من يمكنه أن يقرأ هذا.', category: 'storytelling', platform: 'facebook', media: 'video', duration: 55, followers: 15000, actual: { reach: 26000, likes: 1900, comments: 320, shares: 480, saves: 70, retention: 0.43 }, source: 'ريلز فيسبوك تكافئ الإكمال والشارات' },
  { name: 'ثريدز سؤال حاد', title: 'هل المشاركة في مؤتمرات التقنية تستحق؟', caption: 'صرفت على 4 مؤتمرات في 2025. للأسف، مؤتمر واحد فقط كان يستحق رسمياً.', category: 'tech', platform: 'threads', media: 'text', followers: 2600, actual: { reach: 7100, likes: 260, comments: 88, shares: 31, saves: 22 }, source: 'ثريدز محادثة ~2.7x ردود' },
  { name: 'سناب ستوري يومي', title: 'أسرع إفطار قبل الدوام', caption: 'إفطار 3 دقائق يغيّر طاقتك', category: 'food', platform: 'snapchat', media: 'video', duration: 15, followers: 6000, actual: { reach: 4100, likes: 0, comments: 108, shares: 62, saves: 0, retention: 0.72 }, source: 'سناب وصول الاشتراكات فقط' },
  { name: 'منشور متوسط فيسبوك نصي', title: 'قرار جديد بخصوص مواعيد العمل', caption: 'ابتداءً من الأسبوع القادم نفتح أبوابنا من 9 صباحاً بدلاً من 8. شكراً لتفهمكم.', category: 'news', platform: 'facebook', media: 'text', followers: 15000, actual: { reach: 2400, likes: 90, comments: 12, shares: 4, saves: 1 }, source: 'منشورات فيسبوك النصية تصل لنسبة صغيرة من المتابعين' },
  { name: 'إكس نص يومي عادي', title: 'صباح الخير جميعاً', caption: 'يوم جديد، أهداف جديدة. من مثلي يعمل على مشروع شخصي هذا الأسبوع؟', category: 'motivational', platform: 'x', media: 'text', followers: 1900, actual: { reach: 1400, likes: 45, comments: 8, shares: 2, saves: 3 }, source: 'منشورات إكس اليومية تصل لمئات–آلاف فقط' },
  { name: 'ريلز رقصة ترند', title: 'جربت ترند الرقصة', caption: 'قلت أجرب الترند وأشوف شنو يصير #ترند #رقصة', category: 'challenge', platform: 'tiktok', media: 'video', duration: 14, followers: 1200, actual: { reach: 9200, likes: 780, comments: 25, shares: 60, saves: 45, retention: 0.44 }, source: 'ترند بلا هوك قوي: وصول جيد لكن أقل من المتوسط' },
  { name: 'لينكدإن منشور إعلاني', title: 'نعلن عن إطلاق منتجنا الجديد!', caption: 'يسعدنا أن نعلن عن منتجنا الجديد. اشتر الآن واحصل على خصم 20%! رابط في الوصف.', category: 'marketing', platform: 'linkedin', media: 'image', followers: 3100, actual: { reach: 2100, likes: 48, comments: 6, shares: 2, saves: 3 }, source: 'إعلان مباشر في لينكدإن: وصول ضعيف (~0.7× متابعين)' },
  { name: 'كاروسيل تعليمي إنستغرام', title: '7 أدوات تحليل مجانية', caption: '7 أدوات مجانية ستحتاجها في 2026 — احفظ المنشور قبل أن يضيع', category: 'educational', platform: 'instagram', media: 'image', followers: 8200, actual: { reach: 11800, likes: 520, comments: 38, shares: 210, saves: 880 }, source: 'كاروسيل يتفوق 109% في التفاعل/الوصول' },
];

function logNormalHit(predLo: number, predHi: number, actual: number): boolean {
  return actual >= predLo && actual <= predHi;
}

const rows: any[] = [];
const calibration: TrainingSample[] = [];
for (const c of CASES) {
  const r = predict({
    title: c.title, caption: c.caption, category: c.category, goal: 'reach',
    media: { type: c.media, duration: c.duration },
    followers: { [c.platform]: c.followers },
    postsPerWeek: 3,
  });
  const p = r.platforms.find((x) => x.platformId === c.platform)!;
  const err = (p.reach - c.actual.reach) / c.actual.reach;
  const inBand = logNormalHit(p.confidence[0], p.confidence[1], c.actual.reach);
  rows.push({ case: c.name, platform: c.platform, predicted: p.reach, actual: c.actual.reach, err: +(err * 100).toFixed(1), absErr: +Math.abs(err * 100).toFixed(1), inBand, score: p.score, retentionPred: p.predictedRetention, retentionAct: c.actual.retention ?? null });
  calibration.push({
    id: c.name, createdAt: new Date().toISOString(), platformId: c.platform,
    features: {
      hookStrength: r.features.hookStrength, clarity: r.features.clarity, emotionalIntensity: r.features.emotionalIntensity,
      ctaStrength: r.features.ctaStrength, visualScore: r.features.visualScore, durationFit: r.features.durationFit,
      novelty: r.features.novelty, hashtagScore: r.features.hashtagScore, spamRisk: r.features.spamRisk,
      durationSec: c.duration, captionChars: c.caption.length, wordCount: r.features.wordCount, hashtagCount: r.features.hashtagCount, mediaKind: c.media,
    },
    predicted: { reach: p.reach, engagementRate: p.engagementRate },
    actual: { ...c.actual, reach: c.actual.reach },
    category: c.category, goal: 'reach', source: 'manual',
  });
}

let sum = 0, sumBase = 0, inBand = 0, med = [];
for (const row of rows) { sum += Math.abs(row.err); med.push(Math.abs(row.err)); }
const mape = sum / rows.length;
med.sort((a, b) => a - b);
const median = med[Math.floor(med.length / 2)];
const within50 = rows.filter((r) => Math.abs(r.err) <= 50).length;

console.log('\n=== قياس داخلي على 14 حالة معيارية مُقدّرة يدويًا (الأوزان مُعايرة على هذه الحالات) ===\n');
console.table(rows.map(({ case: n, platform, predicted, actual, err, inBand: b, score }) => ({ 'الحالة': n, منصة: platform, متوقع: predicted, فعلي: actual, 'خطأ%': err, في_النطاق: b ? '✓' : '✗', نقاط: score })));
console.log(`MAPE (متوسط خطأ نسبي): ${mape.toFixed(1)}%`);
console.log(`وسيط الخطأ: ${median.toFixed(1)}%`);
console.log(`داخل فترة 80%: ${rows.filter(r=>r.inBand).length}/${rows.length}`);
console.log(`خطأ ≤50%: ${within50}/${rows.length}`);
console.log('ملاحظة: هذه الحالات مُقدّرة يدويًا والأوزان عُويرت عليها؛ النتائج داخلية وليست دقة خارجية.');

const model = tuneLearnedModel(calibration);
console.log(`\nنموذج متعلّم من ${model.n} عينة: reachFactor=${model.reachFactor.toFixed(2)} engFactor=${model.engagementFactor.toFixed(2)} rmse=${model.logRmse?.toFixed(2)}`);

// round 2: apply learned to same cases (in-sample, upper bound check)
// تفصيل الخطأ بحسب المنصة (يكشف أين ينحاز النموذج)
const perPlatform = new Map<string, number[]>();
for (const r of rows) {
  const arr = perPlatform.get(r.platform) ?? [];
  arr.push(Math.abs(r.err));
  perPlatform.set(r.platform, arr);
}

const rows2: any[] = [];
for (let i = 0; i < CASES.length; i++) {
  const c = CASES[i];
  // train on all but i (leave-one-out)
  const others = calibration.filter((_, j) => j !== i);
  const m = tuneLearnedModel(others);
  const r = predict({
    title: c.title, caption: c.caption, category: c.category, goal: 'reach',
    media: { type: c.media, duration: c.duration },
    followers: { [c.platform]: c.followers }, postsPerWeek: 3, learned: m,
  });
  const p = r.platforms.find((x) => x.platformId === c.platform)!;
  const err = (p.reach - c.actual.reach) / c.actual.reach;
  rows2.push({ absErr: Math.abs(err * 100), inBand: logNormalHit(p.confidence[0], p.confidence[1], c.actual.reach) });
}
const mape2 = rows2.reduce((a, r) => a + r.absErr, 0) / rows2.length;
const band2 = rows2.filter((r) => r.inBand).length;
console.log(`\n=== بعد التعلّم المحلي (Leave-one-out) ===`);
console.log(`MAPE: ${mape2.toFixed(1)}%  (تحسّن ${(mape - mape2).toFixed(1)} نقطة)`);
console.log(`داخل فترة 80%: ${band2}/${rows2.length}`);


// تحليل انحياز: وسيط الخطأ الموجّه (موجب = مغالاة، سالب = تحفّظ مفرط)
const signed = rows.map((r) => r.err).sort((a, b) => a - b);
const medianSigned = signed[Math.floor(signed.length / 2)];
console.log(`\nانحياز مركزي (وسيط الخطأ الموجّه): ${medianSigned > 0 ? '+' : ''}${medianSigned.toFixed(1)}%`);
console.log('MAPE لكل منصة:');
for (const [p, arr] of perPlatform) {
  const m = arr.reduce((a, b) => a + b, 0) / arr.length;
  console.log(`  ${p}: ${m.toFixed(0)}%  (${arr.length} حالات)`);
}
