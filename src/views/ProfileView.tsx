import { useState } from 'react';
import { CircleCheck, Gauge, Globe, Info, Save, Target, Users, Zap, ArrowLeft, User, SlidersHorizontal, ChartLine } from 'lucide-react';
import { useApp } from '../state/context';
import { PLATFORMS } from '../core/platforms';
import { CATEGORY_ORDER } from '../core/constants';
import { CATEGORY_LABELS } from './HomeView';
import { CategoryIcon } from '../components/CategoryIcon';
import type { Goal, Profile } from '../state/types';
import { formatNumber } from '../core/util';
import { PlatformIcon } from '../components/PlatformIcon';

const AGES: Array<Profile['audienceAge']> = ['13-17', '18-24', '25-34', '35-44', '45+'];
const COUNTRIES = [
  { code: 'SA', name: 'السعودية' }, { code: 'AE', name: 'الإمارات' }, { code: 'KW', name: 'الكويت' },
  { code: 'QA', name: 'قطر' }, { code: 'BH', name: 'البحرين' }, { code: 'OM', name: 'عمان' },
  { code: 'EG', name: 'مصر' }, { code: 'JO', name: 'الأردن' }, { code: 'MA', name: 'المغرب' },
  { code: 'DZ', name: 'الجزائر' }, { code: 'TN', name: 'تونس' }, { code: 'IQ', name: 'العراق' },
  { code: 'YE', name: 'اليمن' }, { code: 'SD', name: 'السودان' }, { code: 'LB', name: 'لبنان' },
  { code: 'SY', name: 'سوريا' }, { code: 'PS', name: 'فلسطين' }, { code: 'LY', name: 'ليبيا' },
  { code: 'US', name: 'الولايات المتحدة' }, { code: 'GB', name: 'بريطانيا' }, { code: 'other', name: 'أخرى' },
];

const GOALS: Array<{ id: Goal; label: string }> = [
  { id: 'reach', label: 'وصول واسع' }, { id: 'engagement', label: 'تفاعل' },
  { id: 'followers', label: 'متابعون' }, { id: 'sales', label: 'مبيعات' },
];

export function ProfileView() {
  const { profile, setProfile, notify, navigate, history } = useApp();
  const [form, setForm] = useState<Profile>(profile);
  const [saved, setSaved] = useState(false);

  const update = <K extends keyof Profile>(key: K, value: Profile[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setSaved(false);
  };
  const setFollowers = (id: string, val: string) => {
    const num = val === '' ? undefined : Math.max(0, Math.min(1_000_000_000, Number(val.replace(/[^\d]/g, ''))));
    const next = { ...form.followers };
    if (num === undefined) delete next[id as keyof typeof next];
    else next[id as keyof typeof next] = num;
    update('followers', next);
  };

  const save = () => {
    setProfile(form);
    setSaved(true);
    notify('تم حفظ ملفك الشخصي محلياً', 'success');
  };

  const totalFollowers = Object.values(form.followers).reduce((a, b) => a + (b ?? 0), 0);

  return (
    <div className="view">
      <div className="view-header">
        <div className="view-title">
          <div className="eyebrow"><User size={14} /> ملفك المحلي</div>
          <h1>ملفي وجمهوري</h1>
          <p className="view-subtitle">
            عدّل متابعيك وجمهورك المستهدف. يُستخدم ذلك في تخصيص التوقعات والتوصيات — ولا يُرسل لأي خادم.
          </p>
        </div>
        <button className="btn btn-primary" onClick={save} type="button">
          {saved ? <CircleCheck size={15} /> : <Save size={15} />} {saved ? 'محفوظ' : 'حفظ التغييرات'}
        </button>
      </div>

      <div className="split">
        <div className="col" style={{ gap: 18 }}>
          <div className="card col" style={{ gap: 16 }}>
            <div className="card-title" style={{ marginBottom: 0 }}><User size={16} /> معلومات أساسية</div>
            <div className="form-row">
              <div className="field">
                <label className="label" htmlFor="p-name">الاسم (اختياري)</label>
                <input id="p-name" className="input" value={form.name} onChange={(e) => update('name', e.target.value.slice(0, 60))} placeholder="اسمك أو اسم العلامة" maxLength={60} />
              </div>
              <div className="field">
                <label className="label" htmlFor="p-country">الدولة/السوق</label>
                <select id="p-country" className="select" value={form.country} onChange={(e) => update('country', e.target.value)}>
                  {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
                </select>
              </div>
            </div>
            <div className="field">
              <span className="label"><Target size={13} /> مجالك الأساسي</span>
              <div className="category-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(88px, 1fr))' }}>
                {CATEGORY_ORDER.slice(0, 12).map((c) => {
                  return (
                    <button key={c} className="category-btn" aria-pressed={form.niche === c} onClick={() => update('niche', c)} type="button">
                      <CategoryIcon category={c} size={15} /> {CATEGORY_LABELS[c].ar}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="field">
              <span className="label"><Gauge size={13} /> هدفك الأساسي</span>
              <div className="segmented" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', width: '100%' }}>
                {GOALS.map((g) => (
                  <button key={g.id} aria-pressed={form.goal === g.id} onClick={() => update('goal', g.id)} type="button" style={{ justifyContent: 'center' }}>{g.label}</button>
                ))}
              </div>
            </div>
          </div>

          <div className="card col" style={{ gap: 14 }}>
            <div className="card-title" style={{ marginBottom: 0 }}><Users size={16} /> جمهورك المستهدف</div>
            <div className="form-row">
              <div className="field">
                <label className="label" htmlFor="p-age">الفئة العمرية</label>
                <select id="p-age" className="select" value={form.audienceAge} onChange={(e) => update('audienceAge', e.target.value as Profile['audienceAge'])}>
                  {AGES.map((a) => <option key={a} value={a}>{a}</option>)}
                </select>
              </div>
              <div className="field">
                <label className="label" htmlFor="p-gender">الجنس</label>
                <select id="p-gender" className="select" value={form.audienceGender} onChange={(e) => update('audienceGender', e.target.value as Profile['audienceGender'])}>
                  <option value="all">الجميع</option>
                  <option value="female">إناث</option>
                  <option value="male">ذكور</option>
                </select>
              </div>
              <div className="field">
                <label className="label" htmlFor="p-freq">عدد المنشورات أسبوعياً</label>
                <select id="p-freq" className="select" value={form.postingFrequency} onChange={(e) => update('postingFrequency', Number(e.target.value) as Profile['postingFrequency'])}>
                  {[1, 2, 3, 5, 7].map((n) => <option key={n} value={n}>{n} منشور{n === 1 ? '' : 'ات'}</option>)}
                </select>
              </div>
            </div>
          </div>

          <div className="card col" style={{ gap: 14 }}>
            <div className="row-between">
              <div className="card-title" style={{ marginBottom: 0 }}><Globe size={16} /> متابعوك على المنصات</div>
              <span className="badge badge-muted">الإجمالي: {formatNumber(totalFollowers)}</span>
            </div>
            <p className="hint" style={{ marginTop: -6 }}>اتركه فارغاً للمنصات التي لا تنشر عليها. أدخل الرقم التقريبي لتحسين التوقعات.</p>
            <div className="grid g2" style={{ gap: 10 }}>
              {PLATFORMS.map((p) => (
                <div key={p.id} className="field" style={{ gap: 5 }}>
                  <label className="label" htmlFor={`fol-${p.id}`} style={{ gap: 5 }}>
                    <span className="row" style={{ gap: 5 }}><PlatformIcon id={p.id} size={13} /> {p.nameAr}</span>
                  </label>
                  <input
                    id={`fol-${p.id}`}
                    className="input"
                    style={{ padding: '7px 10px', fontSize: '.85rem', fontFamily: 'var(--font-mono)', direction: 'ltr' }}
                    inputMode="numeric"
                    value={form.followers[p.id] ?? ''}
                    onChange={(e) => setFollowers(p.id, e.target.value)}
                    placeholder="0"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="col" style={{ gap: 18 }}>
          <div className="card col" style={{ gap: 12 }}>
            <div className="card-title" style={{ marginBottom: 0 }}><Info size={16} /> كيف تستفيد من ملفك؟</div>
            <div className="col" style={{ gap: 10 }}>
              <Hint icon={ChartLine} text="الهدف والنشاط الأسبوعي يوجهان توصيات التوقيت والمنصات." />
              <Hint icon={Users} text="عدد المتابعين يُستخدم لمعايرة نطاقات التوقع (كلما زاد السجل، زادت الدقة)." />
              <Hint icon={Zap} text="مجالك الأساسي يضبط التصنيف التلقائي ويعزز الكلمات المفتاحية المقترحة." />
              <Hint icon={SlidersHorizontal} text="كل البيانات محلية ويمكن حذفها من الإعدادات في أي وقت." />
            </div>
          </div>
          <div className="card">
            <div className="card-title"><Gauge size={16} /> حالة السجل</div>
            <div className="col" style={{ gap: 8 }}>
              <div className="row-between tiny" style={{ paddingBottom: 6, borderBottom: '1px dashed var(--line)' }}>
                <span className="muted">تحليلات محفوظة</span><b className="num">{history.length}</b>
              </div>
              <div className="row-between tiny" style={{ paddingBottom: 6, borderBottom: '1px dashed var(--line)' }}>
                <span className="muted">نتائج فعلية مسجلة</span><b className="num">{history.filter((h) => h.actual).length}</b>
              </div>
              <div className="row-between tiny">
                <span className="muted">الحاجة للمعايرة</span>
                <b className={`num ${history.filter((h) => h.actual).length >= 3 ? 'text-pos' : 'text-warn'}`}>{history.filter((h) => h.actual).length >= 3 ? 'غنية' : 'مبدئية'}</b>
              </div>
            </div>
            <button className="btn btn-outline btn-sm" style={{ marginTop: 12, width: '100%' }} onClick={() => navigate('history')} type="button">
              إدارة السجل <ArrowLeft size={13} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Hint({ icon: Icon, text }: { icon: typeof Info; text: string }) {
  return (
    <div className="row" style={{ gap: 9, alignItems: 'flex-start' }}>
      <Icon size={14} style={{ color: 'var(--brand)', marginTop: 2, flexShrink: 0 }} />
      <span className="small dim" style={{ lineHeight: 1.65 }}>{text}</span>
    </div>
  );
}
