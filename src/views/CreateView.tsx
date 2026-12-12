import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft, CircleCheck, Clock, Copy, FileText, Gauge, Lightbulb, LoaderCircle, RotateCcw, Save,
  Sparkles, Target, WandSparkles, Zap, Hash, MousePointerClick, Info, CircleExclamationPoint, Trash2,
} from 'lucide-react';
import { useApp } from '../state/context';
import { MediaUploader } from '../components/MediaUploader';
import { LivePreview } from '../components/LivePreview';
import { AIPanel } from '../components/AIPanel';
import { categoryLabel } from './HomeView';
import { CategoryIcon } from '../components/CategoryIcon';
import { CATEGORY_ORDER, SAMPLE_IDEAS, type Category } from '../core/constants';
import { useAnalysis } from '../state/useAnalysis';
import { predict } from '../core/predictor';
import { analyzeSentiment } from '../core/sentiment';
import { classifyContent } from '../core/heuristics';
import { suggestCTAs, suggestHashtags, suggestHooks } from '../core/heuristics';
import type { Draft, Goal, HistoryEntry, MediaMeta } from '../state/types';
import type { AIEnhancement, AIEnhancementInput } from '../ai/types';
import type { PlatformId } from '../core/platforms';
import { clamp } from '../core/util';
import { buildHashtagPack } from '../core/recommend';

const GOALS: Array<{ id: Goal; label: string; icon: typeof Target; desc: string }> = [
  { id: 'reach', label: 'وصول واسع', icon: Gauge, desc: 'أكبر عدد مشاهدات' },
  { id: 'engagement', label: 'تفاعل', icon: MousePointerClick, desc: 'لايكات وتعليقات' },
  { id: 'followers', label: 'متابعون', icon: Target, desc: 'بناء جمهور' },
  { id: 'sales', label: 'مبيعات', icon: Zap, desc: 'تحويل وزوار' },
];

const MAX_CAPTION = 2200;
const MAX_TITLE = 150;

export function CreateView() {
  const { draft, setDraft, profile, history, navigate, addHistory, notify } = useApp();
  const [title, setTitle] = useState(draft?.title ?? '');
  const [caption, setCaption] = useState(draft?.caption ?? '');
  const [category, setCategory] = useState<Category | 'auto'>(draft?.category ?? 'auto');
  const [goal, setGoal] = useState<Goal>(draft?.goal ?? profile.goal);
  const [media, setMedia] = useState<MediaMeta | null>(draft?.media ?? null);
  const [aiResult, setAiResult] = useState<AIEnhancement | null>(draft?.ai ?? null);
  const [showErrors, setShowErrors] = useState(false);
  const { state: analysisState, analyze } = useAnalysis(history, profile);
  const copyTimer = useRef<number | null>(null);
  const [copied, setCopied] = useState('');

  // حفظ المسودّة
  useEffect(() => {
    const t = window.setTimeout(() => {
      if (!title && !caption && !media) return;
      const d: Draft = {
        id: draft?.id ?? `draft-${Date.now()}`,
        createdAt: draft?.createdAt ?? new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        title, caption, category: category === 'auto' ? classification.category : category, goal, media, ai: aiResult,
      };
      setDraft(d);
    }, 600);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, caption, category, goal, media, aiResult]);

  const classification = useMemo(() => {
    const visual = media?.frames ? { warmth: media.frames.warmth, brightness: media.frames.brightness, saturation: media.frames.saturation } : undefined;
    return classifyContent(title, caption, { visual });
  }, [title, caption, media]);

  // التحليل التلقائي المُؤجّل
  useEffect(() => {
    if (title.trim().length < 3 && caption.trim().length < 10) return;
    const t = window.setTimeout(() => {
      analyze({ title, caption, category, goal, media });
    }, 550);
    return () => window.clearTimeout(t);
  }, [title, caption, category, goal, media, analyze]);

  const prediction = analysisState.status === 'ready' ? analysisState.result.prediction : null;
  const sentiment = analysisState.status === 'ready' ? analysisState.result.sentiment : null;

  const titleError = title.trim().length === 0 && showErrors ? 'العنوان مطلوب لفهم المحتوى' : '';
  const captionError = caption.trim().length < 10 && showErrors ? 'اكتب 10 أحرف على الأقل لوصف دقيق' : '';

  const sample = SAMPLE_IDEAS[category === 'auto' ? classification.category : category];

  const loadSample = () => {
    setTitle(sample.title);
    setCaption(sample.caption);
    setShowErrors(false);
    setAiResult(null);
  };

  const copyToClipboard = async (text: string, name: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(name);
      if (copyTimer.current) window.clearTimeout(copyTimer.current);
      copyTimer.current = window.setTimeout(() => setCopied(''), 1600);
      notify('نُسخ إلى الحافظة', 'success');
    } catch {
      notify('تعذر النسخ — حدد النص يدوياً', 'error');
    }
  };

  const aiInput: AIEnhancementInput = useMemo(() => {
    const base = prediction ?? predict({ title, caption, category: category === 'auto' ? classification.category : category, goal, media: media ? { type: media.kind, duration: media.duration, frames: media.frames } : { type: 'none' } });
    const s = sentiment ?? analyzeSentiment(`${title} ${caption}`);
    return {
      title,
      caption,
      category: category === 'auto' ? classification.category : category,
      goal,
      platform: base.bestPlatforms[0] ?? null,
      metrics: {
        hook: base.features.hookStrength,
        clarity: base.features.clarity,
        cta: base.features.ctaStrength,
        emotion: base.features.emotionalIntensity,
        sentimentLabel: s.label,
        sentimentScore: s.score,
      },
      topPlatforms: base.bestPlatforms,
    };
  }, [prediction, sentiment, title, caption, category, goal, media, classification.category]);

  const goResults = useCallback(() => {
    if (!title.trim() && !caption.trim()) {
      setShowErrors(true);
      notify('اكتب عنواناً أو وصفاً أولاً', 'error');
      return;
    }
    if (!prediction) {
      notify('جارٍ التحليل… انتظر لحظة', 'info');
      return;
    }
    const entry: HistoryEntry = {
      id: `h-${Date.now()}`,
      createdAt: new Date().toISOString(),
      title: title || 'بدون عنوان',
      caption,
      category: category === 'auto' ? classification.category : category,
      goal,
      mediaKind: media?.kind ?? 'none',
      thumbnail: media?.thumbnail,
      bestPlatforms: prediction.bestPlatforms,
      topScore: Math.max(...prediction.platforms.map((p) => p.score)),
      forecastSummary: prediction.platforms.map((p) => ({
        platformId: p.platformId as PlatformId,
        score: p.score,
        reach: p.reach,
        confidence: p.confidence,
        retention: p.predictedRetention,
        features: {
          hookStrength: prediction.features.hookStrength,
          clarity: prediction.features.clarity,
          emotionalIntensity: prediction.features.emotionalIntensity,
          ctaStrength: prediction.features.ctaStrength,
          visualScore: prediction.features.visualScore,
          durationFit: prediction.features.durationFit,
          novelty: prediction.features.novelty,
          hashtagScore: prediction.features.hashtagScore,
          spamRisk: prediction.features.spamRisk,
          durationSec: media?.duration,
          captionChars: caption.length,
          wordCount: prediction.features.wordCount,
          hashtagCount: prediction.features.hashtagCount,
          mediaKind: media?.kind ?? 'none',
        },
      })),
      sentimentLabel: sentiment?.label ?? 'neutral',
      sentimentScore: sentiment?.score ?? 0,
      actual: null,
      aiUsed: !!aiResult,
    };
    addHistory(entry);
    setDraft(null);
    navigate('results');
  }, [title, caption, prediction, category, classification.category, goal, media, sentiment, aiResult, addHistory, setDraft, navigate, notify]);

  const hookSuggestions = useMemo(() => (title || caption ? suggestHooks(title, caption, 'ar', category === 'auto' ? classification.category : category) : []), [title, caption, category, classification.category]);
  const ctaSuggestions = useMemo(() => suggestCTAs('ar', category === 'auto' ? classification.category : category), [category, classification.category]);
  const tagSuggestions = useMemo(() => {
    if (!title && !caption) return [];
    const cat = category === 'auto' ? classification.category : category;
    const r = analysisState.status === 'ready' ? analysisState.result : null;
    if (r) return buildHashtagPack({ category: cat, caption, title, lang: 'ar' });
    return suggestHashtags(title, caption, 'ar', cat);
  }, [title, caption, category, classification.category, analysisState]);

  return (
    <div className="view">
      <div className="view-header">
        <div className="view-title">
          <div className="eyebrow"><WandSparkles size={14} /> تحليل محلي — قبل النشر</div>
          <h1>حلّل محتواك</h1>
          <p className="view-subtitle">
            أضف عنواناً ووصفاً (ووسائط إن أردت). كل شيء يُحسب داخل متصفحك، ويظهر التوقع مباشرة.
          </p>
        </div>
        <div className="row wrap">
          <button className="btn btn-outline" onClick={loadSample} type="button"><Sparkles size={15} /> مثال جاهز</button>
          <button className="btn btn-primary" onClick={goResults} disabled={!prediction} type="button">
            {analysisState.status === 'running' ? <LoaderCircle size={15} className="spin" /> : <ArrowLeft size={15} />}
            عرض التقرير الكامل
          </button>
        </div>
      </div>

      <div className="create-layout">
        {/* ===================== عمود الإدخال ===================== */}
        <div className="create-col">
          <div className="card col" style={{ gap: 18 }}>
            <div className="card-title" style={{ marginBottom: 0 }}><FileText size={16} /> محتواك</div>

            <div className="field">
              <label className="label" htmlFor="title">
                العنوان أو الهوك الرئيسي <span className="text-neg">*</span>
              </label>
              <input
                id="title"
                className={`input ${titleError ? 'input-error' : ''}`}
                value={title}
                onChange={(e) => setTitle(e.target.value.slice(0, MAX_TITLE))}
                placeholder="مثال: 3 أخطاء في الإعلانات تكلفك مبيعات"
                maxLength={MAX_TITLE}
                aria-invalid={!!titleError}
                aria-describedby={titleError ? 'title-error' : undefined}
              />
              <div className="row-between">
                {titleError ? <span className="error-text" id="title-error"><CircleExclamationPoint size={12} />{titleError}</span> : <span className="hint">يُستخدم في تحليل الهوك والتصنيف التلقائي.</span>}
                <span className={`counter ${title.length >= MAX_TITLE ? 'over' : ''}`}>{title.length}/{MAX_TITLE}</span>
              </div>
            </div>

            <div className="field">
              <label className="label" htmlFor="caption">
                الوصف الكامل <span className="text-neg">*</span>
                <span className="tiny muted" style={{ fontWeight: 400 }}>(يشمل التعليق والهاشتاقات)</span>
              </label>
              <textarea
                id="caption"
                className={`textarea ${captionError ? 'input-error' : ''}`}
                value={caption}
                onChange={(e) => setCaption(e.target.value.slice(0, MAX_CAPTION))}
                placeholder="اكتب التعليق كما ستنشره: النص، الدعوة للتفاعل، الهاشتاقات…"
                rows={6}
                maxLength={MAX_CAPTION}
                aria-invalid={!!captionError}
                aria-describedby={captionError ? 'caption-error' : undefined}
              />
              <div className="row-between">
                {captionError ? <span className="error-text" id="caption-error"><CircleExclamationPoint size={12} />{captionError}</span> : <span className="hint">كلما كان الوصف واقعياً، كان التوقع أدق.</span>}
                <span className={`counter ${caption.length > MAX_CAPTION - 100 ? 'over' : ''}`}>{caption.length}/{MAX_CAPTION}</span>
              </div>
            </div>

            <div className="field">
              <span className="label"><Target size={13} /> التصنيف</span>
              <div className="category-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(84px, 1fr))' }}>
                <button
                  className="category-btn"
                  aria-pressed={category === 'auto'}
                  onClick={() => setCategory('auto')}
                  type="button"
                >
                  <WandSparkles size={16} />
                  تلقائي
                </button>
                {CATEGORY_ORDER.map((c) => {
                  return (
                    <button
                      key={c}
                      className="category-btn"
                      aria-pressed={category === c}
                      onClick={() => setCategory(c)}
                      type="button"
                      data-tip={classification.category === c ? `التحليل المحلي يقترح: ${categoryLabel(c)} (${Math.round(classification.confidence * 100)}%)` : undefined}
                    >
                      {classification.category === c && category !== c && <span className="suggest" aria-label="مقترح تلقائياً" />}
                      <CategoryIcon category={c} size={16} />
                      {categoryLabel(c)}
                    </button>
                  );
                })}
              </div>
              <div className="insight-box" style={{ fontSize: '.78rem' }}>
                <Info size={14} />
                <span>
                  التحليل المحلي يقترح تصنيف <b>{categoryLabel(classification.category)}</b> بثقة {Math.round(classification.confidence * 100)}%
                  {classification.scores.length > 1 && <> — بدائل: {classification.scores.slice(1, 3).map((s) => `${categoryLabel(s.category)} (${s.score}%)`).join('، ')}</>}
                  . يمكنك تغييره يدوياً.
                </span>
              </div>
            </div>

            <div className="field">
              <span className="label"><Gauge size={13} /> هدف النشر</span>
              <div className="segmented" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', width: '100%' }}>
                {GOALS.map((g) => {
                  const Icon = g.icon;
                  return (
                    <button key={g.id} aria-pressed={goal === g.id} onClick={() => setGoal(g.id)} type="button" title={g.desc} style={{ justifyContent: 'center' }}>
                      <Icon size={14} /> {g.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="field">
              <span className="label"><Zap size={13} /> الصورة أو الفيديو <span className="tiny muted" style={{ fontWeight: 400 }}>(اختياري — يزيد دقة التوقع)</span></span>
              <MediaUploader
                media={media}
                onChange={(m) => { setMedia(m); if (m) notify('تمت معالجة الوسائط محلياً', 'success'); }}
                onError={(msg) => notify(msg, 'error')}
              />
            </div>

            <div className="row wrap" style={{ gap: 8, borderTop: '1px solid var(--line)', paddingTop: 14 }}>
              <button className="btn btn-sm btn-outline" onClick={() => { setTitle(''); setCaption(''); setMedia(null); setAiResult(null); setShowErrors(false); }} type="button">
                <RotateCcw size={13} /> تفريغ
              </button>
              <span className="tiny muted row" style={{ gap: 5 }}><Save size={12} /> يُحفظ تلقائياً في جهازك</span>
            </div>
          </div>

          {/* اقتراحات سريعة */}
          {(hookSuggestions.length > 0 || ctaSuggestions.length > 0 || tagSuggestions.length > 0) && (
            <div className="card col" style={{ gap: 16 }}>
              <div className="card-title" style={{ marginBottom: 0 }}><Lightbulb size={16} /> اقتراحات محلية فورية</div>
              {hookSuggestions.length > 0 && (
                <div className="col" style={{ gap: 8 }}>
                  <span className="label"><Sparkles size={12} /> هوكات بديلة</span>
                  {hookSuggestions.slice(0, 3).map((h) => (
                    <div key={h} className="ai-suggestion" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                      <p style={{ flex: 1 }}>{h}</p>
                      <button className="btn btn-ghost btn-sm" onClick={() => setTitle(h.slice(0, MAX_TITLE))} type="button">تطبيق</button>
                    </div>
                  ))}
                </div>
              )}
              <div className="col" style={{ gap: 8 }}>
                <span className="label"><MousePointerClick size={12} /> دعوات للتفاعل</span>
                <div className="row wrap" style={{ gap: 6 }}>
                  {ctaSuggestions.map((c) => (
                    <button key={c} className="chip" onClick={() => setCaption((v) => `${v.trim()}\n\n${c}`.trim())} type="button">
                      + {c}
                    </button>
                  ))}
                </div>
              </div>
              {tagSuggestions.length > 0 && (
                <div className="col" style={{ gap: 8 }}>
                  <span className="label"><Hash size={12} /> هاشتاقات</span>
                  <div className="row wrap" style={{ gap: 6 }}>
                    {tagSuggestions.map((t) => (
                      <button key={t} className="chip" onClick={() => setCaption((v) => `${v.trim()} ${t}`.trim())} type="button" disabled={caption.includes(t)}>
                        {t}
                      </button>
                    ))}
                    <button className="btn btn-ghost btn-sm" onClick={() => copyToClipboard(tagSuggestions.join(' '), 'tags')} type="button">
                      {copied === 'tags' ? <CircleCheck size={12} /> : <Copy size={12} />} نسخ الكل
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          <AIPanel
            input={aiInput}
            result={aiResult}
            onResult={setAiResult}
            onApplyHook={(h) => { setTitle(h.slice(0, MAX_TITLE)); notify('طُبّق الهوك المقترح على العنوان', 'success'); }}
            onApplyCaption={(c) => { setCaption(c.slice(0, MAX_CAPTION)); notify('طُبّق الوصف البديل', 'success'); }}
            onUseCategory={(c) => setCategory(c as Category)}
          />
        </div>

        {/* ===================== عمود المعاينة ===================== */}
        <div className="create-col">
          <LivePreview
            title={title}
            caption={caption}
            mediaKind={media?.kind ?? 'none'}
            prediction={prediction}
            analyzing={analysisState.status === 'running'}
          />

          {analysisState.status === 'ready' && (
            <div className="card col" style={{ gap: 12 }}>
              <div className="row-between">
                <div className="card-title" style={{ marginBottom: 0 }}><Clock size={16} /> أفضل وقت للنشر</div>
                <span className="badge badge-brand">تلقائي</span>
              </div>
              <div className="row wrap" style={{ gap: 8 }}>
                {analysisState.result.recommendations.plan.bestPlatform ? (
                  <>
                    <span className="badge badge-info">
                      {categoryLabel(analysisState.result.category)} — الأفضل الآن
                    </span>
                    <span className="hour-pill"><Clock size={11} /> {analysisState.result.recommendations.plan.bestHour}:00</span>
                    {analysisState.result.recommendations.plan.alternateHours.map((h) => (
                      <span key={h} className="hour-pill">{h}:00</span>
                    ))}
                  </>
                ) : (
                  <span className="tiny muted">ارفع وسائط متوافقة لعرض توصية التوقيت.</span>
                )}
              </div>
              <div className="row wrap" style={{ gap: 12, borderTop: '1px solid var(--line)', paddingTop: 12 }}>
                <MiniStat label="كلمات" value={`${prediction?.features.wordCount ?? 0}`} />
                <MiniStat label="هاشتاقات" value={`${prediction?.features.hashtagCount ?? 0}`} />
                <MiniStat label="إيموجي" value={`${prediction?.features.emojiCount ?? 0}`} />
                <MiniStat label="المشاعر" value={sentiment?.label === 'positive' ? 'إيجابي' : sentiment?.label === 'negative' ? 'سلبي' : sentiment?.label === 'mixed' ? 'مختلط' : 'محايد'} />
              </div>
            </div>
          )}

          {analysisState.status === 'ready' && (
            <div className="card col" style={{ gap: 10 }}>
              <div className="card-title" style={{ marginBottom: 0 }}><Gauge size={16} /> جاهزية التقرير</div>
              {analysisState.result.recommendations.recommendations.slice(0, 3).map((r) => (
                <div key={r.id} className="row" style={{ gap: 9, fontSize: '.82rem' }}>
                  <span style={{ width: 7, height: 7, borderRadius: '50%', background: r.priority === 'critical' ? 'var(--neg)' : r.priority === 'high' ? 'var(--warn)' : 'var(--info)', flexShrink: 0 }} />
                  <span className="grow truncate">{r.title}</span>
                  <span className="tiny muted num">{r.impact.split(' ')[0]}</span>
                </div>
              ))}
              <button className="btn btn-outline btn-sm" onClick={goResults} type="button" style={{ alignSelf: 'flex-start' }}>
                التقرير الكامل <ArrowLeft size={13} />
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="no-print" style={{ marginTop: 18, display: 'flex', justifyContent: 'center', gap: 10 }}>
        <button className="btn btn-ghost btn-sm" onClick={() => { setDraft(null); setTitle(''); setCaption(''); setMedia(null); setAiResult(null); notify('تم مسح المسودة', 'info'); }} type="button">
          <Trash2 size={13} /> حذف المسودة الحالية
        </button>
        <span className="tiny muted" style={{ alignSelf: 'center' }}>
          <MousePointerClick size={11} /> الإحصاءات الأولية من {clamp(profile.postingFrequency * 10, 10, 70)}% دقة تقديرية؛ رفع وسائط يرفعها.
        </span>
      </div>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="col" style={{ gap: 0 }}>
      <span className="tiny muted">{label}</span>
      <b className="num" style={{ fontSize: '.9rem' }}>{value}</b>
    </div>
  );
}
