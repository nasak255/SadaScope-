import { useMemo, useRef, useState } from 'react';
import {
  Activity, Brain, ChartLine, CircleCheck, CircleX, Database, Download, FileUp,
  FlaskConical, Gauge, GraduationCap, Info, Layers, Lightbulb, Lock,
  Plus, RotateCcw, Save, ShieldCheck, SlidersHorizontal, Sparkles, Target, Trash,
  TrendingDown, TrendingUp, Upload, Zap,
} from 'lucide-react';
import { useApp } from '../state/context';
import { PLATFORMS, PLATFORM_MAP, type PlatformId } from '../core/platforms';
import { PlatformIcon } from '../components/PlatformIcon';
import { categoryLabel } from './HomeView';
import {
  trainLocalModel, tuneLearnedModel, evaluateLearning, describeLearned, modelStatus,
  makeManualSample, samplesFromCsvRows, type TrainingSample, type CsvRow,
} from '../core/learning';
import { historyToTrainingSamples } from '../state/analysis';
import { analyzeFeatures, predict } from '../core/predictor';
import { algorithmWeights, topSignals, SIGNAL_MAP, ALGORITHM_AS_OF } from '../core/algorithms';
import { formatNumber } from '../core/util';
import { CATEGORY_ORDER, type Category } from '../core/constants';

const STORE_KEY = 'training-samples';

function loadSamples(): TrainingSample[] {
  try {
    const raw = localStorage.getItem(`sadascope:${STORE_KEY}`);
    return raw ? (JSON.parse(raw) as TrainingSample[]) : [];
  } catch {
    return [];
  }
}

function persistSamples(samples: TrainingSample[]): boolean {
  try {
    localStorage.setItem(`sadascope:${STORE_KEY}`, JSON.stringify(samples));
    return true;
  } catch {
    return false;
  }
}

const CSV_TEMPLATE = `platform,reach,likes,comments,shares,saves,predictedReach,retention,title,date
tiktok,18400,1420,96,210,380,15000,0.61,وصفة سريعة,2026-11-02
instagram,8200,410,38,120,260,9000,0.48,كاروسيل أدوات,2026-11-05
linkedin,21400,620,148,41,96,16000,,منشور تجربة,2026-11-08`;

export function TrainingView() {
  const { history, notify, navigate } = useApp();
  const [manual, setManual] = useState<TrainingSample[]>(() => loadSamples());
  const [tab, setTab] = useState<'model' | 'add' | 'import' | 'eval' | 'platforms'>('model');

  const historySamples = useMemo(() => historyToTrainingSamples(history), [history]);
  const allSamples = useMemo(() => {
    const seen = new Set(manual.map((s) => s.id));
    return [...manual, ...historySamples.filter((s) => !seen.has(s.id))];
  }, [manual, historySamples]);

  const model = useMemo(() => tuneLearnedModel(allSamples), [allSamples]);
  const rawModel = useMemo(() => trainLocalModel(allSamples), [allSamples]);
  const evaluation = useMemo(() => evaluateLearning(allSamples, model), [allSamples, model]);
  const status = modelStatus(model);
  const signals = useMemo(() => describeLearned(model), [model]);

  const saveSample = (s: TrainingSample) => {
    const next = [s, ...manual].slice(0, 500);
    if (!persistSamples(next)) { notify('تعذر الحفظ المحلي — تحقق من مساحة التخزين', 'error'); return; }
    setManual(next);
    notify('أُضيفت العينة — أعيد تدريب النموذج محلياً', 'success');
  };

  const replaceSamples = (list: TrainingSample[]) => {
    if (!persistSamples(list)) { notify('تعذر الحفظ المحلي', 'error'); return; }
    setManual(list);
  };

  const removeSample = (id: string) => {
    replaceSamples(manual.filter((s) => s.id !== id));
    notify('حُذفت العينة', 'info');
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify({ app: 'SadaScope', kind: 'training-samples', exportedAt: new Date().toISOString(), samples: allSamples }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sadascope-training-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 800);
    notify('صُدّرت عينات التدريب', 'success');
  };

  const exported = allSamples.length;
  const gapToReady = Math.max(0, 3 - model.n);

  return (
    <div className="view">
      <div className="view-header">
        <div className="view-title">
          <div className="eyebrow"><Brain size={14} /> تعلّم على محتواك</div>
          <h1>درّب التوقع على بياناتك</h1>
          <p className="view-subtitle">
            كل منصة نروسمها بأوزانها، لكن جمهورك أنت مختلف. هنا نضيف أرقام منشوراتك الحقيقية
            فيتعلم SadaScope — داخل جهازك فقط — ويضبط كل توقع قادم على واقعك.
          </p>
        </div>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <div className="privacy-pill" data-tip="التدريب يحدث داخل المتصفح — لا يُرسل أي رقم لأي خادم">
            <Lock size={12} /> تدريب محلي فقط
          </div>
          <button className="btn btn-outline btn-sm" onClick={exportJson} disabled={exported === 0} type="button">
            <Download size={14} /> تصدير العينات
          </button>
        </div>
      </div>

      {/* ملخص النموذج */}
      <div className="train-hero">
        <div className="train-gauge">
          <div className="train-gauge-ring" style={{ ['--p' as string]: `${Math.round(model.maturity * 100)}` }}>
            <b className="num">{Math.round(model.maturity * 100)}<span>%</span></b>
            <small>نضج النموذج</small>
          </div>
          <div className="col" style={{ gap: 4 }}>
            <span className={`badge ${status.ready ? 'badge-pos' : 'badge-warn'}`} style={{ alignSelf: 'flex-start' }}>{status.labelAr}</span>
            <span className="tiny muted">{status.hintAr}</span>
          </div>
        </div>
        <div className="train-facts">
          <div className="fact">
            <span className="tiny muted row" style={{ gap: 5 }}><Database size={12} /> عينات التعلّم</span>
            <b className="num">{model.n}</b>
            <span className="tiny muted">{historySamples.length} من سجلك · {manual.length} أضفتها</span>
          </div>
          <div className="fact">
            <span className="tiny muted row" style={{ gap: 5 }}><Gauge size={12} /> معامل الوصول</span>
            <b className="num" style={{ color: model.reachFactor >= 1 ? 'var(--pos)' : 'var(--warn)' }}>×{model.reachFactor.toFixed(2)}</b>
            <span className="tiny muted">الفعلي ÷ المتوقع</span>
          </div>
          <div className="fact">
            <span className="tiny muted row" style={{ gap: 5 }}><Target size={12} /> خطأ التوقع</span>
            <b className="num">{evaluation.mape === null ? '—' : `${Math.round(evaluation.mape * 100)}%`}</b>
            <span className="tiny muted">وسطي على بياناتك</span>
          </div>
          <div className="fact">
            <span className="tiny muted row" style={{ gap: 5 }}><Activity size={12} /> ثقة العرض</span>
            <b className="num">+{Math.round(Math.min(42, Math.log1p(model.n) * 13.5))}%</b>
            <span className="tiny muted">أثر على ضيق النطاق</span>
          </div>
        </div>
      </div>

      {gapToReady > 0 && (
        <div className="insight-box warn" style={{ marginTop: 14 }}>
          <Lightbulb size={14} />
          <span>
            تحتاج <b>{gapToReady}</b> {gapToReady === 1 ? 'نتيجة واحدة' : gapToReady === 2 ? 'نتيجتين' : 'ثلاث نتائج'} على الأقل ليبدأ النموذج بتعديل توقعاتك.
            أفضل مصدر: افتح <button className="link-btn" onClick={() => navigate('history')} type="button">سجلك</button> وسجّل أرقام منشورات نُشرت فعلاً.
          </span>
        </div>
      )}

      <div className="segmented" role="tablist" aria-label="أقسام التدريب" style={{ marginTop: 18, flexWrap: 'wrap' }}>
        {([['model', 'ما تعلّمه', Brain], ['add', 'إضافة نتيجة', Plus], ['import', 'استيراد', FileUp], ['eval', 'قِس الدقة', ChartLine], ['platforms', 'أنماط المنصات', Layers]] as const).map(([id, label, Icon]) => (
          <button key={id} role="tab" aria-selected={tab === id} aria-pressed={tab === id} onClick={() => setTab(id)} type="button">
            <Icon size={13} /> {label}
          </button>
        ))}
      </div>

      {tab === 'model' && (
        <ModelTab model={model} signals={signals} manual={manual} onRemove={removeSample}
          historyCount={historySamples.length} evaluation={evaluation} />
      )}
      {tab === 'add' && (
        <AddTab
          onSave={(s) => { saveSample(s); setTab('model'); }}
          suggestions={historySamples.filter((h) => !manual.some((m) => m.id === h.id)).slice(0, 3)}
          notify={notify}
        />
      )}
      {tab === 'import' && (
        <ImportTab onImport={(list) => { replaceSamples([...list, ...manual].slice(0, 500)); setTab('model'); }} notify={notify} />
      )}
      {tab === 'eval' && <EvalTab evaluation={evaluation} rawModel={rawModel} model={model} />}
      {tab === 'platforms' && <PlatformsTab />}

      <div className="card-flat" style={{ marginTop: 20, display: 'flex', gap: 10, alignItems: 'flex-start' }}>
        <ShieldCheck size={16} style={{ color: 'var(--brand)', flexShrink: 0, marginTop: 2 }} />
        <div className="col" style={{ gap: 3 }}>
          <b style={{ fontSize: '.88rem' }}>لماذا هذا التدريب خاص؟</b>
          <span className="tiny muted">
            كل الحسابات دالة نقية داخل متصفحك: لا طلب شبكة، لا خادم، لا حساب، ولا يُصدَّر أي رقم
            إلا إذا نقرت «تصدير» بنفسك. حذف العينات يمحو أثرها فوراً من التوقعات.
          </span>
        </div>
      </div>
    </div>
  );
}

// ============================== تبويب: ما تعلّمه النموذج ==============================

function ModelTab({
  model, signals, manual, onRemove, historyCount, evaluation,
}: {
  model: ReturnType<typeof trainLocalModel>;
  signals: ReturnType<typeof describeLearned>;
  manual: TrainingSample[];
  onRemove: (id: string) => void;
  historyCount: number;
  evaluation: ReturnType<typeof evaluateLearning>;
}) {
  return (
    <div className="stack" style={{ marginTop: 16 }}>
      {signals.length === 0 ? (
        <div className="empty card">
          <Brain size={40} />
          <b>النموذج لم يتعلّم شيئاً بعد</b>
          <span>أضف نتائج 3 منشورات حقيقية (أو سجّلها من سجلك) فيبدأ بتعديل التوقعات على مقاسك.</span>
        </div>
      ) : (
        <div className="grid g2">
          {signals.map((s) => (
            <div className="learn-card" key={s.key}>
              <div className="row-between">
                <b style={{ fontSize: '.86rem' }}>{s.labelAr}</b>
                <span className={`badge ${s.tone === 'pos' ? 'badge-pos' : s.tone === 'neg' ? 'badge-warn' : 'badge-info'}`} style={{ fontSize: '.66rem' }}>
                  {s.tone === 'pos' ? <TrendingUp size={11} /> : s.tone === 'neg' ? <TrendingDown size={11} /> : <Activity size={11} />}
                  {s.factor >= 1 ? '+' : ''}{Math.round((s.factor - 1) * 100)}%
                </span>
              </div>
              <div className="meter-line">
                <i className={`meter-fill ${s.tone === 'neg' ? 'neg' : ''}`} style={{ width: `${Math.min(100, Math.abs(s.factor - 1) * 220)}%` }} />
              </div>
              <span className="tiny muted" style={{ lineHeight: 1.6 }}>{s.detailAr}</span>
              <span className="tiny" style={{ color: 'var(--text-mute)', opacity: 0.7 }}>على {s.n} عينة</span>
            </div>
          ))}
        </div>
      )}

      {signals.length > 0 && (
        <div className="card-flat">
          <div className="divider-label"><Sparkles size={12} /> ما يستطيع النموذج فعله الآن</div>
          <div className="col" style={{ gap: 7, marginTop: 8 }}>
            <span className="tiny row" style={{ gap: 6 }}><CircleCheck size={12} className="text-pos" /> يضبط الوصول المتوقع لكل منصة بمعاملها الخاص.</span>
            <span className="tiny row" style={{ gap: 6 }}><CircleCheck size={12} className="text-pos" /> يعيد توزيع اللايك/التعليق/المشاركة/الحفظ على بصمة جمهورك.</span>
            <span className="tiny row" style={{ gap: 6 }}><CircleCheck size={12} className="text-pos" /> يقيس خطأه الحقيقي ويضيّق فترة الثقة بناءً عليه.</span>
            <span className="tiny row" style={{ gap: 6 }}><CircleX size={12} className="text-warn" /> لا يعرف ترند اللحظة ولا سلوك المشاهد الجديد خارج بياناتك.</span>
            {evaluation.improvement !== null && (
              <span className="tiny row" style={{ gap: 6 }}>
                <Zap size={12} className="text-brand" />
                تحسّن فعلي على تاريخك: <b className={evaluation.improvement >= 0 ? 'text-pos' : 'text-warn'}>{Math.round(evaluation.improvement * 100)}%</b> أقل خطأ من التوقع بلا تعلّم.
              </span>
            )}
          </div>
        </div>
      )}

      {manual.length > 0 && (
        <div className="card">
          <div className="row-between" style={{ marginBottom: 10 }}>
            <b className="row" style={{ gap: 6 }}><Database size={14} /> عينات أضفتها يدوياً ({manual.length})</b>
            {historyCount > 0 && <span className="tiny muted">{historyCount} إضافية من سجلك تلقائياً</span>}
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr><th>المنصة</th><th>الوصول الفعلي</th><th>المتوقع</th><th>الفرق</th><th>التفاعل</th><th aria-label="إجراء" /></tr>
              </thead>
              <tbody>
                {manual.slice(0, 12).map((s) => {
                  const diff = (s.actual.reach - s.predicted.reach) / Math.max(1, s.predicted.reach);
                  return (
                    <tr key={s.id}>
                      <td>
                        <span className="row" style={{ gap: 6 }}>
                          <PlatformIcon id={s.platformId} size={13} color={PLATFORM_MAP[s.platformId].color} />
                          <span className="tiny">{PLATFORM_MAP[s.platformId].nameAr}</span>
                        </span>
                      </td>
                      <td className="num">{formatNumber(s.actual.reach)}</td>
                      <td className="num muted">{formatNumber(s.predicted.reach)}</td>
                      <td className={`num ${diff >= 0 ? 'text-pos' : 'text-warn'}`}>{diff >= 0 ? '+' : ''}{Math.round(diff * 100)}%</td>
                      <td className="num">{formatNumber(s.actual.likes + s.actual.comments + s.actual.shares + s.actual.saves)}</td>
                      <td>
                        <button className="btn btn-ghost btn-icon btn-sm" onClick={() => onRemove(s.id)} aria-label="حذف العينة" type="button" title="حذف">
                          <Trash size={13} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {manual.length > 12 && <span className="tiny muted">تُعرض 12 من {manual.length}. كلها داخلة في التدريب.</span>}
        </div>
      )}
      <span className="tiny muted" style={{ textAlign: 'center' }}>
        المعاملات محصورة بين 0.45 و2.2 — منشور شاذّ لا يقلب كل توقعاتك. الحساب يعيد الضبط تلقائياً ({model.n} عينة).
      </span>
    </div>
  );
}

// ============================== تبويب: إضافة نتيجة ==============================

function AddTab({ onSave, suggestions, notify }: {
  onSave: (s: TrainingSample) => void;
  suggestions: TrainingSample[];
  notify: (m: string, t?: 'success' | 'error' | 'info') => void;
}) {
  const [platform, setPlatform] = useState<PlatformId>('tiktok');
  const [reach, setReach] = useState('');
  const [likes, setLikes] = useState('');
  const [comments, setComments] = useState('');
  const [shares, setShares] = useState('');
  const [saves, setSaves] = useState('');
  const [predicted, setPredicted] = useState('');
  const [retention, setRetention] = useState('');
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [category, setCategory] = useState<Category>('marketing');
  const [mediaKind, setMediaKind] = useState<'video' | 'image' | 'text'>('video');
  const [duration, setDuration] = useState('');
  const [error, setError] = useState('');

  const preview = useMemo(() => {
    if (!title.trim() && !caption.trim()) return null;
    try {
      const f = analyzeFeatures({
        title, caption, category, goal: 'reach',
        media: { type: mediaKind, duration: duration ? Number(duration) : undefined },
      });
      const p = predict({ title, caption, category, goal: 'reach', media: { type: mediaKind, duration: duration ? Number(duration) : undefined }, followers: { [platform]: 0 } });
      const pf = p.platforms.find((x) => x.platformId === platform);
      return { features: f, predictedReach: pf?.reach ?? 0, retention: f.signals.predictedRetentionPct };
    } catch {
      return null;
    }
  }, [title, caption, category, mediaKind, duration, platform]);

  const submit = () => {
    setError('');
    const r = Number(reach);
    if (!Number.isFinite(r) || r <= 0) { setError('أدخل عدد مشاهدات/وصول أكبر من صفر'); return; }
    const total = Number(likes || 0) + Number(comments || 0) + Number(shares || 0) + Number(saves || 0);
    if (total === 0) { setError('أدخل تفاعلاً واحداً على الأقل (لايك/تعليق/مشاركة/حفظ) ليتعلم النموذج'); return; }
    const ret = retention ? Number(retention) : undefined;
    if (ret !== undefined && (ret < 0 || ret > 100)) { setError('نسبة الإكمال بين 0 و100'); return; }
    const sample = makeManualSample({
      platformId: platform,
      reach: r,
      likes: Number(likes || 0),
      comments: Number(comments || 0),
      shares: Number(shares || 0),
      saves: Number(saves || 0),
      retention: ret !== undefined ? ret / 100 : undefined,
      predictedReach: predicted ? Number(predicted) : preview?.predictedReach,
      features: preview ? {
        hookStrength: preview.features.hookStrength,
        clarity: preview.features.clarity,
        emotionalIntensity: preview.features.emotionalIntensity,
        ctaStrength: preview.features.ctaStrength,
        visualScore: preview.features.visualScore,
        durationFit: preview.features.durationFit,
        novelty: preview.features.novelty,
        hashtagScore: preview.features.hashtagScore,
        spamRisk: preview.features.spamRisk,
        durationSec: duration ? Number(duration) : undefined,
        captionChars: caption.length,
        wordCount: preview.features.wordCount,
        hashtagCount: preview.features.hashtagCount,
        mediaKind,
      } : undefined,
      category,
      note: title,
    });
    onSave(sample);
  };

  return (
    <div className="stack" style={{ marginTop: 16 }}>
      <div className="insight-box">
        <Info size={14} />
        <span>
          هل السجل فارغ؟ ابدأ من منشور واحد منشور فعلاً: افتح تحليله العادي في «سجلي» ثم سجّل الأرقام هناك —
          أو املأ الجدول هنا مباشرة، حتى لو لم يُحلَّل المحتوى داخل SadaScope.
        </span>
      </div>

      <div className="split">
        <div className="card col" style={{ gap: 14 }}>
          <div className="divider-label"><Plus size={12} /> تفاصيل المنشور</div>
          <div className="field">
            <label className="label" htmlFor="train-platform">المنصة</label>
            <select id="train-platform" className="select" value={platform} onChange={(e) => setPlatform(e.target.value as PlatformId)}>
              {PLATFORMS.map((p) => <option key={p.id} value={p.id}>{p.nameAr}</option>)}
            </select>
          </div>
          <div className="field">
            <label className="label" htmlFor="train-title">عنوان المحتوى (اختياري لكن يحسّن الدقة)</label>
            <input id="train-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="مثال: 3 أخطاء في الإعلانات" />
          </div>
          <div className="field">
            <label className="label" htmlFor="train-caption">الوصف المستخدم فعلاً</label>
            <textarea id="train-caption" className="textarea" style={{ minHeight: 90 }} value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="انسخ الوصف الذي نشرته — كي تتعلم الميزات الحقيقية بجانب الأرقام" />
          </div>
          <div className="grid g2">
            <div className="field">
              <label className="label" htmlFor="train-kind">نوع الوسيط</label>
              <select id="train-kind" className="select" value={mediaKind} onChange={(e) => setMediaKind(e.target.value as 'video' | 'image' | 'text')}>
                <option value="video">فيديو</option>
                <option value="image">صورة / كاروسيل</option>
                <option value="text">نص</option>
              </select>
            </div>
            <div className="field">
              <label className="label" htmlFor="train-duration">المدة (ثانية)</label>
              <input id="train-duration" className="input" inputMode="numeric" value={duration} onChange={(e) => setDuration(e.target.value.replace(/\D/g, ''))} placeholder="30" disabled={mediaKind !== 'video'} />
            </div>
          </div>
          <div className="field">
            <label className="label" htmlFor="train-cat">التصنيف</label>
            <select id="train-cat" className="select" value={category} onChange={(e) => setCategory(e.target.value as Category)}>
              {CATEGORY_ORDER.map((c) => <option key={c} value={c}>{categoryLabel(c)}</option>)}
            </select>
          </div>
        </div>

        <div className="card col" style={{ gap: 14 }}>
          <div className="divider-label"><ChartLine size={12} /> الأرقام من لوحة المنصة</div>
          <div className="field">
            <label className="label" htmlFor="train-reach">الوصول / المشاهدات *</label>
            <input id="train-reach" className="input" inputMode="numeric" value={reach} onChange={(e) => setReach(e.target.value.replace(/\D/g, ''))} placeholder="18400" />
          </div>
          <div className="grid g2">
            {[
              ['likes', 'لايكات', likes, setLikes],
              ['comments', 'تعليقات', comments, setComments],
              ['shares', 'مشاركات', shares, setShares],
              ['saves', 'حفظ', saves, setSaves],
            ].map(([id, label, val, set]) => (
              <div className="field" key={id as string}>
                <label className="label" htmlFor={`train-${id}`}>{label as string}</label>
                <input id={`train-${id}`} className="input" inputMode="numeric" value={val as string} onChange={(e) => (set as (v: string) => void)((e.target as HTMLInputElement).value.replace(/\D/g, ''))} placeholder="0" />
              </div>
            ))}
          </div>
          <div className="grid g2">
            <div className="field">
              <label className="label" htmlFor="train-retention">إكمال المشاهدة %</label>
              <input id="train-retention" className="input" inputMode="numeric" value={retention} onChange={(e) => setRetention(e.target.value.replace(/\D/g, '').slice(0, 3))} placeholder="61" />
            </div>
            <div className="field">
              <label className="label" htmlFor="train-predicted">توقع SadaScope السابق</label>
              <input id="train-predicted" className="input" inputMode="numeric" value={predicted} onChange={(e) => setPredicted(e.target.value.replace(/\D/g, ''))} placeholder={preview ? String(preview.predictedReach) : 'اختياري'} />
            </div>
          </div>
          {preview && (
            <div className="insight-box" style={{ padding: 10 }}>
              <Sparkles size={13} />
              <span className="tiny">
                التوقع الحالي لهذا المحتوى: <b className="num">{formatNumber(preview.predictedReach)}</b> ·
                إكمال متوقع <b className="num">{preview.retention}%</b>.
                {predicted ? '' : ' اترك «التوقع السابق» فارغاً لاستخدام هذا الرقم تلقائياً.'}
              </span>
            </div>
          )}
          {error && <span className="error-text">{error}</span>}
          <button className="btn btn-primary btn-block" onClick={submit} type="button">
            <Save size={15} /> احفظ العينة ودرّب
          </button>
        </div>
      </div>

      {suggestions.length > 0 && (
        <div className="card-flat">
          <div className="divider-label"><Lightbulb size={12} /> لديك تحليلات تنتظر أرقامها</div>
          <div className="col" style={{ gap: 8, marginTop: 8 }}>
            {suggestions.map((s) => (
              <div className="row-between tiny" key={s.id} style={{ gap: 10, flexWrap: 'wrap' }}>
                <span className="row" style={{ gap: 6, minWidth: 0 }}>
                  <PlatformIcon id={s.platformId} size={13} color={PLATFORM_MAP[s.platformId].color} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.note || 'تحليل بلا عنوان'}</span>
                </span>
                <button className="btn btn-ghost btn-sm" type="button"
                  onClick={() => { setPlatform(s.platformId); setTitle(s.note ?? ''); setMediaKind((s.features.mediaKind === 'none' ? 'text' : s.features.mediaKind) as 'video' | 'image' | 'text'); notify('عُبّئ النموذج — أكمل الأرقام', 'info'); }}>
                  استخدم هذه
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================== تبويب: الاستيراد ==============================

function ImportTab({ onImport, notify }: { onImport: (list: TrainingSample[]) => void; notify: (m: string, t?: 'success' | 'error' | 'info') => void }) {
  const [text, setText] = useState('');
  const [previewRows, setPreviewRows] = useState<TrainingSample[]>([]);
  const [fileName, setFileName] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  const parse = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) { setPreviewRows([]); return; }
    try {
      if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
        const json = JSON.parse(trimmed);
        const list = Array.isArray(json) ? json : [json];
        const samples: TrainingSample[] = list.map((x: Partial<TrainingSample>) => makeManualSample({
          platformId: x.platformId ?? 'instagram',
          reach: Number(x.actual?.reach ?? 0),
          likes: Number(x.actual?.likes ?? 0),
          comments: Number(x.actual?.comments ?? 0),
          shares: Number(x.actual?.shares ?? 0),
          saves: Number(x.actual?.saves ?? 0),
          retention: x.actual?.retention,
          predictedReach: Number(x.predicted?.reach) || undefined,
          category: x.category,
          note: x.note,
          createdAt: x.createdAt,
        })).filter((s) => s.actual.reach > 0);
        setPreviewRows(samples);
        return;
      }
      const lines = trimmed.split(/\r?\n/).filter((l) => l.trim());
      if (lines.length < 2) { setPreviewRows([]); return; }
      const head = lines[0].split(/[,;\t]/).map((h) => h.trim().toLowerCase());
      const idx = (names: string[]) => head.findIndex((h) => names.includes(h));
      const iPlatform = idx(['platform', 'platformid', 'منصة']);
      const iReach = idx(['reach', 'views', 'وصول', 'مشاهدات']);
      const iLikes = idx(['likes', 'لايكات']);
      const iComments = idx(['comments', 'تعليقات']);
      const iShares = idx(['shares', 'مشاركات']);
      const iSaves = idx(['saves', 'حفظ']);
      const iPredict = idx(['predictedreach', 'predicted', 'متوقع']);
      const iRetention = idx(['retention', 'completion', 'اكمال']);
      const iTitle = idx(['title', 'note', 'عنوان']);
      const iDate = idx(['date', 'createdat', 'تاريخ']);
      if (iReach < 0) { setPreviewRows([]); return; }
      const rows: Array<CsvRow & { date?: string }> = lines.slice(1).map((line) => {
        const cells = line.split(/[,;\t]/).map((c) => c.trim().replace(/^"|"$/g, ''));
        return {
          platformId: iPlatform >= 0 ? cells[iPlatform] : undefined,
          reach: Number(cells[iReach]),
          likes: iLikes >= 0 ? Number(cells[iLikes]) : 0,
          comments: iComments >= 0 ? Number(cells[iComments]) : 0,
          shares: iShares >= 0 ? Number(cells[iShares]) : 0,
          saves: iSaves >= 0 ? Number(cells[iSaves]) : 0,
          predictedReach: iPredict >= 0 ? Number(cells[iPredict]) || undefined : undefined,
          retention: iRetention >= 0 ? Number(cells[iRetention]) || undefined : undefined,
          title: iTitle >= 0 ? cells[iTitle] : undefined,
          date: iDate >= 0 ? cells[iDate] : undefined,
        };
      });
      setPreviewRows(samplesFromCsvRows(rows));
    } catch {
      setPreviewRows([]);
    }
  };

  const onFile = async (file: File | null) => {
    if (!file) return;
    if (file.size > 2_000_000) { notify('الملف كبير جداً (الحد 2MB)', 'error'); return; }
    const raw = await file.text();
    setFileName(file.name);
    setText(raw);
    parse(raw);
  };

  return (
    <div className="stack" style={{ marginTop: 16 }}>
      <div className="insight-box">
        <FileUp size={14} />
        <span>استورد ملف CSV من أي لوحة تحليلات. نتعرف تلقائياً على أعمدة <b>reach/views</b> و<b>likes</b>… ونتجاهل غير الصالح.</span>
      </div>

      <div
        className="drop-zone"
        onDragOver={(e) => { e.preventDefault(); }}
        onDrop={(e) => { e.preventDefault(); void onFile(e.dataTransfer.files?.[0] ?? null); }}
      >
        <Upload size={22} />
        <b>اسحب ملف CSV أو JSON هنا</b>
        <span className="tiny muted">أو اختر من جهازك — كل شيء يُقرأ في المتصفح ولا يُرفع لأي خادم.</span>
        <input ref={fileRef} type="file" accept=".csv,.json,text/csv,application/json" style={{ display: 'none' }} aria-label="اختيار ملف بيانات" onChange={(e) => void onFile(e.target.files?.[0] ?? null)} />
        <button className="btn btn-outline btn-sm" onClick={() => fileRef.current?.click()} type="button">اختر ملفاً</button>
        {fileName && <span className="tiny">الملف: {fileName}</span>}
      </div>

      <div className="split split-left">
        <div className="card col" style={{ gap: 10 }}>
          <div className="divider-label"><FlaskConical size={12} /> أو الصق البيانات</div>
          <textarea className="textarea mono" style={{ minHeight: 170, fontSize: '.78rem' }} value={text}
            onChange={(e) => { setText(e.target.value); parse(e.target.value); }}
            placeholder="platform,reach,likes,comments,shares,saves,retention&#10;tiktok,18400,1420,96,210,380,61" aria-label="بيانات CSV أو JSON" />
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <button className="btn btn-ghost btn-sm" onClick={() => { setText(CSV_TEMPLATE); parse(CSV_TEMPLATE); }} type="button">أدرج مثالاً</button>
            <button className="btn btn-ghost btn-sm" onClick={() => { setText(''); setPreviewRows([]); setFileName(''); }} type="button"><RotateCcw size={13} /> مسح</button>
          </div>
        </div>

        <div className="card col" style={{ gap: 10 }}>
          <div className="row-between">
            <b className="row" style={{ gap: 6 }}><Database size={14} /> معاينة ({previewRows.length})</b>
            <button className="btn btn-primary btn-sm" disabled={previewRows.length === 0} type="button"
              onClick={() => { if (previewRows.length) { onImport(previewRows); notify(`أُضيفت ${previewRows.length} عينة`, 'success'); } }}>
              <Save size={13} /> استورد ودرّب
            </button>
          </div>
          {previewRows.length === 0 ? (
            <span className="tiny muted">لا صفوف صالحة بعد. تحتاج عمود وصول ومعه أرقام تفاعل.</span>
          ) : (
            <div className="table-wrap" style={{ maxHeight: 240, overflowY: 'auto' }}>
              <table className="data-table">
                <thead><tr><th>المنصة</th><th>الوصول</th><th>تفاعل</th><th>متوقع</th></tr></thead>
                <tbody>
                  {previewRows.slice(0, 30).map((s) => (
                    <tr key={s.id}>
                      <td className="tiny">{PLATFORM_MAP[s.platformId]?.nameAr ?? s.platformId}</td>
                      <td className="num">{formatNumber(s.actual.reach)}</td>
                      <td className="num">{formatNumber(s.actual.likes + s.actual.comments + s.actual.shares + s.actual.saves)}</td>
                      <td className="num muted">{formatNumber(s.predicted.reach)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {previewRows.length > 0 && (
            <span className="tiny muted">
              إن لم يُذكر «التوقع» نستخدم تقدير SadaScope تلقائياً — دقّته تتحسن كثيراً إن أدخلت توقعاً حقيقياً.
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================== تبويب: قياس الدقة ==============================

function EvalTab({ evaluation, rawModel, model }: {
  evaluation: ReturnType<typeof evaluateLearning>;
  rawModel: ReturnType<typeof trainLocalModel>;
  model: ReturnType<typeof trainLocalModel>;
}) {
  if (evaluation.n === 0) {
    return (
      <div className="empty card" style={{ marginTop: 16 }}>
        <ChartLine size={38} />
        <b>لا توجد بيانات كافية لقياس الدقة</b>
        <span>أضف عينتين على الأقل، وسنقيس الخطأ الحقيقي بطريقة Walk-forward (تدريب على الماضي، اختبار على القادم).</span>
      </div>
    );
  }
  const accBps = evaluation.mape !== null ? Math.max(0, Math.round((1 - Math.min(1, evaluation.mape)) * 100)) : null;
  return (
    <div className="stack" style={{ marginTop: 16 }}>
      <div className="grid g3">
        <div className="card-flat">
          <span className="tiny muted row" style={{ gap: 5 }}><Target size={12} /> MAPE</span>
          <b className="num" style={{ fontSize: '1.6rem', display: 'block', marginTop: 2 }}>
            {evaluation.mape === null ? '—' : `${Math.round(evaluation.mape * 100)}%`}
          </b>
          <span className="tiny muted">خطأ نسبي وسطي على {evaluation.n} عينة</span>
        </div>
        <div className="card-flat">
          <span className="tiny muted row" style={{ gap: 5 }}><CircleCheck size={12} /> دقة متوقعة</span>
          <b className="num" style={{ fontSize: '1.6rem', display: 'block', marginTop: 2, color: (accBps ?? 0) >= 60 ? 'var(--pos)' : 'var(--warn)' }}>
            {accBps === null ? '—' : `${accBps}%`}
          </b>
          <span className="tiny muted">1 − MAPE (تقديرية)</span>
        </div>
        <div className="card-flat">
          <span className="tiny muted row" style={{ gap: 5 }}><Zap size={12} /> أثر التعلّم</span>
          <b className={`num ${(evaluation.improvement ?? 0) >= 0 ? 'text-pos' : 'text-warn'}`} style={{ fontSize: '1.6rem', display: 'block', marginTop: 2 }}>
            {evaluation.improvement === null ? '—' : `${evaluation.improvement >= 0 ? '+' : ''}${Math.round(evaluation.improvement * 100)}%`}
          </b>
          <span className="tiny muted">مقابل توقع «متوسط تاريخك»</span>
        </div>
      </div>

      <div className="card">
        <div className="divider-label"><Activity size={12} /> كيف قِسنا؟ (شفافية كاملة)</div>
        <div className="col" style={{ gap: 8, marginTop: 8 }}>
          <span className="tiny muted">
            لكل عينة نُدرّب النموذج على <b>ما قبلها فقط</b> ثم نتوقعها — لا تلميح مسبق، ولا تقييم على بيانات التدريب.
            هذا هو نفس النهج المستخدم في النماذج المنشورة (Walk-forward validation).
          </span>
          <div className="row" style={{ gap: 14, flexWrap: 'wrap' }}>
            <span className="tiny">RMSE لوغاريتمي: <b className="num">{evaluation.mae === null ? '—' : evaluation.mae.toFixed(2)}</b></span>
            <span className="tiny">R²: <b className="num">{evaluation.r2 === null ? '—' : evaluation.r2.toFixed(2)}</b></span>
            <span className="tiny">خط الأساس: <b className="num">{evaluation.baselineMape === null ? '—' : `${Math.round(evaluation.baselineMape * 100)}%`}</b></span>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="divider-label"><SlidersHorizontal size={12} /> أين أنت دقيق وأين لا؟</div>
        <div className="col" style={{ gap: 10, marginTop: 10 }}>
          {evaluation.byPlatform.map((b) => {
            const p = PLATFORM_MAP[b.platformId];
            const acc = Math.max(0, Math.round((1 - Math.min(1, b.mape)) * 100));
            return (
              <div className="row-between" key={b.platformId} style={{ gap: 10 }}>
                <span className="row" style={{ gap: 6, minWidth: 120 }}>
                  <PlatformIcon id={b.platformId} size={13} color={p.color} />
                  <span className="tiny">{p.nameAr}</span>
                  <span className="tiny muted">({b.n})</span>
                </span>
                <div className="meter-line" style={{ flex: 1 }}>
                  <i className={`meter-fill ${acc < 50 ? 'neg' : acc < 70 ? 'warn' : ''}`} style={{ width: `${acc}%` }} />
                </div>
                <b className="tiny num" style={{ minWidth: 42, textAlign: 'left' }}>{acc}%</b>
              </div>
            );
          })}
        </div>
      </div>

      <div className="card-flat">
        <div className="divider-label"><Lightbulb size={12} /> ماذا يرفع دقتك أكثر؟</div>
        <ul className="tight-list">
          <li>أضف توقعاً «سابقاً» صحيحاً لكل عينة — الخطأ يُقاس نسبةً إليه.</li>
          <li>أدخل نسبة إكمال المشاهدة للفيديوهات: أكبر إشارة ترتيب، وقلّة بيانات عليها.</li>
          <li>أضف عينات متعددة لنفس المنصة (منصتان بعينتين لا تعلمان نموذجاً موثوقاً).</li>
          <li>سجّل الأرقام بعد 24–48 ساعة من النشر لا بعد ساعة: النمو لا يزال يتشكل.</li>
          <li>لا تخلط حسابات مختلفة الجمهور (حساب شخصي + حساب علامة) في نفس النموذج.</li>
        </ul>
        <span className="tiny muted" style={{ marginTop: 8, display: 'block' }}>
          {rawModel.reachFactor !== model.reachFactor
            ? `شبكة الأمان عدّلت المعامل من ×${rawModel.reachFactor.toFixed(2)} إلى ×${model.reachFactor.toFixed(2)} لأنها تقلل الخطأ على تاريخك.`
            : 'شبكة الأمان لم تجد تعديلاً يقلل الخطأ — النموذج الخام هو الأفضل على تاريخك.'}
        </span>
      </div>
    </div>
  );
}

// ============================== تبويب: أنماط المنصات ==============================

function PlatformsTab() {
  const [selected, setSelected] = useState<PlatformId>('tiktok');
  const p = PLATFORM_MAP[selected];
  const algo = useMemo(() => {
    const weights = algorithmWeights(selected);
    return { weights, top: topSignals(selected, 5) };
  }, [selected]);
  return (
    <div className="stack" style={{ marginTop: 16 }}>
      <div className="insight-box">
        <GraduationCap size={14} />
        <span>
          لكل منصة أوزان مختلفة لإشارات الترتيب. هذا ما يفسر لماذا ينجح محتوى هنا ويفشل هناك —
          والتوقع هنا يطبّق الأوزان قبل الحكم. (مراجعة {ALGORITHM_AS_OF})
        </span>
      </div>
      <div className="platform-chips" role="group" aria-label="اختر منصة">
        {PLATFORMS.map((pl) => (
          <button key={pl.id} type="button" className={`chip ${selected === pl.id ? 'active' : ''}`} aria-pressed={selected === pl.id} onClick={() => setSelected(pl.id)}>
            <PlatformIcon id={pl.id} size={13} color={pl.id === 'snapchat' && selected === pl.id ? '#111' : pl.color} />
            {pl.nameAr}
          </button>
        ))}
      </div>

      <div className="split">
        <div className="card">
          <div className="row-between" style={{ marginBottom: 12 }}>
            <b>{p.nameAr} — البوابة الحاكمة</b>
            <span className="badge badge-info" style={{ fontSize: '.68rem' }}>{Math.round((algo.top[0]?.weight ?? 0) * 100)}% وزن أعلى إشارة</span>
          </div>
          <div className="gate-box">
            <div className="gate-row">
              <span className="tiny muted">البوابة</span>
              <b className="tiny">{getGateLabel(selected)}</b>
            </div>
            <div className="gate-row">
              <span className="tiny muted">الإشارة المقيسة</span>
              <b className="tiny">{SIGNAL_MAP[getGate(selected)].labelAr}</b>
            </div>
            <div className="gate-row">
              <span className="tiny muted">العتبة المستهدفة</span>
              <b className="num">{Math.round(getGateThreshold(selected) * 100)}%</b>
            </div>
            <span className="tiny muted">{getGateNote(selected)}</span>
          </div>
          <div className="divider-label" style={{ marginTop: 16 }}><Compass /> ترتيب الإشارات</div>
          <div className="col" style={{ gap: 9, marginTop: 8 }}>
            {algo.top.map((s, i) => (
              <div key={s.def.key} className="col" style={{ gap: 3 }}>
                <div className="row-between">
                  <span className="tiny row" style={{ gap: 6 }}>
                    <b className="num" style={{ color: 'var(--text-mute)', minWidth: 14 }}>{i + 1}</b>
                    {s.def.labelAr}
                  </span>
                  <b className="tiny num">{Math.round(s.weight * 100)}%</b>
                </div>
                <div className="meter-line"><i className="meter-fill" style={{ width: `${(s.weight / (algo.top[0]?.weight || 1)) * 100}%` }} /></div>
              </div>
            ))}
          </div>
        </div>

        <div className="card col" style={{ gap: 12 }}>
          <div className="divider-label"><Info size={12} /> كيف ترتّب هذه المنصة؟</div>
          <ul className="tight-list">
            {getMechanics(selected).map((m, i) => <li key={i}>{m}</li>)}
          </ul>
          <div className="divider-label" style={{ marginTop: 4 }}><CircleX size={12} /> ما لا يعرفه أي نموذج قبلي</div>
          <ul className="tight-list muted">
            {getUnknowns(selected).map((m, i) => <li key={i}>{m}</li>)}
          </ul>
          <div className="mini-grid">
            <div><span className="tiny muted">مدة مثالية</span><b className="tiny num">{getIdealDuration(selected)}</b></div>
            <div><span className="tiny muted">هاشتاقات</span><b className="tiny num">{getIdealHashtags(selected)}</b></div>
            <div><span className="tiny muted">خصم الرابط</span><b className="tiny num">{getLinkPenalty(selected)}</b></div>
            <div><span className="tiny muted">نمط التوزيع</span><b className="tiny">{getDistribution(selected)}</b></div>
          </div>
        </div>
      </div>

      <div className="card-flat">
        <div className="divider-label"><Info size={12} /> كل الإشارات وكيف تحسّنها</div>
        <div className="grid g2" style={{ marginTop: 10 }}>
          {topSignals(selected, 11).map(({ def }) => (
            <div key={def.key} className="signal-tip">
              <b className="tiny">{def.labelAr}</b>
              <span className="tiny muted">{def.improveAr}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// مساعدات صغيرة (تغليف دوال الخوارزمية للعرض)
import { getAlgorithm } from '../core/algorithms';
const getGate = (id: PlatformId) => getAlgorithm(id).gate.signal;
const getGateLabel = (id: PlatformId) => getAlgorithm(id).gate.labelAr;
const getGateThreshold = (id: PlatformId) => getAlgorithm(id).gate.threshold;
const getGateNote = (id: PlatformId) => getAlgorithm(id).gate.noteAr;
const getMechanics = (id: PlatformId) => getAlgorithm(id).mechanicsAr;
const getUnknowns = (id: PlatformId) => getAlgorithm(id).unknownsAr;
const getIdealDuration = (id: PlatformId) => { const d = getAlgorithm(id).idealDurationSec; return `${d[0]}–${d[1]}ث`; };
const getIdealHashtags = (id: PlatformId) => { const h = getAlgorithm(id).hashtagOptimal; return h[1] === 0 ? 'بدون' : `${h[0]}–${h[1]}`; };
const getLinkPenalty = (id: PlatformId) => `${Math.round(getAlgorithm(id).linkPenalty * 100)}%`;
const getDistribution = (id: PlatformId) => {
  const d = getAlgorithm(id).distribution;
  return d === 'progressive' ? 'تدريجي' : d === 'burst' ? 'اندفاعي' : 'مستدام';
};

// أيقونة بسيطة بديلة (lucide غير مستوردة هنا لتقليل الحزمة)
function Compass() { return <Sparkles size={12} />; }
