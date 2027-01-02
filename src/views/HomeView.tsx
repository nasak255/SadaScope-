import {
  ArrowLeft, BrainCircuit, ChartLine, CircleCheck, Clock, Fingerprint, Lock, Play, Radar, ScanEye, ShieldCheck,
  Sparkles, Smartphone, TrendingUp, Upload, Users, WandSparkles,
} from 'lucide-react';
import { useApp } from '../state/context';
import { PlatformIcon } from '../components/PlatformIcon';
import { CATEGORY_ORDER, type Category } from '../core/constants';
import { CategoryIcon } from '../components/CategoryIcon';
import { ListChecks, Store } from 'lucide-react';
import { PLATFORMS } from '../core/platforms';
import { useState } from 'react';

export const CATEGORY_LABELS: Record<Category, { ar: string }> = {
  comedy: { ar: 'كوميدي' }, marketing: { ar: 'تسويقي' }, educational: { ar: 'تعليمي' }, news: { ar: 'أخبار' },
  lifestyle: { ar: 'لايف ستايل' }, tech: { ar: 'تقني' }, food: { ar: 'طعام' }, travel: { ar: 'سفر' },
  motivational: { ar: 'تحفيزي' }, music: { ar: 'موسيقى' }, sports: { ar: 'رياضة' }, gaming: { ar: 'ألعاب' },
  fashion: { ar: 'أزياء' }, beauty: { ar: 'جمال' }, finance: { ar: 'مالية' }, parenting: { ar: 'أسرة' },
  art: { ar: 'فن' }, religion: { ar: 'إيماني' }, cars: { ar: 'سيارات' }, pets: { ar: 'حيوانات' },
  storytelling: { ar: 'سرد قصصي' }, challenge: { ar: 'تحديات' }, fitness: { ar: 'لياقة' }, science: { ar: 'علوم' },
};

export function categoryLabel(c: Category): string {
  return CATEGORY_LABELS[c]?.ar ?? c;
}

const HERO_PLATFORM_IDS = ['tiktok', 'instagram', 'linkedin', 'x'] as const;

export function HomeView() {
  const { navigate, setDraft, notify } = useApp();
  const [activeCategory, setActiveCategory] = useState<Category>('comedy');
  const topPlatforms = PLATFORMS.filter((p) => (HERO_PLATFORM_IDS as readonly string[]).includes(p.id));

  const startWithIdea = (category: Category) => {
    setDraft({
      id: `draft-${Date.now()}`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      title: '',
      caption: '',
      category,
      goal: 'engagement',
      media: null,
    });
    navigate('create');
    notify(`اخترنا لك تصنيف "${categoryLabel(category)}" — ابدأ الكتابة`, 'info');
  };

  return (
    <div className="view">
      {/* ===================== Hero ===================== */}
      <section className="hero">
        <div className="hero-copy fade-up">
          <div className="eyebrow">
            <Radar size={14} /> استشراف المحتوى — قبل النشر
          </div>
          <h1 className="hero-title">
            قبل أن تنشر، <em>اعرف أداءك</em> تقريباً
          </h1>
          <p className="hero-lead">
            SadaScope منصة مفتوحة المصدر تقرأ عنوانك ووصفك ووسائطك داخل متصفحك، ثم تعطيك توقعاً للمشاهدات والتفاعل على
            كل منصة — مع تصنيف المحتوى، تحليل المشاعر، أفضل منصة للنشر، وخطة توصيات قابلة للتنفيذ. <b>بخصوصية كاملة.</b>
          </p>
          <div className="hero-actions">
            <button className="btn btn-primary btn-lg" onClick={() => navigate('create')} type="button">
              <Upload size={18} /> ابدأ تحليلاً الآن
            </button>
            <button className="btn btn-outline btn-lg" onClick={() => navigate('help')} type="button">
              كيف يعمل؟
            </button>
          </div>
          <div className="hero-stats">
            <div className="hero-stat">
              <b>0</b>
              <span>خادم يتلقى ملفاتك</span>
            </div>
            <div className="hero-stat">
              <b>9</b>
              <span>منصات تُقيَّم لكل محتوى</span>
            </div>
            <div className="hero-stat">
              <b>48</b>
              <span>ساعة منحنى انتشار متوقع</span>
            </div>
            <div className="hero-stat">
              <b>18</b>
              <span>لغة تُكتشف تلقائياً</span>
            </div>
          </div>
        </div>

        <div className="hero-visual fade-in" aria-hidden="true">
          <div className="scope-orbit" />
          <div className="scope-orbit" />
          <div className="scope-core">
            <b>87<small style={{ fontSize: '0.5em' }}>/100</small></b>
            <span>قوة المحتوى المتوقعة</span>
            <span style={{ color: 'var(--brand)', fontFamily: 'var(--font-mono)', fontSize: '.62rem' }}>± 14%</span>
          </div>
          <div className="orbit-node n1">
            <Fingerprint size={16} style={{ color: 'var(--brand)' }} />
            <span>محلي 100%</span>
          </div>
          <div className="orbit-node n2">
            <PlatformIcon id="tiktok" size={16} color="var(--p-tiktok)" />
            <span>تيك توك</span>
          </div>
          <div className="orbit-node n3">
            <PlatformIcon id="instagram" size={16} color="var(--p-instagram)" />
            <span>إنستغرام</span>
          </div>
          <div className="orbit-node n4">
            <PlatformIcon id="linkedin" size={16} color="var(--p-linkedin)" />
            <span>لينكدإن</span>
          </div>
        </div>
      </section>

      {/* ===================== Features ===================== */}
      <section className="section">
        <div className="section-head">
          <h2 className="section-title"><Sparkles size={18} /> ماذا يقدّم SadaScope؟</h2>
        </div>
        <div className="feature-grid">
          <div className="feature">
            <div className="feature-icon"><TrendingUp size={20} /></div>
            <h3>توقّع النتائج قبل النشر</h3>
            <p>نطاقات متوقعة للمشاهدات، التفاعل، المشاركات والحفظ على 9 منصات، مع فترة ثقة صريحة ونمو متوقع.</p>
          </div>
          <div className="feature">
            <div className="feature-icon"><BrainCircuit size={20} /></div>
            <h3>تحليل المشاعر</h3>
            <p>معجم عربي/متعدد اللغات يكشف النبرة (10 مشاعر) والانفعال والإيموجي، مع اقتراح نبرة مناسبة للجمهور.</p>
          </div>
          <div className="feature">
            <div className="feature-icon"><Store size={20} /></div>
            <h3>أفضل منصة لمحتواك</h3>
            <p>مقارنة مرجّحة بين المنصات حسب نوع المحتوى وجمهورك وهدفك — وصل أولاً للمنصة الأكثر توافقاً.</p>
          </div>
          <div className="feature">
            <div className="feature-icon"><Upload size={20} /></div>
            <h3>ارفع صورة أو فيديو محلياً</h3>
            <p>نستخرج الإضاءة والتباين والتشبع والحركة ونسبة الوجوه من الوسائط — دون رفعها إلى أي مكان.</p>
          </div>
          <div className="feature">
            <div className="feature-icon"><ListChecks size={20} /></div>
            <h3>توصيات بخطوات</h3>
            <p>خطة عمل تنفيذية: هوك، وصف بديل، دعوة لتفاعل، هاشتاقات، أفضل ساعة نشر، وتحذيرات السبام.</p>
          </div>
          <div className="feature">
            <div className="feature-icon"><Users size={20} /></div>
            <h3>ملفك وجمهورك</h3>
            <p>عدّد متابعيك على كل منصة وجمهورك المستهدف لتُعرّف التوقعات على حسابك الشخصي لا المتوسط.</p>
          </div>
          <div className="feature">
            <div className="feature-icon"><ChartLine size={20} /></div>
            <h3>معايرة من واقعك</h3>
            <p>سجّل النتائج الفعلية بعد النشر، فيتعلم SadaScope محلياً ويصحح توقعاته لتقترب من أدائك الحقيقي.</p>
          </div>
          <div className="feature">
            <div className="feature-icon"><ShieldCheck size={20} /></div>
            <h3>خصوصية من التصميم</h3>
            <p>لا حسابات، لا كوكيز تتبّع، ولا خوادم. يمكنك تصدير بياناتك أو حذفها بضغطة — كل شيء في جهازك.</p>
          </div>
        </div>
      </section>

      {/* ===================== Categories quick start ===================== */}
      <section className="section">
        <div className="section-head">
          <h2 className="section-title"><WandSparkles size={18} /> ابدأ من تصنيفك</h2>
          <span className="tiny muted">اضغط أي تصنيف لتبدأ في مسودّة جديدة فوراً</span>
        </div>
        <div className="category-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(108px, 1fr))' }}>
          {CATEGORY_ORDER.map((c) => (
            <button
              key={c}
              className="category-btn"
              aria-pressed={activeCategory === c}
              onMouseEnter={() => setActiveCategory(c)}
              onClick={() => startWithIdea(c)}
              type="button"
            >
              <CategoryIcon category={c} size={18} />
              {categoryLabel(c)}
            </button>
          ))}
        </div>
      </section>

      {/* ===================== Platforms ===================== */}
      <section className="section">
        <div className="section-head">
          <h2 className="section-title"><Smartphone size={18} /> المنصات المدعومة</h2>
          <span className="tiny muted">معدلات التفاعل المرجعية من تقارير Buffer و Socialinsider (2025–2026)</span>
        </div>
        <div className="grid g4">
          {topPlatforms.map((platform) => (
            <div key={platform.id} className="card-flat" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
             <div className="platform-icon" style={{ background: platform.gradient, border: 'none' }}>
                <PlatformIcon id={platform.id} size={18} color="#fff" />
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: '.9rem' }}>{platform.nameAr}</div>
                <div className="tiny muted" style={{ fontFamily: 'var(--font-mono)', direction: 'ltr', textAlign: 'right' }}>
                  {(platform.medianEngagement * 100).toFixed(1)}% متوسط التفاعل
                </div>
              </div>
            </div>
          ))}
        </div>
        <p className="hint" style={{ marginTop: 10 }}>
          + يوتيوب شورتس، فيسبووك، عثريدً, سناب شات، بنترست — كل منصة تُقيَّم حسب نوع وسائطك وتصنيف مجتواك.
        </p>
      </section>

      {/* ===================== Privacy ===================== */}
      <section className="section">
        <div className="section-head">
          <h2 className="section-title"><Lock size={18} /> الخصوصية ليصته ميزة إضافية — بل الأساس</h2>
        </div>
        <div className="trust-row">
          <div className="trust-item">
            <Fingerprint size={18} />
            <div>
              <b>معالجة داخل المتوصفح</b>
              <span>توقّع الأداء وتحليل المشاعر ومنحنيات الانتشار وتُحسب بالكامل في جهازك عبر WebAssembly/JS.</span>
            </div>
          </div>
          <div className="trust-item">
            <CircleCheck size={18} />
            <div>
              <b>لا حسابات ولا تتبّع</b>
              <span>لا تسجيل، ولا كوكيز تحليلية، ولا إرسال لأي خادم. الملفات تُقرأ ثم تُهمل.</span>
            </div>
          </div>
          <div className="trust-item">
            <ShieldCheck size={18} />
            <div>
              <b>تحكّم كامل ببياناتك</b>
              <span>السجل والإعدادات في localStorage فقط، مع تصدير JSON وحذف كامل بضغطة.</span>
            </div>
          </div>
        </div>
      </section>

      {/* ===================== CTA ===================== */}
      <section className="section">
        <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 20, flexWrap: 'wrap', background: 'linear-gradient(120deg, var(--bg-panel) 0%, rgba(16,185,129,.08) 60%, var(--bg-panel) 100%)', borderColor: 'rgba(16,185,129,.3)' }}>
          <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
            <div className="feature-icon" style={{ width: 46, height: 46 }}>
              <ScanEye size={22} />
            </div>
            <div>
              <h3 style={{ marginBottom: 4 }}>جاهز لتختبر محتواك القادم؟</h3>
              <p className="dim" style={{ fontSize: '.88rem' }}>أول تحليل في أقل من دقيقة — يكفي عنوان ووصف.</p>
            </div>
          </div>
          <div className="row wrap">
            <button className="btn btn-primary" onClick={() => navigate('create')} type="button">
              <Play size={16} /> تحليل جديد <ArrowLeft size={15} />
            </button>
            <button className="btn btn-outline" onClick={() => navigate('history')} type="button">
              <Clock size={15} /> سجلي
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
