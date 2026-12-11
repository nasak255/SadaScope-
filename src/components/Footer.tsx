import { Heart, Scale, ShieldCheck, Code } from 'lucide-react';
import { useApp } from '../state/context';

export function Footer() {
  const { navigate } = useApp();
  return (
    <footer className="footer no-print">
      <div className="container footer-inner">
        <div className="row" style={{ gap: 8 }}>
          <ShieldCheck size={15} style={{ color: 'var(--pos)' }} />
          <span>SadaScope — مفتوح المصدر (MIT). كل تحليل يعمل داخل متصفحك؛ لا خوادم ولا تتبّع.</span>
        </div>
        <div className="footer-links">
          <button className="btn btn-ghost btn-sm" onClick={() => navigate('help')} type="button">كيف يعمل؟</button>
          <button className="btn btn-ghost btn-sm" onClick={() => navigate('settings')} type="button">الخصوصية</button>
          <a className="btn btn-ghost btn-sm" href="https://github.com/nasak255/SadaScope-" target="_blank" rel="noreferrer noopener">
            <Code size={14} /> GitHub
          </a>
          <span className="row" style={{ gap: 5, fontSize: '.78rem', color: 'var(--text-mute)' }}>
            <Heart size={12} style={{ color: 'var(--pink)' }} /> بالعربية
            <Scale size={12} style={{ marginInlineStart: 6 }} /> MIT
          </span>
        </div>
      </div>
    </footer>
  );
}
