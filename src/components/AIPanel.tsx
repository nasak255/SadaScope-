/**
 * لوحة المساعد الذكي: Pollinations AI (افتراضي، مفتوح المصدر) أو نموذج محلي WebGPU.
 * تظهر بوضوح ما يُرسل، وتطلب موافقة صريحة قبل أي اتصال.
 */

import { useState, useRef, useCallback, useEffect } from 'react';
import {
  Bot, Check, CircleCheck, CircleX, Copy, ExternalLink, Globe, LoaderCircle, Lock, Laptop,
  ShieldCheck, Sparkles, WandSparkles, ArrowUpRight,
} from 'lucide-react';
import { useApp } from '../state/context';
import { runEnhancement } from '../ai/engine';
import { PRIVACY_SENTINEL, type AIEnhancement, type AIStatus } from '../ai/engine';
import { POLLINATIONS_MODELS, LOCAL_MODELS, type AIProviderId } from '../ai/types';
import type { AIEnhancementInput } from '../ai/types';
import { webgpuAvailable } from '../ai/local';

export function AIPanel({
  input,
  onApplyHook,
  onApplyCaption,
  onUseCategory,
  onResult,
  result,
}: {
  input: AIEnhancementInput;
  onApplyHook: (hook: string) => void;
  onApplyCaption: (caption: string) => void;
  onUseCategory?: (category: string) => void;
  onResult?: (r: AIEnhancement) => void;
  result: AIEnhancement | null;
}) {
  const { aiSettings, updateAISettings, notify, navigate } = useApp();
  const [status, setStatus] = useState<AIStatus>({ provider: aiSettings.provider, state: 'idle', message: '' });
  const [error, setError] = useState('');
  const [applied, setApplied] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  const canUse = aiSettings.consent && aiSettings.provider !== 'off';
  const gpu = webgpuAvailable();

  const run = useCallback(async () => {
    if (!canUse) {
      notify('فعّل المساعد ووافق على إرسال النص أولاً من الإعدادات.', 'error');
      return;
    }
    setError('');
    abortRef.current = new AbortController();
    try {
      const res = await runEnhancement(input, aiSettings, setStatus, abortRef.current.signal);
      onResult?.(res);
      notify('تم توليد تحسينات بواسطة الذكاء الاصطناعي', 'success');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'فشل التوليد';
      setError(message);
    }
  }, [canUse, input, aiSettings, notify, onResult]);

  const copy = async (text: string, name: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setApplied(name);
      notify('نُسخ إلى الحافظة', 'success');
      setTimeout(() => setApplied(null), 1800);
    } catch {
      notify('تعذر النسخ تلقائياً — حدد النص يدوياً', 'error');
    }
  };

  const setProvider = (provider: AIProviderId) => updateAISettings({ provider });

  return (
    <div className="ai-panel no-print">
      <div className="ai-panel-head">
        <div className="row" style={{ gap: 10 }}>
          <div className="feature-icon" style={{ width: 36, height: 36, background: 'rgba(167,139,250,.14)', color: 'var(--violet)', borderColor: 'rgba(167,139,250,.3)' }}>
            <Sparkles size={18} />
          </div>
          <div>
            <div className="row" style={{ gap: 8 }}>
              <h3 style={{ fontSize: '.98rem' }}>المساعد الذكي</h3>
              <span className="ai-badge">اختياري</span>
            </div>
            <span className="tiny muted">تحسين الهوك والوصف والمنصة عبر نموذج مفتوح المصدر</span>
          </div>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={() => navigate('settings')} type="button">
          إعدادات <ArrowUpRight size={13} />
        </button>
      </div>

      <div className="segmented" role="group" aria-label="اختيار مزوّد الذكاء الاصطناعي">
        <button aria-pressed={aiSettings.provider === 'pollinations'} onClick={() => setProvider('pollinations')} type="button">
          <Globe size={13} /> Pollinations AI
        </button>
        <button aria-pressed={aiSettings.provider === 'local'} onClick={() => setProvider('local')} type="button">
          <Laptop size={13} /> نموذج محلي
        </button>
        <button aria-pressed={aiSettings.provider === 'off'} onClick={() => setProvider('off')} type="button">
          <CircleX size={13} /> معطّل
        </button>
      </div>

      {aiSettings.provider === 'pollinations' && (
        <div className="col" style={{ gap: 8 }}>
          <label className="label" htmlFor="poll-model">نموذج Pollinations</label>
          <select
            id="poll-model"
            className="select"
            value={aiSettings.pollinationsModel}
            onChange={(e) => updateAISettings({ pollinationsModel: e.target.value })}
          >
            {POLLINATIONS_MODELS.map((m) => (
              <option key={m.id} value={m.id}>{m.label} — {m.note}</option>
            ))}
          </select>
          <div className="insight-box" style={{ fontSize: '.77rem', padding: 10 }}>
            <Globe size={14} />
            <span>
              Pollinations منصة توليد مفتوحة المصدر بواجهة OpenAI-compatible. النموذج الافتراضي مجاني بلا مفتاح (حدود معدل يومية).
              يُرسل <b>النص فقط</b> بعد موافقتك — لا صور ولا فيديو.
            </span>
          </div>
        </div>
      )}

      {aiSettings.provider === 'local' && (
        <div className="col" style={{ gap: 8 }}>
          <label className="label" htmlFor="local-model">النموذج المحلي</label>
          <select
            id="local-model"
            className="select"
            value={aiSettings.localModel}
            onChange={(e) => updateAISettings({ localModel: e.target.value })}
          >
            {LOCAL_MODELS.map((m) => (
              <option key={m.id} value={m.id}>{m.label} — {m.size}</option>
            ))}
          </select>
          <div className={`insight-box ${gpu ? 'pos' : 'warn'}`} style={{ fontSize: '.77rem', padding: 10 }}>
            <Laptop size={14} />
            <span>
              {gpu
                ? 'WebGPU متاح في متصفحك — التوليد سيعمل على كرت الرسوميات داخل الجهاز.'
                : 'WebGPU غير متاح — سيعمل النموذج على CPU أبطأ. يُنصح باستخدام Chrome/Edge حديث أو Pollinations.'}
              {' '}التنزيل مرة واحدة (~420MB) ثم يمكن استخدامه دون إنترنت.
            </span>
          </div>
        </div>
      )}

      {!aiSettings.consent && aiSettings.provider !== 'off' && (
        <div className="insight-box warn" style={{ fontSize: '.78rem' }}>
          <ShieldCheck size={14} />
          <div className="col" style={{ gap: 6 }}>
            <span>لم تمنح الموافقة بعد. فعّل المساعد في الإعدادات لقراءة تفاصيل ما يُرسل.</span>
            <button className="btn btn-outline btn-sm" onClick={() => navigate('settings')} type="button" style={{ alignSelf: 'flex-start' }}>فتح إعدادات الخصوصية</button>
          </div>
        </div>
      )}

      <div className="row wrap" style={{ gap: 8 }}>
        <button className="btn btn-accent" onClick={run} disabled={!canUse || status.state === 'loading'} type="button">
          {status.state === 'loading' ? <LoaderCircle size={15} className="spin" /> : <WandSparkles size={15} />}
          {status.state === 'loading' ? 'جارٍ التحسين…' : 'حسّن بالذكاء الاصطناعي'}
        </button>
        {status.state === 'loading' && (
          <button className="btn btn-ghost btn-sm" onClick={() => abortRef.current?.abort()} type="button">إلغاء</button>
        )}
        {aiSettings.pollinationsKey && aiSettings.provider === 'pollinations' && (
          <span className="local-badge"><Lock size={10} /> مفتاحك محفوظ محلياً فقط</span>
        )}
      </div>

      {status.state === 'loading' && status.progress !== undefined && (
        <div className="progress-line">
          <div className="bar thin" style={{ flex: 1 }}><i style={{ width: `${status.progress}%` }} /></div>
          <span className="num">{status.progress}%</span>
        </div>
      )}
      {status.state === 'loading' && status.message && <span className="tiny muted">{status.message}</span>}
      {status.state === 'ready' && status.message && <span className="tiny text-pos row" style={{ gap: 5 }}><CircleCheck size={13} /> {status.message}</span>}
      {error && (
        <div className="insight-box warn" style={{ fontSize: '.78rem' }}>
          <CircleX size={14} />
          <div className="col" style={{ gap: 4 }}>
            <span>{error}</span>
            <a href="https://enter.pollinations.ai" target="_blank" rel="noreferrer noopener" className="tiny row" style={{ gap: 4, color: 'var(--info)' }}>
              <ExternalLink size={11} /> الحصول على مفتاح مجاني لرفع الحدود
            </a>
          </div>
        </div>
      )}
      <span className="tiny muted" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
        <Lock size={11} /> {PRIVACY_SENTINEL}
      </span>

      {result && (
        <div className="col" style={{ gap: 12 }}>
          <div className="divider-label">اقتراحات {result.provider === 'local' ? 'النموذج المحلي' : 'Pollinations'}</div>
          {result.hook && (
            <div className="ai-suggestion">
              <div className="row-between">
                <span className="badge badge-accent">هوك مقترح</span>
                <button className="btn btn-ghost btn-sm" onClick={() => copy(result.hook, 'hook')} type="button">
                  {applied === 'hook' ? <Check size={12} /> : <Copy size={12} />} نسخ
                </button>
              </div>
              <p style={{ fontWeight: 600, color: 'var(--text)' }}>{result.hook}</p>
              <div><button className="btn btn-outline btn-sm" onClick={() => onApplyHook(result.hook)} type="button">استخدامه كعنوان</button></div>
            </div>
          )}
          {result.captionVariants.map((c, i) => (
            <div className="ai-suggestion" key={i}>
              <div className="row-between">
                <span className="badge badge-muted">وصف بديل {i + 1}</span>
                <div className="row" style={{ gap: 4 }}>
                  <button className="btn btn-ghost btn-sm" onClick={() => copy(c, `c${i}`)} type="button">
                    {applied === `c${i}` ? <Check size={12} /> : <Copy size={12} />}
                  </button>
                  <button className="btn btn-outline btn-sm" onClick={() => onApplyCaption(c)} type="button">تطبيق</button>
                </div>
              </div>
              <p>{c}</p>
            </div>
          ))}
          <div className="grid g2" style={{ gap: 10 }}>
            {result.platformTip && <MiniBlock label="نصيحة المنصة" text={result.platformTip} />}
            {result.audienceNote && <MiniBlock label="الجمهور الأنسب" text={result.audienceNote} />}
            {result.toneNote && <MiniBlock label="النبرة المقترحة" text={result.toneNote} />}
            {result.categoryHint && (
              <div className="ai-suggestion" style={{ gap: 6 }}>
                <span className="badge badge-info">تصنيف مقترح</span>
                <p>{result.categoryHint} — {result.categoryReason || 'اقتراح من النموذج'}</p>
                {onUseCategory && (
                  <button className="btn btn-outline btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => onUseCategory(result.categoryHint!)} type="button">
                    استخدم التصنيف
                  </button>
                )}
              </div>
            )}
          </div>
          {result.riskNote && (
            <div className="insight-box warn" style={{ fontSize: '.78rem' }}>
              <CircleX size={14} />
              <span>{result.riskNote}</span>
            </div>
          )}
          {result.hashtags.length > 0 && (
            <div className="col" style={{ gap: 6 }}>
              <span className="tiny muted">هاشتاقات مقترحة</span>
              <div className="row wrap" style={{ gap: 6 }}>
                {result.hashtags.map((h) => (
                  <button key={h} className="chip chip-static" onClick={() => copy(h, h)} type="button" style={{ cursor: 'pointer' }}>{h}</button>
                ))}
              </div>
            </div>
          )}
          <span className="tiny muted">توليد في {new Date(result.generatedAt).toLocaleTimeString('ar')} — النموذج: <code>{result.model}</code></span>
        </div>
      )}

      <details style={{ marginTop: 2 }}>
        <summary className="tiny muted" style={{ cursor: 'pointer' }}>ما الذي يُرسل بالضبط؟</summary>
        <div className="tiny muted col" style={{ gap: 4, marginTop: 6, lineHeight: 1.7 }}>
          <span>يُرسل: العنوان + الوصف فقط (بحد أقصى 1400 حرف)، بعد حجب البريد والأرقام تلقائياً.</span>
          <span>لا يُرسل: الصور، الفيديو، الملفات، السجل، أو أي بيانات حساب. لا كوكيز أو معرّفات.</span>
          <span>النموذج المحلي لا يُرسل شيئاً إطلاقاً.</span>
        </div>
      </details>
      <span className="tiny muted row" style={{ gap: 5 }}>
        <Bot size={11} /> النماذج المفتوحة المصدر: GPT-OSS 20B (Pollinations) • Qwen2.5 (محلي)
      </span>
    </div>
  );
}

function MiniBlock({ label, text }: { label: string; text: string }) {
  return (
    <div className="ai-suggestion" style={{ gap: 4 }}>
      <span className="badge badge-muted">{label}</span>
      <p>{text}</p>
    </div>
  );
}
