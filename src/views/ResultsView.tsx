import { useMemo, useState } from 'react';
import {
   BrainCircuit, ChartLine, Check, CircleCheck, CircleExclamationPoint, Clock, Copy, Download,
  Eye, FileDown, Flame, Heart, Info, ListChecks, MousePointerClick, Printer,
  Share2, ShieldCheck, Smartphone, Sparkles, Target, ThumbsUp, TrendingUp, TriangleAlert, Users, Zap, Gauge,
  Lightbulb, Hash, WandSparkles, ScanSearch, ArrowUpRight, CircleX, Radar,
} from 'lucide-react';
import { useApp } from '../state/context';
import { runFullAnalysis } from '../state/analysis';
import { emotionEmoji, emotionName } from '../core/sentiment';
import { buildCaptionVariants, buildHashtagPack } from '../core/recommend';
import { ScoreRing, GrowthChart, EmotionRadar } from '../components/Charts';
import { EmotionBars } from '../components/EmotionBars';
import { PlatformForecastCard } from '../components/PlatformForecastCard';
import { PLATFORM_MAP } from '../core/platforms';
import { PlatformIcon } from '../components/PlatformIcon';
import { categoryLabel } from './HomeView';
import { downloadShareCard } from '../core/shareCard';
import { formatNumber, formatPercent } from '../core/util';
import type { HistoryEntry } from '../state/types';
import type { Recommendation } from '../core/recommend';

type Tab = 'overview' | 'platforms' | 'sentiment' | 'recommendations' | 'plan';

const TABS: Array<{ id: Tab; label: string; icon: typeof Eye }> = [
  { id: 'overview', label: 'الملخص', icon: Eye },
  { id: 'platforms', label: 'المنصات', icon: Smartphone },
  { id: 'sentiment', label: 'المشاعر والجمهور', icon: BrainCircuit },
  { id: 'recommendations', label: 'التوصيات', icon: ListChecks },
  { id: 'plan', label: 'خطة النشر', icon: Clock },
];

const PRIORITY_LABEL: Record<Recommendation['priority'], string> = {
  critical: 'حرِج', high: 'عالٍ', medium: 'متوسط', low: 'منخفض',
};

const REC_CATEGORY_ICON: Record<Recommendation['category'], typeof Eye> = {
  hook: Zap, visual: Eye, text: FileDown, timing: Clock, platform: Smartphone, audience: Users, sentiment: Heart, safety: ShieldCheck, measurement: ChartLine,
};

export function ResultsView() {
  const { history, navigate, notify, setDraft } = useApp();
  const [tab, setTab] = useState<Tab>('overview');
  const [copied, setCopied] = useState('');

  const entry: HistoryEntry | null = history[0] ?? null;

  const analysis = useMemo(() => {
    if (!entry) return null;
    return runFullAnalysis({
      title: entry.title,
      caption: entry.caption,
      category: entry.category,
      goal: entry.goal,
      media: entry.thumbnail ? { kind: entry.mediaKind === 'none' ? 'image' : entry.mediaKind, fileName: 'saved', mimetype: '', sizeBytes: 0, thumbnail: entry.thumbnail, frames: undefined } : entry.mediaKind === 'text' || entry.mediaKind === 'none' ? null : { kind: entry.mediaKind, fileName: 'saved', mimetype: '', sizeBytes: 0 },
      history,
    });
  }, [entry, history]);

  const fallback = useMemo(() => {
    if (entry || !history.length) return null;
    return null;
  }, [entry, history]);
  void fallback;

  if (!entry || !analysis) {
    return (
      <div className="view">
        <h1 className="sr-only">النتائج — لا يوجد تحليل بعد</h1>
        <div className="empty card" style={{ marginTop: 40 }}>
          <ScanSearch size={44} />
          <b>لا توجد نتائج بعد</b>
          <span>ابدأ بتحليل محتواك، وستظهر هنا تقارير كاملة تتضمن التوقعات والمشاعر والتوصيات.</span>
          <button className="btn btn-primary" onClick={() => navigate('create')} type="button"><WandSparkles size={15} /> ابدأ التحليل</button>
        </div>
      </div>
    );
  }

  const { prediction, sentiment, recommendations: bundle } = analysis;
  const feasible = [...prediction.platforms].filter((p) => p.feasible);
  const ranked = [...feasible].sort((a, b) => b.score - a.score);
  const bestForecast = ranked[0];
  const bestPlatform = bestForecast ? PLATFORM_MAP[bestForecast.platformId] : null;
  const totalReach = feasible.reduce((a, b) => a + b.reach, 0);
  const totalComments = feasible.reduce((a, b) => a + b.comments, 0);
  const totalShares = feasible.reduce((a, b) => a + b.shares, 0);
  const criticalCount = bundle.recommendations.filter((r) => r.priority === 'critical').length;
  const scoreTint = bestForecast && bestForecast.score >= 82 ? 'var(--pos)' : bestForecast && bestForecast.score >= 66 ? 'var(--brand)' : bestForecast && bestForecast.score >= 48 ? 'var(--warn)' : 'var(--neg)';
  const captionVariants = entry.caption ? buildCaptionVariants(entry.caption, 'ar') : [];
  const hashtagPack = buildHashtagPack({ category: entry.category, caption: entry.caption, title: entry.title, lang: 'ar' });

  const copy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied(''), 1600);
      notify('نُسخ إلى الحافظة', 'success');
    } catch {
      notify('تعذر النسخ — حدد النص يدوياً', 'error');
    }
  };

  const startExperiment = () => {
    setDraft({
      id: `draft-${Date.now()}`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      title: entry.title,
      caption: entry.caption,
      category: entry.category,
      goal: entry.goal,
      media: null,
    });
    navigate('create');
    notify('انسخ المحتوى الأصلي لمقارنة نسخة محسّنة', 'info');
  };

  const shareCard = () => {
    const ok = downloadShareCard({
      entry,
      prediction,
      sentiment,
      recommendations: bundle.recommendations,
    }, `sadascope-${entry.category}-${Date.now()}.png`);
    notify(ok ? 'تم إنشاء بطاقة المشاركة PNG' : 'تعذر إنشاء البطاقة على هذا المتصفح', ok ? 'success' : 'error');
  };

  const exportJSON = () => {
    const payload = {
      app: 'SadaScope', version: '1.0.0', exportedAt: new Date().toISOString(),
      content: { title: entry.title, caption: entry.caption, category: entry.category, goal: entry.goal, mediaKind: entry.mediaKind },
      category: { value: analysis.category, confidence: analysis.categoryConfidence, alternatives: analysis.categoryAlternatives },
      sentiment: { label: sentiment.label, score: sentiment.score, emotions: sentiment.emotions, summary: sentiment.summary },
      platforms: prediction.platforms.map((p) => ({
        platform: p.platformId, score: p.score, feasible: p.feasible, reach: p.reach, impressions: p.impressions,
        views: p.views, likes: p.likes, comments: p.comments, shares: p.shares, saves: p.saves,
        engagementRate: p.engagementRate, confidence80: p.confidence, confidenceLevel: p.confidenceLevel,
      })),
      recommendations: bundle.recommendations.map((r) => ({ title: r.title, priority: r.priority, detail: r.detail, impact: r.impact })),
      plan: bundle.plan,
      calibration: prediction ? analysis.calibration.samples : 0,
      disclaimer: 'توقعات تقديرية تعليمية مبنية على معايير صناعية منشورة وليست ضماناً للأداء.',
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sadascope-report-${entry.id.slice(0, 8)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify('تم تصدير التقرير JSON', 'success');
  };

  const markPublished = () => {
    if (entry.actual) {
      notify('سجّلت النتائج بالفعل لهذا المحتوى', 'info');
      return;
    }
    navigate('history');
    notify('افتح "سجلي" وسجّل النتائج الفعلية من زر التعديل', 'info');
  };

  return (
    <div className="view" id="report">
      <div className="print-header">
        <h2>SadaScope — تقرير تحليل المحتوى</h2>
        <p className="small muted">توقعات تقديرية محلية — {new Date(entry.createdAt).toLocaleString('ar')} — https://github.com/nasak255/SadaScope-</p>
      </div>

      <div className="view-header no-print">
        <div className="view-title">
          <div className="eyebrow"><ScanSearch size={14} /> تقرير التحليل</div>
          <h1 style={{ fontSize: 'clamp(1.4rem,1.1rem+1vw,2rem)' }}>{entry.title}</h1>
          <p className="view-subtitle" style={{ marginTop: 2, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
            {entry.caption || 'بدون وصف'}
          </p>
          <div className="row wrap" style={{ gap: 6 }}>
            <span className="badge badge-muted">{categoryLabel(entry.category)}</span>
            <span className="badge badge-muted">{entry.mediaKind === 'video' ? 'فيديو' : entry.mediaKind === 'image' ? 'صورة' : 'نص'}</span>
            <span className={`badge badge-${entry.goal === 'sales' ? 'accent' : 'info'}`}>{entry.goal === 'reach' ? 'هدف: وصول' : entry.goal === 'engagement' ? 'هدف: تفاعل' : entry.goal === 'followers' ? 'هدف: متابعون' : 'هدف: مبيعات'}</span>
            <span className="badge badge-muted">{new Date(entry.createdAt).toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' })}</span>
            {entry.aiUsed && <span className="ai-badge"><Sparkles size={10} /> مدعوم بالذكاء الاصطناعي</span>}
          </div>
        </div>
        <div className="row wrap no-print">
          <button className="btn btn-outline btn-sm" onClick={() => window.print()} type="button"><Printer size={14} /> طباعة</button>
          <button className="btn btn-outline btn-sm" onClick={exportJSON} type="button"><Download size={14} /> JSON</button>
          <button className="btn btn-outline btn-sm" onClick={startExperiment} type="button"><Copy size={14} /> نسخة للمقارنة</button>
          <button className="btn btn-primary btn-sm" onClick={shareCard} type="button"><Share2 size={14} /> بطاقة المشاركة</button>
        </div>
      </div>

      {/* ===================== بطاقة القرار ===================== */}
      <div className="results-hero" style={{ marginBottom: 14 }}>
        <ScoreRing value={bestForecast?.score ?? 0} size={136} label="قوة المحتوى" sublabel={bestForecast?.verdict === 'excellent' ? 'ممتاز' : bestForecast?.verdict === 'good' ? 'جيد' : bestForecast?.verdict === 'average' ? 'متوسط' : 'ضعيف'} />
        <div className="verdict-copy">
          <h2>
            {bestPlatform ? <>الأفضل للنشر: {bestPlatform.nameAr}</> : 'لا توجد منصة متوافقة مع الوسيط'}
            <span className="num" style={{ fontSize: '.75em', color: scoreTint, marginInlineStart: 8 }}>{bestForecast?.score}/100</span>
          </h2>
          <p className="dim small" style={{ lineHeight: 1.75 }}>
            {bestPlatform && <>الوصول المتوقع <b className="num">{formatNumber(bestForecast!.reach)}</b> بفترة ثقة <span className="num">{formatNumber(bestForecast!.confidence[0])}–{formatNumber(bestForecast!.confidence[1])}</span>،
              وتفاعل متوقع <b className="num">{formatPercent(bestForecast!.engagementRate)}</b>. </>}
            معدل التفاعل المرجعي لهذه المنصة {(PLATFORM_MAP[bestForecast?.platformId ?? 'instagram'].medianEngagement * 100).toFixed(1)}%.
            {' '}<span className="text-pos">محتوى سليم ومناسب</span> حسب التحليل المحلي.
          </p>
          <div className="row wrap" style={{ gap: 6 }}>
            <span className="badge badge-pos" style={{ fontSize: '.72rem' }}>تحسين المتوقع بعد التوصيات: +{estimateLift(prediction)}% وصول</span>
            {bundle.recommendations.filter((r) => r.priority === 'critical' || r.priority === 'high').length > 0 && (
              <span className="badge badge-warn" style={{ fontSize: '.72rem' }}>{bundle.recommendations.filter((r) => r.priority === 'critical' || r.priority === 'high').length} تحسينات عالية الأثر</span>
            )}
          </div>
          <div className="verdict-actions no-print">
            <button className="btn btn-primary btn-sm" onClick={markPublished} type="button"><Flame size={13} /> سجّل نتائج النشر</button>
            <button className="btn btn-outline btn-sm" onClick={() => setTab('recommendations')} type="button"><ListChecks size={13} /> التوصيات ({bundle.recommendations.length})</button>
            <button className="btn btn-outline btn-sm" onClick={() => setTab('plan')} type="button"><Clock size={13} /> وقت النشر</button>
          </div>
        </div>
        <div className="col" style={{ gap: 8, minWidth: 190 }}>
          <div className={`badge ${sentiment.label === 'positive' ? 'badge-pos' : sentiment.label === 'negative' ? 'badge-neg' : sentiment.label === 'mixed' ? 'badge-warn' : 'badge-info'}`} style={{ alignSelf: 'flex-start' }}>
            المشاعر: {emotionName(sentiment.dominantEmotion)} {emotionEmoji(sentiment.dominantEmotion)}
          </div>
          <div className="bar thin"><i style={{ width: `${Math.round(((sentiment.score + 1) / 2) * 100)}%`, background: sentiment.score >= 0 ? undefined : 'linear-gradient(90deg,#dc2626,var(--neg))' }} /></div>
          <span className="tiny muted">{sentiment.summary}</span>
        </div>
      </div>

      {/* ===================== KPI ===================== */}
      <div className="grid g4 section" style={{ marginTop: 16, gap: 10 }}>
        <StatCard icon={Eye} label="وصول متوقع · أفضل منصة" value={formatNumber(bestForecast?.reach ?? 0)} sub={`نطاق ${formatNumber(bestForecast?.confidence[0] ?? 0)}–${formatNumber(bestForecast?.confidence[1] ?? 0)}`} tone="brand" />
        <StatCard icon={ThumbsUp} label="تفاعل متوقع · أفضل منصة" value={formatNumber((bestForecast?.likes ?? 0) + (bestForecast?.comments ?? 0) + (bestForecast?.shares ?? 0) + (bestForecast?.saves ?? 0))} sub={`معدل ${formatPercent(bestForecast?.engagementRate ?? 0)}`} tone="info" />
        <StatCard icon={Share2} label="مشاركات · إجمالي المنصات" value={formatNumber(totalShares)} sub={`تعليقات ${formatNumber(totalComments)}`} tone="accent" />
        <StatCard icon={Radar} label="إجمالي الوصول · كل المنصات" value={formatNumber(totalReach)} sub={`${feasible.length} منصة متاحة`} tone="muted" />
      </div>

      <div className="col" style={{ gap: 10, marginTop: 12 }}>
        <div className="row wrap" style={{ gap: 8 }}>
          <span className="badge badge-pos"><CircleCheck size={11} /> {prediction.overallVerdict}</span>
          {criticalCount > 0 && <span className="badge badge-neg"><CircleExclamationPoint size={11} /> {criticalCount} حرِج</span>}
          <span className="badge badge-brand"><CircleCheck size={11} /> تحسين متوقع +{estimateLift(prediction)}%</span>
          <span className="badge badge-warn"><CircleCheck size={11} /> أثر التوصيات العالية</span>
          {prediction.learnedApplied ? (
            <span className="badge badge-brand" title="التوقع معدّل بمعاملات متعلَّمة من نتائجك المحلية">
              <BrainCircuit size={11} /> مُعايَر على {prediction.learnedApplied.n} نتيجة لك (×{prediction.learnedApplied.reachFactor.toFixed(2)})
            </span>
          ) : (
            <button className="badge badge-muted" style={{ border: 0, cursor: 'pointer' }} onClick={() => navigate('training')} type="button" title="درّب التوقع على بياناتك">
              <BrainCircuit size={11} /> درّب التوقع على بياناتك
            </button>
          )}
        </div>
      </div>

      {/* ===================== Tabs ===================== */}
      <div className="tabs no-print" style={{ marginTop: 24 }} role="tablist" aria-label="أقسام التقرير">
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button key={t.id} role="tab" aria-selected={tab === t.id} className="tab" onClick={() => setTab(t.id)} type="button">
              <Icon size={14} /> {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'overview' && (
        <div className="section" style={{ marginTop: 16, animation: 'fadeUp var(--base) both' }}>
          <div className="split">
            <div className="col" style={{ gap: 18 }}>
              <div className="card">
                <div className="row-between" style={{ marginBottom: 10 }}>
                  <div className="card-title" style={{ marginBottom: 0 }}><ChartLine size={16} /> منحنى الوصول التراكمي</div>
                  <span className="tiny muted">أول 48 ساعة</span>
                </div>
                {bestForecast ? (
                  <GrowthChart total={bestForecast.reach} confidence={bestForecast.confidence} peak="early" color="var(--brand)" />
                ) : <span className="tiny muted">لا توجد بيانات</span>}
              </div>
              {prediction.features.levers.length > 0 && (
                <div className="card lift-card">
                  <div className="row-between" style={{ marginBottom: 10 }}>
                    <div className="card-title" style={{ marginBottom: 0 }}><WandSparkles size={16} /> أقوى رافعة عندك الآن</div>
                    <span className="badge badge-brand" style={{ fontSize: '.66rem' }}>إكمال متوقع {prediction.features.signals.predictedRetentionPct}%</span>
                  </div>
                  <div className="col" style={{ gap: 9 }}>
                    {prediction.features.levers.map((lever, i) => (
                      <div className="lever-row" key={lever.key}>
                        <span className="lever-rank num">{i + 1}</span>
                        <div className="col" style={{ gap: 2, flex: 1, minWidth: 0 }}>
                          <b style={{ fontSize: '.84rem' }}>{lever.labelAr}</b>
                          <span className="tiny muted">{lever.hintAr}</span>
                        </div>
                        <span className="lever-gain num" title="الزيادة المتوقعة في نسبة إكمال المشاهدة">
                          +{lever.gainRetentionPts}%
                        </span>
                      </div>
                    ))}
                  </div>
                  <span className="tiny muted" style={{ marginTop: 8, display: 'block' }}>
                    الرافعات محسوبة من منحنى الإكمال لكل مدة: تحريك الهوك أو تقصير الفيديو يرفع البوابة مباشرة في تيك توك ويوتيوب والريلز.
                  </span>
                </div>
              )}
              <div className="grid g3">
                <MiniCard title="قوة الهوك" icon={Zap} value={prediction.features.hookStrength} />
                <MiniCard title="الوضوح" icon={Lightbulb} value={prediction.features.clarity} />
                <MiniCard title="الدعوة للتفاعل" icon={MousePointerClick} value={prediction.features.ctaStrength} />
                <MiniCard title="الشحنة العاطفية" icon={Heart} value={prediction.features.emotionalIntensity} />
                <MiniCard title="جودة البصريات" icon={Eye} value={prediction.features.visualScore} />
                <MiniCard title="تفرد المحتوى" icon={Sparkles} value={prediction.features.novelty} />
              </div>
              {prediction.features.warnings.length > 0 && (
                <div className="col" style={{ gap: 8 }}>
                  {prediction.features.warnings.map((w, i) => (
                    <div key={i} className="insight-box warn"><TriangleAlert size={15} /><span>{w}</span></div>
                  ))}
                </div>
              )}
            </div>
            <div className="col" style={{ gap: 18 }}>
              <div className="card">
                <div className="card-title"><Target size={16} /> سبب هذا التوقع</div>
                <div className="col" style={{ gap: 8 }}>
                  <Reason icon={prediction.features.hookStrength >= 0.66 ? Check : ArrowUpRight} good={prediction.features.hookStrength >= 0.66} text={prediction.features.hookStrength >= 0.66 ? `هوك قوي (${Math.round(prediction.features.hookStrength * 100)}%) — يوقف التمرير.` : 'الهوك يحتاج تقوية: أضف سؤالاً أو رقماً في أول سطر.'} />
                  <Reason icon={prediction.features.hashtagCount > 0 && prediction.features.hashtagCount <= 6 ? Check : ArrowUpRight} good={prediction.features.hashtagCount > 0 && prediction.features.hashtagCount <= 6} text={prediction.features.hashtagCount > 0 && prediction.features.hashtagCount <= 6 ? `${prediction.features.hashtagCount} هاشتاقات — في النطاق الأمثل.` : `عدد الهاشتاقات ${prediction.features.hashtagCount} خارج النطاق الأمثل (3–5).`} />
                  <Reason icon={prediction.features.visualScore >= 0.62 ? Check : ArrowUpRight} good={prediction.features.visualScore >= 0.62} text={prediction.features.visualScore >= 0.62 ? 'جودة بصرية جيدة ومتوافقة مع المنصات.' : 'لا وسائط أو جودة منخفضة — ارفع صورة/فيديو لتحسين الدقة.'} />
                  <Reason icon={prediction.features.durationFit >= 0.7 ? Check : ArrowUpRight} good={prediction.features.durationFit >= 0.7} text={prediction.features.durationFit >= 0.7 ? 'مدة الفيديو ضمن النافذة المثلى.' : 'حاول أن تكون مدة الفيديو القصير بين 15 و34 ثانية.'} />
                  <Reason icon={prediction.features.spamRisk < 0.35 ? Check : TriangleAlert} good={prediction.features.spamRisk < 0.35} text={prediction.features.spamRisk < 0.35 ? 'لا مؤشرات مفرطة على الترويج/السبام.' : 'مؤشرات ترويج مفرط قد تخفض الوصول العضوي.'} />
                  <Reason icon={Check} good text={`اللغة: ${analysis.languageStyle.dialectLabel} — ${analysis.languageStyle.tone}.`} />
                </div>
              </div>
              <div className="card">
                <div className="card-title"><Hash size={16} /> خريطة الكلمات المفتاحية</div>
                <div className="row wrap" style={{ gap: 6 }}>
                  {prediction.features.keywords.length ? prediction.features.keywords.map((k) => (
                    <span key={k.word} className="chip chip-static" style={{ fontSize: '.78rem' }}>{k.word} <span className="num tiny muted">{k.count}</span></span>
                  )) : <span className="tiny muted">لا كلمات مفتاحية واضحة.</span>}
                </div>
              </div>
            </div>
          </div>

          <div className="card section">
            <div className="row-between" style={{ marginBottom: 12 }}>
              <div className="card-title" style={{ marginBottom: 0 }}><Smartphone size={16} /> أفضل 4 منصات لهذا المحتوى</div>
              <button className="btn btn-ghost btn-sm" onClick={() => setTab('platforms')} type="button">كل المنصات ({prediction.platforms.length}) <ArrowUpRight size={12} /></button>
            </div>
            <div className="platforms-grid">
              {ranked.slice(0, 4).map((p, i) => (
                <PlatformForecastCard key={p.platformId} forecast={p} best={i === 0} />
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'platforms' && (
        <div className="section" style={{ marginTop: 16, animation: 'fadeUp var(--base) both' }}>
          <div className="insight-box" style={{ marginBottom: 14 }}>
            <Info size={15} />
            <span>
              الأرقام تقديرات مدعومة بمعايير صناعية منشورة (Buffer 2025/2026، Socialinsider 2026) ونموذج ترجيح
              لميزات محتواك. فترة الثقة 80% تعبّر عن عدم اليقين المحسوب. النتائج تعليمية وليست ضماناً.
            </span>
          </div>
          <div className="platforms-grid full">
            {[...prediction.platforms].sort((a, b) => Number(b.feasible) - Number(a.feasible) || b.score - a.score).map((p, i) => (
              <PlatformForecastCard key={p.platformId} forecast={p} best={i === 0 && p.feasible} />
            ))}
          </div>
          <div className="card section">
            <div className="card-title"><TrendingUp size={16} /> جدول مقارنة سريع</div>
            <div className="table-wrap" style={{ marginTop: 8 }}>
              <table>
                <thead>
                  <tr>
                    <th>المنصة</th>
                    <th>الدرجة</th>
                    <th>الوصول</th>
                    <th>فترة الثقة</th>
                    <th>التفاعل</th>
                    <th>مشاهدات</th>
                    <th>فيروسية</th>
                    <th>متاح</th>
                  </tr>
                </thead>
                <tbody>
                  {[...prediction.platforms].sort((a, b) => b.score - a.score).map((p) => (
                    <tr key={p.platformId}>
                      <td>
                        <span className="row" style={{ gap: 7 }}>
                          <PlatformIcon id={p.platformId} size={14} />
                          {PLATFORM_MAP[p.platformId].nameAr}
                        </span>
                      </td>
                      <td><b className="num" style={{ color: p.score >= 66 ? 'var(--pos)' : p.score >= 48 ? 'var(--warn)' : 'var(--neg)' }}>{p.score}</b></td>
                      <td className="num">{formatNumber(p.reach)}</td>
                      <td className="num tiny muted">{formatNumber(p.confidence[0])}–{formatNumber(p.confidence[1])}</td>
                      <td className="num">{formatPercent(p.engagementRate)}</td>
                      <td className="num">{formatNumber(p.views)}</td>
                      <td className="num">{Math.round(p.virality * 100)}%</td>
                      <td>{p.feasible ? <CircleCheck size={14} className="text-pos" /> : <CircleX size={14} className="muted" />}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'sentiment' && (
        <div className="section" style={{ marginTop: 16, animation: 'fadeUp var(--base) both' }}>
          <div className="split">
            <div className="card">
              <div className="card-title"><BrainCircuit size={16} /> تفصيل المشاعر — 10 أبعاد</div>
              <EmotionBars emotions={sentiment.emotions} hideZero />
              <div className="insight-box" style={{ marginTop: 14 }}>
                <Sparkles size={15} />
                <span>{sentiment.summary}</span>
              </div>
              {sentiment.toneSuggestion && (
                <div className="insight-box pos" style={{ marginTop: 8 }}>
                  <Lightbulb size={15} />
                  <span>اقتراح النبرة: {sentiment.toneSuggestion}</span>
                </div>
              )}
            </div>
            <div className="col" style={{ gap: 18 }}>
              <div className="card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <div className="card-title" style={{ alignSelf: 'stretch' }}><Target size={16} /> خريطة المشاعر</div>
                <EmotionRadar data={sentiment.emotions.slice(0, 6).map((e) => ({ label: emotionName(e.label), score: e.score }))} />
                <div className="row wrap" style={{ gap: 6, justifyContent: 'center' }}>
                  <span className="badge badge-muted">ثقة {Math.round(sentiment.confidence * 100)}%</span>
                  <span className="badge badge-muted">شدة {Math.round(sentiment.intensity * 100)}%</span>
                  <span className="badge badge-muted">إيموجي {prediction.features.emojiCount}</span>
                </div>
              </div>
              <div className="card">
                <div className="card-title"><Heart size={16} /> كلمات ذات شحنة عاطفية</div>
                <div className="col" style={{ gap: 10 }}>
                  <div>
                    <span className="tiny muted" style={{ display: 'block', marginBottom: 5 }}>إيجابية</span>
                    <div className="row wrap" style={{ gap: 5 }}>
                      {sentiment.positiveHits.length ? sentiment.positiveHits.map((w) => <span key={w} className="badge badge-pos">{w}</span>) : <span className="tiny muted">لا توجد</span>}
                    </div>
                  </div>
                  <div>
                    <span className="tiny muted" style={{ display: 'block', marginBottom: 5 }}>سلبية</span>
                    <div className="row wrap" style={{ gap: 5 }}>
                      {sentiment.negativeHits.length ? sentiment.negativeHits.map((w) => <span key={w} className="badge badge-neg">{w}</span>) : <span className="tiny muted">لا توجد</span>}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'recommendations' && (
        <div className="section" style={{ marginTop: 16, animation: 'fadeUp var(--base) both' }}>
          <div className="row-between" style={{ marginBottom: 14 }}>
            <div>
              <h2 className="section-title"><ListChecks size={18} /> توصيات قابلة للتنفيذ</h2>
              <p className="tiny muted" style={{ marginTop: 3 }}>{bundle.recommendations.length} توصية — مرتبة بالأثر والحراجة.</p>
            </div>
            <span className="badge badge-accent"><Gauge size={11} /> جاهزية {bundle.priorityScore}%</span>
          </div>
          <div className="split">
            <div className="rec-list">
              {[...bundle.recommendations].sort((a, b) => {
                const order = { critical: 0, high: 1, medium: 2, low: 3 };
                return order[a.priority] - order[b.priority];
              }).map((r) => {
                const Icon = REC_CATEGORY_ICON[r.category] ?? Lightbulb;
                return (
                  <div key={r.id} className={`rec ${r.priority}`}>
                    <div className="rec-icon"><Icon size={16} /></div>
                    <div className="rec-body">
                      <div className="rec-title">
                        <b>{r.title}</b>
                        <span className={`badge ${r.priority === 'critical' ? 'badge-neg' : r.priority === 'high' ? 'badge-warn' : r.priority === 'medium' ? 'badge-info' : 'badge-muted'}`} style={{ fontSize: '.66rem' }}>{PRIORITY_LABEL[r.priority]}</span>
                      </div>
                      <p className="rec-detail">{r.detail}</p>
                      <span className="rec-impact"><TrendingUp size={11} /> {r.impact}</span>
                      {r.id === 'hook' && captionVariants.length > 0 && (
                        <div className="rec-actions">
                          <span className="tiny muted">جرّب: </span>
                          <button className="btn btn-outline btn-sm" onClick={() => copy(captionVariants[0] ?? '', 'v0')} type="button">
                            {copied === 'v0' ? <Check size={11} /> : <Copy size={11} />} وصف بديل
                          </button>
                        </div>
                      )}
                      {r.id === 'cta' && (
                        <div className="rec-actions">
                          {['ما رأيك؟ اكتب في التعليقات 👇', 'احفظ المنشور للرجوع إليه 📌', 'شارك من يحتاج هذا 🤝'].map((c) => (
                            <button key={c} className="chip" onClick={() => copy(entry.caption + '\n\n' + c, c)} type="button" style={{ fontSize: '.74rem' }}>{c}</button>
                          ))}
                        </div>
                      )}
                      {r.id === 'hashtags' && (
                        <div className="rec-actions">
                          <button className="chip" onClick={() => copy(entry.caption + '\n\n' + hashtagPack.join(' '), 'tagpack')} type="button">
                            {copied === 'tagpack' ? <Check size={11} /> : <Copy size={11} />} أضف حزمة {hashtagPack.length} هاشتاقات
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="col" style={{ gap: 18 }}>
              <div className="card">
                <div className="card-title"><Hash size={16} /> حزمة الهاشتاقات</div>
                <div className="row wrap" style={{ gap: 6 }}>
                  {hashtagPack.map((h) => <span key={h} className="badge badge-muted">{h}</span>)}
                </div>
                <button className="btn btn-outline btn-sm" style={{ marginTop: 12 }} onClick={() => copy(hashtagPack.join(' '), 'alltags')} type="button">
                  {copied === 'alltags' ? <Check size={12} /> : <Copy size={12} />} نسخ الكل
                </button>
              </div>
              {captionVariants.length > 0 && (
                <div className="card">
                  <div className="card-title"><FileDown size={16} /> نسخ الوصف البديلة</div>
                  <div className="col" style={{ gap: 10 }}>
                    {captionVariants.map((v, i) => (
                      <div key={i} className="ai-suggestion">
                        <p className="small">{v}</p>
                        <button className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => copy(v, 'cap' + i)} type="button">
                          {copied === 'cap' + i ? <Check size={12} /> : <Copy size={12} />} نسخ
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <div className="card">
                <div className="card-title"><ShieldCheck size={16} /> الخصوصية</div>
                <p className="tiny muted" style={{ lineHeight: 1.8 }}>
                  نتج هذا التقرير بالكامل في جهازك. لا يُرسل إلى أي خدمة خارجية. إن استخدمت المساعد الذكي
                  (Pollinations أو النموذج المحلي) فقد أرسلت النص فقط حسب إعداداتك.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'plan' && (
        <div className="section" style={{ marginTop: 16, animation: 'fadeUp var(--base) both' }}>
          <div className="split">
            <div className="card col" style={{ gap: 16 }}>
              <div className="card-title" style={{ marginBottom: 0 }}><Clock size={16} /> خطة النشر</div>
              <div className="steps" style={{ gap: 8 }}>
                <span className="step-dot done">1</span><span>حسّن المحتوى</span><span className="muted">←</span>
                <span className="step-dot done">2</span><span>راجع التوقع</span><span className="muted">←</span>
                <span className="step-dot">3</span><span>انشر في الوقت</span><span className="muted">←</span>
                <span className="step-dot">4</span><span>سجّل النتائج</span>
              </div>
              <div className="divider-label">تسلسل النشر</div>
              <div className="col" style={{ gap: 10 }}>
                {[bundle.plan.bestPlatform, ...bundle.plan.crossPost].filter(Boolean).map((pid, idx) => {
                  if (!pid) return null;
                  const p = PLATFORM_MAP[pid];
                  const f = prediction.platforms.find((x) => x.platformId === pid);
                  return (
                    <div key={pid + idx} className="card-flat" style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 12 }}>
                      <span className="num tiny muted" style={{ width: 16 }}>{idx + 1}</span>
                      <div className="platform-icon" style={{ width: 30, height: 30, background: p.gradient, border: 'none', borderRadius: 8 }}>
                        <PlatformIcon id={pid} size={15} color="#fff" />
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <b style={{ fontSize: '.86rem' }}>{p.nameAr}</b>
                        <div className="tiny muted">{p.strengthsAr[0]}</div>
                      </div>
                      <div className="col" style={{ gap: 0, alignItems: 'flex-end' }}>
                        <span className="hour-pill"><Clock size={10} /> {p.bestHours[0]}:00</span>
                        <span className="num tiny" style={{ color: f && f.score >= 60 ? 'var(--pos)' : 'var(--warn)' }}>{f?.score ?? '—'}/100</span>
                      </div>
                    </div>
                  );
                })}
              </div>
              {bundle.plan.avoid.length > 0 && (
                <>
                  <div className="divider-label">منصات يُفضّل تأجيلها</div>
                  <div className="row wrap" style={{ gap: 6 }}>
                    {bundle.plan.avoid.map((pid) => (
                      <span key={pid} className="chip chip-static" style={{ opacity: 0.65 }}>{PLATFORM_MAP[pid].nameAr}</span>
                    ))}
                  </div>
                </>
              )}
            </div>
            <div className="col" style={{ gap: 18 }}>
              <div className="card">
                <div className="card-title"><Clock size={16} /> ساعات الذروة</div>
                <div className="col" style={{ gap: 4 }}>
                  {prediction.platforms.filter((p) => p.feasible).slice(0, 5).map((p) => (
                    <div key={p.platformId} className="row-between" style={{ padding: '5px 0', borderBottom: '1px dashed var(--line)', fontSize: '.82rem' }}>
                      <span className="row" style={{ gap: 6 }}><PlatformIcon id={p.platformId} size={13} /> {PLATFORM_MAP[p.platformId].nameAr}</span>
                      <span className="num tiny muted">{p.bestHours.slice(0, 3).map((h) => `${h}:00`).join(' · ')}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="card">
                <div className="card-title"><ShieldCheck size={16} /> تذكير قانوني</div>
                <p className="tiny muted" style={{ lineHeight: 1.8 }}>
                  التوقعات تعليمية وتقديرية. الأداء الفعلي يتأثر بالخوارزميات والإعلانات والتوقيت والتفاعل الأولي،
                  ولا يمكن لأي أداة ضمان النتيجة. استخدم التقرير كدليل قرار لا كوعد.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** تقدير تقديري بسيط لأثر تنفيذ التوصيات عالية الأولوية */
function estimateLift(prediction: ReturnType<typeof runFullAnalysis>['prediction']): number {
  const f = prediction.features;
  let lift = 0;
  if (f.hookStrength < 0.8) lift += (0.8 - f.hookStrength) * 42;
  if (f.ctaStrength < 0.6) lift += (0.6 - f.ctaStrength) * 32;
  if (f.visualScore < 0.7) lift += (0.7 - f.visualScore) * 22;
  if (f.hashtagCount === 0) lift += 7;
  return Math.max(3, Math.min(45, Math.round(lift)));
}

function StatCard({ icon: Icon, label, value, sub, tone }: { icon: typeof Eye; label: string; value: string; sub: string; tone: 'brand' | 'info' | 'accent' | 'muted' }) {
  const tones: Record<string, string> = { brand: 'var(--brand)', info: 'var(--info)', accent: 'var(--accent)', muted: 'var(--text-dim)' };
  return (
    <div className="kpi">
      <span className="kpi-label"><Icon size={13} /> {label}</span>
      <span className="kpi-value" style={{ color: tones[tone] }}>{value}</span>
      <span className="kpi-delta flat">{sub}</span>
    </div>
  );
}

function MiniCard({ title, icon: Icon, value }: { title: string; icon: typeof Eye; value: number }) {
  const pct = Math.round(value * 100);
  const tone = pct >= 70 ? 'var(--pos)' : pct >= 50 ? 'var(--warn)' : 'var(--neg)';
  return (
    <div className="card-flat col" style={{ gap: 8 }}>
      <span className="tiny muted row" style={{ gap: 5 }}><Icon size={12} /> {title}</span>
      <div className="row-between">
        <b className="num" style={{ fontSize: '1.25rem', color: tone }}>{pct}</b>
        <span className="tiny muted">/100</span>
      </div>
      <div className="bar thin"><i style={{ width: `${pct}%`, background: tone }} /></div>
    </div>
  );
}

function Reason({ icon: Icon, good, text }: { icon: typeof Eye; good: boolean; text: string }) {
  return (
    <div className="row" style={{ gap: 8, alignItems: 'flex-start', fontSize: '.84rem', lineHeight: 1.6 }}>
      <Icon size={15} style={{ color: good ? 'var(--pos)' : 'var(--warn)', flexShrink: 0, marginTop: 2 }} />
      <span className="dim">{text}</span>
    </div>
  );
}
