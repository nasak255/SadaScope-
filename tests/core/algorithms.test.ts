import { describe, expect, it } from 'vitest';
import {
  SIGNALS, SIGNAL_MAP, algorithmWeights, topSignals, getAlgorithm, ALGORITHM_IDS,
} from '../../src/core/algorithms';
import { PLATFORMS } from '../../src/core/platforms';
import { predict, analyzeFeatures, baseRetentionAt } from '../../src/core/predictor';

describe('خريطة خوارزميات المنصات', () => {
  it('تعريف لكل منصة مع بوابة وأوزان', () => {
    for (const p of PLATFORMS) {
      const algo = getAlgorithm(p.id);
      expect(algo).toBeTruthy();
      expect(algo.gate.signal).toBeTruthy();
      expect(algo.gate.threshold).toBeGreaterThan(0);
      expect(algo.gate.threshold).toBeLessThanOrEqual(1);
      expect(algo.mechanicsAr.length).toBeGreaterThan(1);
      expect(algo.unknownsAr.length).toBeGreaterThan(0);
    }
    expect(ALGORITHM_IDS.length).toBeGreaterThanOrEqual(9);
  });

  it('الأوزان تُطبَّع إلى 1 بالضبط', () => {
    for (const p of PLATFORMS) {
      const w = algorithmWeights(p.id);
      const total = SIGNALS.reduce((acc, s) => acc + (w[s.key] ?? 0), 0);
      expect(Math.abs(total - 1)).toBeLessThan(0.0001);
      for (const s of SIGNALS) expect(w[s.key]).toBeGreaterThanOrEqual(0);
    }
  });

  it('كل منصة تقودها إشارة مختلفة — لا وصفة واحدة للجميع', () => {
    const leaders = PLATFORMS.map((p) => topSignals(p.id, 1)[0].def.key);
    const unique = new Set(leaders);
    expect(unique.size).toBeGreaterThanOrEqual(3);
    expect(topSignals('tiktok', 1)[0].def.key).toBe('retention');
    expect(topSignals('linkedin', 1)[0].def.key).toBe('dwell');
    expect(topSignals('pinterest', 1)[0].def.key).toBe('saves');
  });

  it('كل إشارة موثّقة بشرح وكيفية تحسينها', () => {
    for (const s of SIGNALS) {
      expect(s.labelAr.length).toBeGreaterThan(2);
      expect(s.whyAr.length).toBeGreaterThan(20);
      expect(s.improveAr.length).toBeGreaterThan(15);
      expect(SIGNAL_MAP[s.key]).toBe(s);
    }
  });

  it('أوزان إكس تعكس الأوزان المنشورة: المشاركة أقوى من اللايك', () => {
    const w = algorithmWeights('x');
    expect(w.shares).toBeGreaterThan(w.follows);
    expect(w.comments).toBeGreaterThan(w.clicks);
  });
});

describe('نموذج الاحتفاظ', () => {
  it('ينخفض مع الطول ولا يخرج عن الحدود', () => {
    const r7 = baseRetentionAt(7);
    const r15 = baseRetentionAt(15);
    const r30 = baseRetentionAt(30);
    const r60 = baseRetentionAt(60);
    const r180 = baseRetentionAt(180);
    expect(r7).toBeGreaterThan(r15);
    expect(r15).toBeGreaterThan(r30);
    expect(r30).toBeGreaterThan(r60);
    expect(r60).toBeGreaterThan(r180);
    // المنحنى المرجعي 2026: 7ث ≈ 71%، 30ث ≈ 40%، 60ث ≈ 30%، 180ث ≈ 19%
    expect(r7).toBeGreaterThan(0.65);
    expect(r7).toBeLessThan(0.8);
    expect(r30).toBeGreaterThan(0.35);
    expect(r30).toBeLessThan(0.48);
    expect(r60).toBeLessThan(0.36);
    expect(r180).toBeGreaterThan(0.12);
    expect(baseRetentionAt(100000)).toBeLessThanOrEqual(0.96);
  });
});

describe('إشارات المحتوى', () => {
  const feats = (title: string, caption: string, patch: Record<string, unknown> = {}) => analyzeFeatures({
    title, caption, category: 'marketing', goal: 'reach', media: { type: 'video', duration: 30 }, ...patch,
  } as never);

  it('فيديو أطول يقلل الإكمال المتوقع', () => {
    const short = feats('نصيحة سريعة', 'جرب الطريقة هذه وقارن النتيجة', { media: { type: 'video', duration: 15 } });
    const long = feats('نصيحة سريعة', 'جرب الطريقة هذه وقارن النتيجة', { media: { type: 'video', duration: 120 } });
    expect(short.signals.predictedRetentionPct).toBeGreaterThan(long.signals.predictedRetentionPct);
  });

  it('هوك ووضوح أعلى يرفعان الإكمال والإرسال', () => {
    const weak = feats('شيء', 'كلام');
    const strong = feats('هل تعلم أن 3 أخطاء تكلفك 40%؟', 'تخيل أنك تخسر 40% من مبيعاتك بسبب خطأ واحد. شاركنا تجربتك!');
    expect(strong.signals.retention).toBeGreaterThan(weak.signals.retention);
    expect(strong.signals.sends).toBeGreaterThan(weak.signals.sends);
    expect(strong.signals.shares).toBeGreaterThan(weak.signals.shares);
  });

  it('الإشارات تبقى ضمن 0..1', () => {
    for (const f of [feats('نص', 'نص'), feats('!!!', '!!!'), feats('سؤال؟', 'جواب!')]) {
      for (const k of ['retention', 'rewatch', 'sends', 'shares', 'saves', 'comments', 'dwell', 'clicks', 'search', 'follows', 'originality'] as const) {
        expect(f.signals[k]).toBeGreaterThanOrEqual(0);
        expect(f.signals[k]).toBeLessThanOrEqual(1);
      }
    }
  });

  it('التعافي: نص قصير لا يعطي ذيلاً واسعاً مثل نص عميق', () => {
    const shallow = feats('خبر', 'سطر', { media: { type: 'text' } });
    const deep = feats('الخطأ الذي كلفنا 40 ألف ريال: 3 دروس', Array.from({ length: 10 }, (_, i) => `السطر ${i}: تفصيل مهم عن الحملة والنتيجة والدرس المستفاد.`).join('\n'), { media: { type: 'text' } });
    expect(deep.signals.dwell).toBeGreaterThan(shallow.signals.dwell);
  });

  it('يقترح رافعات مرتبة بالأثر', () => {
    const f = feats('عنوان', 'نص قصير جداً', { media: { type: 'video', duration: 180 } });
    expect(f.levers.length).toBeGreaterThan(0);
    expect(f.levers[0].gainRetentionPts).toBeGreaterThan(0);
    for (let i = 1; i < f.levers.length; i++) {
      expect(f.levers[i - 1].gainRetentionPts).toBeGreaterThanOrEqual(f.levers[i].gainRetentionPts);
    }
    expect(f.levers.some((l) => l.key === 'duration' || l.key === 'hook')).toBe(true);
  });
});

describe('بوابات المنصة والتشخيص', () => {
  it('كل توقع يحمل بوابة وقيمة وشرحاً', () => {
    const r = predict({
      title: 'اختبار البوابة', caption: 'نص يحتوي على قيمة وسؤال للجمهور',
      category: 'educational', goal: 'reach', media: { type: 'video', duration: 30 },
    });
    for (const p of r.platforms) {
      expect(p.gateSignal).toBeTruthy();
      expect(p.gateValue).toBeGreaterThanOrEqual(0);
      expect(p.gateValue).toBeLessThanOrEqual(1);
      expect(p.gateThreshold).toBeGreaterThan(0);
      expect(typeof p.gatePassed).toBe('boolean');
      expect(p.explanationAr.length).toBeGreaterThan(10);
      expect(p.topSignals.length).toBe(3);
      expect(p.signalFit).toBeGreaterThan(0);
    }
  });

  it('المحتوى الضعيف لا يحصل على نقاط عالية', () => {
    const weak = predict({ title: 'شيء', caption: 'كلام', category: 'marketing', goal: 'reach', media: { type: 'video', duration: 20 } });
    const strong = predict({
      title: '3 أخطاء تكلفك 40% من مبيعاتك',
      caption: 'تخيل أنك تخسر 40% من مبيعاتك بسبب خطأ واحد في الاستهداف. جربت 3 حلول ونجح واحد.\n\nاحفظ المنشور وشاركني: ما أكبر خطأ في حملتك؟',
      category: 'marketing', goal: 'reach', media: { type: 'video', duration: 28 },
      followers: { tiktok: 5000 },
    });
    const weakTop = Math.max(...weak.platforms.map((p) => p.score));
    const strongTop = Math.max(...strong.platforms.map((p) => p.score));
    expect(strongTop).toBeGreaterThan(weakTop);
  });

  it('النبرة البيعية المباشرة تخفض التوزيع', () => {
    const soft = predict({
      title: 'تجربتي في العناية بالبشرة', caption: 'جربت روتيناً بسيطاً لمدة شهر وتغيرت النتيجة.', category: 'beauty', goal: 'reach', media: { type: 'image' },
      followers: { instagram: 8000 },
    });
    const hard = predict({
      title: 'عرض خاص! اشتر الآن', caption: 'خصم 30% لفترة محدودة. رابط في الوصف. اطلب الآن!', category: 'beauty', goal: 'reach', media: { type: 'image' },
      followers: { instagram: 8000 },
    });
    const igSoft = soft.platforms.find((p) => p.platformId === 'instagram')!;
    const igHard = hard.platforms.find((p) => p.platformId === 'instagram')!;
    expect(hard.features.promoRisk).toBeGreaterThan(0.5);
    expect(igHard.reach).toBeLessThan(igSoft.reach);
  });

  it('المتابعون يرفعون سقف الوصول', () => {
    const small = predict({ title: 'تجربة', caption: 'نص مقارنة بين حسابين', category: 'marketing', goal: 'reach', media: { type: 'video', duration: 30 }, followers: { tiktok: 500 } });
    const big = predict({ title: 'تجربة', caption: 'نص مقارنة بين حسابين', category: 'marketing', goal: 'reach', media: { type: 'video', duration: 30 }, followers: { tiktok: 100000 } });
    const s = small.platforms.find((p) => p.platformId === 'tiktok')!;
    const b = big.platforms.find((p) => p.platformId === 'tiktok')!;
    expect(b.reach).toBeGreaterThan(s.reach * 50);
  });

  it('الروابط في متن المنشور تخفض الوصول حسب سياسة كل منصة', () => {
    const noLink = predict({ title: 'درس تسويقي', caption: 'درس تعلمته من حملة فاشلة، وما فعلناه بعدها.', category: 'marketing', goal: 'reach', media: { type: 'image' }, followers: { linkedin: 5000 } });
    const link = predict({ title: 'درس تسويقي', caption: 'درس تعلمته من حملة فاشلة. التفاصيل هنا: https://example.com/post', category: 'marketing', goal: 'reach', media: { type: 'image' }, followers: { linkedin: 5000 } });
    const a = noLink.platforms.find((p) => p.platformId === 'linkedin')!;
    const b = link.platforms.find((p) => p.platformId === 'linkedin')!;
    expect(b.reach).toBeLessThan(a.reach);
  });

  it('كل منصة تصنّف نفس المحتوى بشكل مختلف', () => {
    const r = predict({
      title: 'كيف تضاعف مبيعاتك بـ3 خطوات', caption: 'خطوات عملية من تجربة حقيقية في متجر صغير.',
      category: 'marketing', goal: 'reach', media: { type: 'video', duration: 35 },
    });
    const scores = r.platforms.filter((p) => p.feasible).map((p) => p.score);
    expect(new Set(scores).size).toBeGreaterThan(scores.length / 2);
  });
});
