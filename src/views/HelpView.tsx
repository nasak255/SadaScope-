import {
  BookOpen, BrainCircuit, CircleCheck, CircleQuestionMark, Code, Download, Gauge, Globe, Info, Laptop,
  ListChecks, Lock, MousePointerClick, Play, ScanSearch, ShieldCheck, Smartphone, Upload,
} from 'lucide-react';
import { useApp } from '../state/context';

export function HelpView() {
  const { navigate } = useApp();
  return (
    <div className="view">
      <div className="view-header">
        <div className="view-title">
          <div className="eyebrow"><BookOpen size={14} /> الدليل</div>
          <h1>كيف يعمل SadaScope؟</h1>
          <p className="view-subtitle">شرح شفاف للمنهجية، خطوات الاستخدام، خصوصية البيانات، وإجابات عن الأسئلة الشائعة.</p>
        </div>
        <button className="btn btn-primary" onClick={() => navigate('create')} type="button"><Play size={15} /> جرّبه الآن</button>
      </div>

      <div className="help-grid">
        <div className="help-card">
          <h3><MousePointerClick size={17} /> كيف تستخدمه؟</h3>
          <ol>
            <li><b>أضف عنواناً ووصفاً</b> — يمكنك اختيار تصنيف يدوياً أو تركه تلقائياً.</li>
            <li><b>ارفع صورة أو فيديو (اختياري)</b> — يُحلَّل الإطار المتوسط/الإطارات محلياً على جهازك.</li>
            <li><b>راقب المعاينة الحية</b> — التوقع يُحسب أثناء الكتابة.</li>
            <li><b>افتح التقرير الكامل</b> — توقعات 10 منصات، مشاعر، توصيات، ووقت نشر.</li>
            <li><b>سجّل النتائج الفعلية</b> — بعد النشر، ليتعلم النموذج من واقعك.</li>
          </ol>
        </div>

        <div className="help-card">
          <h3><Gauge size={17} /> كيف تُحسب التوقعات؟</h3>
          <ul>
            <li>نستخرج <b>23 ميزة</b>: قوة الهوك، الوضوح، CTA، الهاشتاقات، الإضاءة والتباين والتشبع والحركة في الوسائط، طول الفيديو، التوقيت، نص سياسي…</li>
            <li>كل ميزة تتحول إلى <b>معامل مضاعف</b> بحدود معلنة، تُطبَّق على خط أساس لكل منصة مستمد من تقارير Buffer 2025/2026 و Socialinsider 2026.</li>
            <li><b>فترة الثقة 80%</b> تُحسب عبر محاكاة مونت كارلو ببذرة مشتقة من المحتوى (قابلة للتكرار).</li>
            <li>الأرقام <b>تقديرية تعليمية</b> وليست وعداً أو ضماناً للأداء.</li>
          </ul>
        </div>

        <div className="help-card">
          <h3><Upload size={17} /> ماذا يحدث عند رفع فيديو؟</h3>
          <ul>
            <li>يُقرأ الملف عبر <code>URL.createObjectURL</code> محلياً في المتصفح.</li>
            <li>نلتقط حتى 6 إطارات مصغّرة (96px) ونحسب الإضاءة/التباين/التشبع/حدة الحواف/البشرة/الحركة.</li>
            <li>لا يخرج الفيديو ولا أي إطار من جهازك، ولا يُحفظ في localStorage.</li>
            <li>الحد الأقصى 200MB، وصيغ MP4/WebM مدعومة دائماً.</li>
          </ul>
        </div>

        <div className="help-card">
          <h3><BrainCircuit size={17} /> كيف تُحلل المشاعر؟</h3>
          <ul>
            <li>معجم عربي/متعدد اللغات لـ <b>10 مشاعر</b> (فرح، ثقة، دهشة، حزن، غضب، خوف، نفور، ترقب، فضول، إعجاب).</li>
            <li>يشمل الإيموجي، المبالغة، وعلامات التعجب، ويكشف اللهجة (خليجية/مصرية/شامية/فصحى).</li>
            <li>يمكن تفعيل نموذج BERT متعدد اللغات محلياً لدقة أعلى بدون إنترنت.</li>
          </ul>
        </div>

        <div className="help-card">
          <h3><Lock size={17} /> الخصوصية بالتفصيل</h3>
          <ul>
            <li><b>لا خوادم:</b> كل التحليل في المتصفح، لا يُرسل أي ملف أو نص.</li>
            <li><b>لا حسابات:</b> معرّف محلي مجهول للتخزين فقط.</li>
            <li><b>لا كوكيز تتبّع:</b> لا توجد أدوات تحليلات تابعة لطرف ثالث.</li>
            <li><b>اختياري تماماً:</b> ميزة المساعد الذكي (Pollinations) تُرسل النص فقط بعد موافقة صريحة، ويمكن تعطيلها.</li>
            <li><b>تحكم كامل:</b> تصدير/حذف كل بياناتك من الإعدادات.</li>
          </ul>
        </div>

        <div className="help-card">
          <h3><Globe size={17} /> المساعد الذكي المفتوح</h3>
          <ul>
            <li><b>Pollinations AI</b> منصة مفتوحة المصدر (GitHub/AGPL) بواجهة OpenAI-compatible.</li>
            <li>النموذج الافتراضي <b>GPT-OSS 20B</b> مفتوح الأوزان، مجاني بلا مفتاح (حدود معدل).</li>
            <li>بديل محلي كامل: <b>Qwen2.5</b> عبر Transformers.js/WebGPU — يلزم تنزيل مرة واحدة فقط.</li>
            <li>قد لا تكون الخدمة متاحة في كل الشبكات — SadaScope يعمل دائماً بدونه.</li>
          </ul>
        </div>
      </div>

      <div className="card section">
        <div className="card-title"><Code size={16} /> التشغيل المحلي والتطوير</div>
        <div className="col" style={{ gap: 10 }}>
          <p className="small dim" style={{ lineHeight: 1.8 }}>
            SadaScope تطبيق Vite + React + TypeScript بالكامل. لا قاعدة بيانات، لا خادم خلفي، ولا متغيرات بيئة.
          </p>
          <pre style={{ background: 'var(--bg-input)', border: '1px solid var(--line)', borderRadius: 10, padding: 14, fontSize: '.8rem', direction: 'ltr', textAlign: 'left', overflow: 'auto', color: 'var(--text-dim)', fontFamily: 'var(--font-mono)' }}>{`git clone https://github.com/nasak255/SadaScope-.git
cd SadaScope-
npm install
npm run dev        # http://localhost:5173
npm test           # 120+ اختبار للمحرك والواجهة
npm run build      # إنتاج dist/ قابل للاستضافة بأي خادم ثابت`}</pre>
          <p className="tiny muted" style={{ lineHeight: 1.8 }}>
            <Info size={11} style={{ display: 'inline' }} /> النموذج المحلي يحتاج الأصول في <code>public/ort</code> (تُنسخ تلقائياً عند البناء) وملفات النموذج تُنزَّل من Hugging Face مرة واحدة ثم تُخزَّن في المتصفح.
          </p>
        </div>
      </div>

      <div className="card section">
        <div className="card-title"><CircleQuestionMark size={16} /> أسئلة شائعة</div>
        <div className="col" style={{ gap: 0 }}>
          {FAQ.map((f, i) => (
            <details className="faq-item" key={i}>
              <summary>{f.q}</summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </div>

      <div className="innovation-grid section">
        <div className="innovation">
          <b><ScanSearch size={15} /> معاينة حية فورية</b>
          <span>توقع يتحدّث أثناء كتابتك مع مؤشرات مصغّرة لكل منصة.</span>
        </div>
        <div className="innovation">
          <b><ListChecks size={15} /> حلقة معايرة محلية</b>
          <span>سجّل النتائج الفعلية فيتكيّف المحرك مع جمهورك بلا أي خدمة خارجية.</span>
        </div>
        <div className="innovation">
          <b><Smartphone size={15} /> خطط نشر متسلسلة</b>
          <span>من أين تبدأ، متى تنشر، وأين تؤجل — مع أفضل الساعات لكل منصة.</span>
        </div>
        <div className="innovation">
          <b><CircleCheck size={15} /> شفافية كاملة</b>
          <span>كل معامل مؤثر يظهر بنسبته، مع تحذيرات السبام والسياسة.</span>
        </div>
        <div className="innovation">
          <b><Laptop size={15} /> يعمل دون إنترنت</b>
          <span>بعد التحميل الأول، التحليل الأساسي يعمل بلا شبكة إطلاقاً.</span>
        </div>
        <div className="innovation">
          <b><Download size={15} /> تصدير وطباعة</b>
          <span>تقرير JSON وطباعة PDF للعرض على العميل أو الفريق.</span>
        </div>
      </div>

      <div className="row wrap" style={{ marginTop: 24, justifyContent: 'center', gap: 10 }}>
        <a className="btn btn-outline" href="https://github.com/nasak255/SadaScope-" target="_blank" rel="noreferrer noopener">
          <Code size={15} /> المستودع
        </a>
        <button className="btn btn-ghost" onClick={() => navigate('settings')} type="button"><ShieldCheck size={15} /> إعدادات الخصوصية</button>
      </div>
    </div>
  );
}

const FAQ: Array<{ q: string; a: string }> = [
  {
    q: 'هل تُرسل بياناتي إلى أي خادم؟',
    a: 'لا، التطبيق كله يعمل في المتصفح. البيانات تُخزن في localStorage فقط. الاستثناء الوحيد هو ميزة المساعد الذكي الاختيارية (Pollinations)، ولا تُرسل إلا النص بعد موافقتك الصريحة، إضافة إلى النموذج المحلي الذي لا يُرسل شيئاً.',
  },
  {
    q: 'ما دقة التوقعات؟',
    a: 'التوقعات مستندة إلى معايير صناعية منشورة (Buffer و Socialinsider) ونموذج ترجيح. فترة الثقة 80% توضح عدم اليقين. كلما سجلت نتائج فعلية أكثر، زادت دقة التوقعات المستقبلية عبر المعايرة التلقائية. لا توجد أداة تضمن النتائج.',
  },
  {
    q: 'هل يمكنني استخدامه دون إنترنت؟',
    a: 'نعم — المحرك الأساسي (التوقع، المشاعر، التصنيف، التوصيات) يعمل كاملاً دون شبكة. المساعد الذكي (Pollinations) يحتاج شبكة، بينما النموذج المحلي بعد تنزيله يحتاج ذاكرة جهازك فقط.',
  },
  {
    q: 'ما الفرق بين SadaScope و أدوات التوقع السحابية؟',
    a: 'SadaScope: مفتوح المصدر، مجاني، لا حسابات، معالجة محلية 100%، قابل للاستضافة الذاتية، وتقارير شفافة. الأدوات السحابية ترسل محتواك لخوادمها وتتقاضى غالباً اشتراكاً وتطلب حسابات.',
  },
  {
    q: 'هل يدعم لغات غير العربية؟',
    a: 'نعم، يكشف 18 لغة تلقائياً ويحلل المشاعر والتصنيف في الغالبية منها. اللهجات العربية (خليجية/مصرية/شامية/مغاربية) تُكشف أيضاً وتؤثر على التوصيات.',
  },
  {
    q: 'كيف أساهم في المشروع؟',
    a: 'المشروع مفتوح المصدر بترخيص MIT على GitHub. يمكنك فتح Issues، إرسال Pull Requests، أو تحسين القواميس والمنصات. كل شيء في المستودع: https://github.com/nasak255/SadaScope-',
  },
];
