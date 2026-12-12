import { useState } from 'react';
import {
  Bot, Check, CircleCheck, Cloud, CircleX, Download, Eye, EyeOff, Globe, HardDrive, KeyRound, Laptop,
  LoaderCircle, Lock, Moon, Palette, RefreshCw, Server, ShieldCheck, Sun, Trash2, Type, Wifi, Zap,
  CircleExclamationPoint, ExternalLink,
} from 'lucide-react';
import { useApp } from '../state/context';
import { POLLINATIONS_MODELS, LOCAL_MODELS, type AIProviderId } from '../ai/types';
import { pingPollinations } from '../ai/pollinations';
import { storageUsage } from '../state/storage';
import { formatBytes } from '../core/util';
import { webgpuAvailable } from '../ai/local';
import { PRIVACY_SENTINEL } from '../ai/engine';

export function SettingsView() {
  const { settings, updateSettings, aiSettings, updateAISettings, resetAll, history, notify, storageOk, profile, setProfile } = useApp();
  const [showKey, setShowKey] = useState(false);
  const [pinging, setPinging] = useState(false);
  const [pingResult, setPingResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const usage = storageUsage();
  const gpu = webgpuAvailable();

  const checkPollinations = async () => {
    setPinging(true);
    setPingResult(null);
    try {
      const res = await pingPollinations();
      setPingResult({ ok: res.ok, message: res.message });
    } catch {
      setPingResult({ ok: false, message: 'تعذر الوصول إلى Pollinations — قد يكون الاتصال محجوباً.' });
    } finally {
      setPinging(false);
    }
  };

  const exportData = () => {
    const payload = { app: 'SadaScope', version: '1.0.0', exportedAt: new Date().toISOString(), profile, settings: { ...settings, ai: { ...settings.ai, pollinationsKey: settings.ai.pollinationsKey ? '***' : '' } }, history };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sadascope-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 800);
    notify('تم تصدير نسخة احتياطية بلا مفاتيح', 'success');
  };

  const importData = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const data = JSON.parse(text) as { history?: unknown; profile?: unknown };
        if (data.history && Array.isArray(data.history)) {
          try {
            localStorage.setItem('sadascope:history', JSON.stringify(data.history));
          } catch {
            notify('تعذر الكتابة إلى التخزين المحلي', 'error');
            return;
          }
        }
        if (data.profile && typeof data.profile === 'object') setProfile({ ...profile, ...(data.profile as typeof profile) });
        notify('تم الاستيراد — أعد التحميل لتظهر البيانات', 'success');
        window.setTimeout(() => window.location.reload(), 900);
      } catch {
        notify('ملف غير صالح. تأكد أنه ملف نسخة احتياطية من SadaScope.', 'error');
      }
    };
    input.click();
  };

  const providers: Array<{ id: AIProviderId; label: string; desc: string; icon: typeof Globe }> = [
    { id: 'pollinations', label: 'Pollinations AI', desc: 'نموذج مفتوح المصدر عبر الإنترنت (اختياري)', icon: Globe },
    { id: 'local', label: 'نموذج محلي', desc: 'Qwen2.5 داخل متصفحك — لا يغادر جهازك أبداً', icon: Laptop },
    { id: 'off', label: 'معطّل', desc: 'التحليل والتعليمات المحلية فقط', icon: CircleX },
  ];

  return (
    <div className="view">
      <div className="view-header">
        <div className="view-title">
          <div className="eyebrow"><ShieldCheck size={14} /> الإعدادات والخصوصية</div>
          <h1>الإعدادات</h1>
          <p className="view-subtitle">تحكّم كامل بالمظهر، والمساعد الذكي، والبيانات المحلية. لا خوادم، لا حسابات، لا تتبّع.</p>
        </div>
        <div className="row wrap">
          <button className="btn btn-outline btn-sm" onClick={exportData} type="button"><Download size={14} /> تصدير نسخة</button>
          <button className="btn btn-outline btn-sm" onClick={importData} type="button"><Download size={14} style={{ transform: 'rotate(180deg)' }} /> استيراد</button>
        </div>
      </div>

      <div className="split">
        <div className="col" style={{ gap: 18 }}>
          {/* ============ المساعد الذكي ============ */}
          <div className="card col" style={{ gap: 4 }}>
            <div className="card-title"><Bot size={16} /> المساعد الذكي (اختياري)</div>
            <p className="hint" style={{ marginBottom: 10 }}>
              التحليل الأساسي لا يحتاج أي ذكاء اصطناعي خارجي. هذا الخيار لإثراء الهوك والوصف والمنصة عبر نموذج مفتوح المصدر.
            </p>
            <div className="col" style={{ gap: 8 }}>
              {providers.map((p) => {
                const Icon = p.icon;
                const active = aiSettings.provider === p.id;
                return (
                  <button
                    key={p.id}
                    onClick={() => { updateAISettings({ provider: p.id }); notify(`مزوّد المساعد: ${p.label}`, 'info'); }}
                    className="card-flat row"
                    style={{ textAlign: 'right', gap: 12, borderColor: active ? 'var(--brand)' : 'var(--line)', background: active ? 'var(--brand-soft)' : 'var(--bg-input)', cursor: 'pointer', alignItems: 'center' }}
                    type="button"
                    aria-pressed={active}
                  >
                    <div className={`feature-icon`} style={{ width: 34, height: 34, background: active ? 'var(--brand-soft)' : 'var(--bg-panel-2)', border: '1px solid ' + (active ? 'var(--brand)' : 'var(--line)') }}>
                      <Icon size={16} />
                    </div>
                    <div className="grow" style={{ minWidth: 0 }}>
                      <b style={{ fontSize: '.9rem', display: 'block' }}>{p.label}</b>
                      <span className="tiny muted">{p.desc}</span>
                    </div>
                    {active && <Check size={16} className="text-pos" />}
                  </button>
                );
              })}
            </div>

            {aiSettings.provider !== 'off' && (
              <>
                <div className="divider-label" style={{ marginTop: 12 }}>الموافقة والإعدادات</div>
                <div className="settings-row">
                  <div className="settings-copy">
                    <b><Lock size={12} /> موافقة إرسال النص</b>
                    <span>أوافق على إرسال العنوان والوصف فقط (بحد أقصى 1400 حرف، مع حجب البريد والأرقام) إلى مزوّد الخدمة لتحسين المحتوى.</span>
                  </div>
                  <button
                    className="switch"
                    role="switch"
                    aria-checked={aiSettings.consent}
                    aria-label="تفعيل الموافقة على الإرسال"
                    onClick={() => updateAISettings({ consent: !aiSettings.consent })}
                    type="button"
                  />
                </div>

                {aiSettings.provider === 'pollinations' && (
                  <>
                    <div className="field" style={{ marginTop: 8 }}>
                      <label className="label" htmlFor="model-select">النموذج</label>
                      <select id="model-select" className="select" value={aiSettings.pollinationsModel} onChange={(e) => updateAISettings({ pollinationsModel: e.target.value })}>
                        {POLLINATIONS_MODELS.map((m) => <option key={m.id} value={m.id}>{m.label} — {m.note}</option>)}
                      </select>
                    </div>
                    <div className="field" style={{ marginTop: 10 }}>
                      <label className="label" htmlFor="key-input"><KeyRound size={12} /> مفتاح API (اختياري، لرفع الحدود)</label>
                      <div className="row" style={{ gap: 6 }}>
                        <input
                          id="key-input"
                          className="input"
                          type={showKey ? 'text' : 'password'}
                          value={aiSettings.pollinationsKey}
                          onChange={(e) => updateAISettings({ pollinationsKey: e.target.value.trim() })}
                          placeholder="sk_..."
                          style={{ direction: 'ltr', fontFamily: 'var(--font-mono)', fontSize: '.85rem' }}
                          autoComplete="off"
                        />
                        <button className="btn btn-outline btn-icon" onClick={() => setShowKey((v) => !v)} type="button" aria-label={showKey ? 'إخفاء المفتاح' : 'إظهار المفتاح'}>
                          {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
                        </button>
                      </div>
                      <span className="hint">المفتاح محفوظ في localStorage فقط ولا يظهر في التصدير. احصل عليه من <a href="https://enter.pollinations.ai" target="_blank" rel="noreferrer noopener" style={{ color: 'var(--info)' }}>enter.pollinations.ai <ExternalLink size={10} style={{ display: 'inline' }} /></a>.</span>
                    </div>
                    <div className="row wrap" style={{ gap: 8, marginTop: 10 }}>
                      <button className="btn btn-outline btn-sm" onClick={checkPollinations} disabled={pinging} type="button">
                        {pinging ? <LoaderCircle size={13} className="spin" /> : <Wifi size={13} />} اختبار الاتصال
                      </button>
                      {pingResult && (
                        <span className={`badge ${pingResult.ok ? 'badge-pos' : 'badge-neg'}`}>
                          {pingResult.ok ? <CircleCheck size={11} /> : <CircleExclamationPoint size={11} />} {pingResult.message}
                        </span>
                      )}
                    </div>
                  </>
                )}

                {aiSettings.provider === 'local' && (
                  <>
                    <div className="field" style={{ marginTop: 8 }}>
                      <label className="label" htmlFor="local-select">النموذج المحلي</label>
                      <select id="local-select" className="select" value={aiSettings.localModel} onChange={(e) => updateAISettings({ localModel: e.target.value })}>
                        {LOCAL_MODELS.map((m) => <option key={m.id} value={m.id}>{m.label} ({m.size})</option>)}
                      </select>
                    </div>
                    <div className={`insight-box ${gpu ? 'pos' : 'warn'}`} style={{ marginTop: 10 }}>
                      <Laptop size={15} />
                      <span>
                        {gpu ? 'WebGPU متاح — سيعمل النموذج على كرت الرسوميات.' : 'WebGPU غير متاح في هذا المتصفح — سيعمل على CPU وقد يكون أبطأ.'}
                        {' '}يُحمَّل النموذج مرة واحدة ويُخزَّن في المتصفح، ثم يعمل دون إنترنت.
                      </span>
                    </div>
                    <label className="row" style={{ gap: 8, marginTop: 10, fontSize: '.84rem', cursor: 'pointer' }}>
                      <input type="checkbox" checked={aiSettings.useLocalSentimentModel} onChange={(e) => updateAISettings({ useLocalSentimentModel: e.target.checked })} />
                      استخدام نموذج مشاعر محلي (BERT متعدد اللغات) عند توفره
                    </label>
                  </>
                )}
              </>
            )}
            <div className="insight-box pos" style={{ marginTop: 12 }}>
              <Lock size={15} />
              <span>{PRIVACY_SENTINEL}</span>
            </div>
          </div>

          {/* ============ المظهر ============ */}
          <div className="card">
            <div className="card-title"><Palette size={16} /> المظهر</div>
            <div className="settings-row">
              <div className="settings-copy"><b>السمة</b><span>داكنة مريحة للعين أو فاتحة للنهار.</span></div>
              <div className="segmented">
                <button aria-pressed={settings.theme === 'dark'} onClick={() => updateSettings({ theme: 'dark' })} type="button"><Moon size={13} /> داكن</button>
                <button aria-pressed={settings.theme === 'light'} onClick={() => updateSettings({ theme: 'light' })} type="button"><Sun size={13} /> فاتح</button>
              </div>
            </div>
            <div className="settings-row">
              <div className="settings-copy"><b>حجم الخط</b><span>للقراءة المريحة على شاشات مختلفة.</span></div>
              <div className="segmented">
                <button aria-pressed={settings.fontSize === 'normal'} onClick={() => updateSettings({ fontSize: 'normal' })} type="button">عادي</button>
                <button aria-pressed={settings.fontSize === 'large'} onClick={() => updateSettings({ fontSize: 'large' })} type="button">كبير</button>
                <button aria-pressed={settings.fontSize === 'xlarge'} onClick={() => updateSettings({ fontSize: 'xlarge' })} type="button">أكبر</button>
              </div>
            </div>
            <div className="settings-row">
              <div className="settings-copy"><b>تقليل الحركة</b><span>أوقف الانتقالات والرسوم المتحركة.</span></div>
              <button className="switch" role="switch" aria-checked={settings.reduceMotion} onClick={() => updateSettings({ reduceMotion: !settings.reduceMotion })} aria-label="تقليل الحركة" type="button" />
            </div>
          </div>
        </div>

        {/* ============ البيانات ============ */}
        <div className="col" style={{ gap: 18 }}>
          <div className="card">
            <div className="card-title"><HardDrive size={16} /> بياناتك المحلية</div>
            <div className="col" style={{ gap: 8 }}>
              <Row icon={HardDrive} label="التخزين المستخدم" value={formatBytes(usage)} />
              <Row icon={Eye} label="تحليلات محفوظة" value={`${history.length}`} />
              <Row icon={Server} label="خوادم" value="0" good />
              <Row icon={Laptop} label="المعالجة" value="داخل المتصفح" good />
            </div>
            {!storageOk && (
              <div className="insight-box warn" style={{ marginTop: 10 }}>
                <CircleExclamationPoint size={15} />
                <span>التخزين المحلي معطّل أو ممتلئ — قد لا تُحفظ بياناتك. تحقق من إعدادات المتصفح.</span>
              </div>
            )}
            <div className="col" style={{ gap: 8, marginTop: 14 }}>
              <button className="btn btn-outline btn-sm" onClick={exportData} type="button"><Download size={13} /> تصدير كل البيانات (JSON)</button>
              <button className="btn btn-outline btn-sm" onClick={importData} type="button"><RefreshCw size={13} /> استيراد نسخة احتياطية</button>
            </div>
          </div>

          <div className="card" style={{ borderColor: 'rgba(248,113,113,.3)' }}>
            <div className="card-title" style={{ color: 'var(--neg)' }}><Trash2 size={16} style={{ color: 'var(--neg)' }} /> منطقة الخطر</div>
            <p className="small dim" style={{ lineHeight: 1.7, marginBottom: 12 }}>
              حذف كل السجل والملف والإعدادات من هذا المتصفح. لا يمكن التراجع — صدّر نسخة احتياطية أولاً إن أردت.
            </p>
            {!confirmReset ? (
              <button className="btn btn-danger btn-block" onClick={() => setConfirmReset(true)} type="button"><Trash2 size={14} /> حذف كل البيانات</button>
            ) : (
              <div className="col" style={{ gap: 8 }}>
                <span className="small" style={{ color: 'var(--neg)', fontWeight: 600 }}>تأكيد نهائي؟ سيُحذف {history.length} تحليلاً وكل الإعدادات.</span>
                <div className="row">
                  <button className="btn btn-danger btn-sm" onClick={() => { resetAll(); setConfirmReset(false); }} type="button"><Trash2 size={13} /> نعم، احذف الكل</button>
                  <button className="btn btn-ghost btn-sm" onClick={() => setConfirmReset(false)} type="button">إلغاء</button>
                </div>
              </div>
            )}
          </div>

          <div className="card">
            <div className="card-title"><Zap size={16} /> مزايا إضافية</div>
            <label className="row" style={{ gap: 8, fontSize: '.84rem', cursor: 'pointer', alignItems: 'flex-start' }}>
              <input type="checkbox" checked={false} disabled readOnly style={{ marginTop: 3 }} />
              <span className="dim">تذكير أسبوعي بمراجعة النتائج (قريباً — يعمل محلياً بلا إشعارات خارجية)<span className="tiny muted"> — نقترح حالياً فتح "سجلي" يدوياً.</span></span>
            </label>
            <div className="divider-label">معلومات البناء</div>
            <div className="col" style={{ gap: 4 }}>
              <span className="tiny muted row-between"><span>الإصدار</span><code>1.0.0</code></span>
              <span className="tiny muted row-between"><span>المحرك</span><code>local-v1 (WASM/JS)</code></span>
              <span className="tiny muted row-between"><span>المساعد المفتوح</span><code>GPT-OSS 20B / Qwen2.5</code></span>
              <span className="tiny muted row-between"><span>الترخيص</span><code>MIT</code></span>
            </div>
          </div>

          <p className="tiny muted" style={{ lineHeight: 1.8, paddingInline: 4 }}>
            <Type size={11} style={{ display: 'inline' }} /> SadaScope لا يخزّن أي ملف وسائط على أي خادم، ولا يرفع الصور أو الفيديو.
            {' '}<Cloud size={11} style={{ display: 'inline' }} /> الميزات الوحيدة المتصلة بالشبكة اختيارية ومؤشر عليها بوضوح.
          </p>
        </div>
      </div>
    </div>
  );
}

function Row({ icon: Icon, label, value, good }: { icon: typeof Eye; label: string; value: string; good?: boolean }) {
  return (
    <div className="row-between" style={{ fontSize: '.84rem', padding: '5px 0', borderBottom: '1px dashed var(--line)' }}>
      <span className="row dim" style={{ gap: 7 }}><Icon size={13} /> {label}</span>
      <b className={`num ${good ? 'text-pos' : ''}`} style={{ fontSize: '.82rem' }}>{value}</b>
    </div>
  );
}
