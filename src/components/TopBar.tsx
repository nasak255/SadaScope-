import { Brain, ChevronLeft, CircleHelp, Radar, ScanSearch, Settings2, User, WandSparkles, Wifi, WifiOff, ClockArrowDown } from 'lucide-react';
import { useState, useEffect } from 'react';
import { useApp, type Route } from '../state/context';
import { Brand } from './Logo';
import { localIdentity } from '../state/storage';

const NAV: Array<{ id: Route; label: string; icon: typeof Radar }> = [
  { id: 'home', label: 'الرئيسية', icon: Radar },
  { id: 'create', label: 'تحليل جديد', icon: WandSparkles },
  { id: 'results', label: 'النتائج', icon: ScanSearch },
  { id: 'history', label: 'سجلي', icon: ClockArrowDown },
  { id: 'training', label: 'التدريب', icon: Brain },
  { id: 'profile', label: 'ملفي', icon: User },
  { id: 'help', label: 'الدليل', icon: CircleHelp },
];

export function TopBar() {
  const { route, navigate, history } = useApp();
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  const [identity, setIdentity] = useState('');

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    setIdentity(localIdentity().replace('local_', ''));
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  const go = (r: Route) => navigate(r);

  return (
    <header className="topbar no-print">
      <div className="container topbar-inner">
        <button onClick={() => go('home')} style={{ background: 'none', border: 0, padding: 0 }} aria-label="الرئيسية — SadaScope">
          <Brand />
        </button>
        <nav className="nav" aria-label="التنقل الرئيسي">
          {NAV.map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            return (
              <button
                key={item.id}
                className={`nav-item ${active ? 'active' : ''}`}
                onClick={() => go(item.id)}
                aria-current={active ? 'page' : undefined}
                type="button"
              >
                <Icon size={15} />
                {item.label}
                {item.id === 'history' && history.length > 0 && <span className="count" style={{ fontSize: '.65rem', opacity: 0.8 }}>{history.length}</span>}
              </button>
            );
          })}
        </nav>
        <div className="topbar-actions">
          <div className={`privacy-pill ${online ? '' : 'offline'}`} data-tip={online ? 'كل التحليل يعمل داخل جهازك — لا حسابات ولا تتبّع' : 'أنت غير متصل — SadaScope يعمل بالكامل دون إنترنت'}>
            {online ? <Wifi size={12} /> : <WifiOff size={12} />}
            <span>{online ? 'محلي 100%' : 'وضع دون اتصال'}</span>
          </div>
          {identity && (
            <div className="user-badge" data-tip="معرّف محلي مجهول — لا يُرسل لأي جهة">
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--pos)', display: 'inline-block' }} />
              #{identity.slice(0, 5)}
            </div>
          )}
          <button className="btn btn-ghost btn-icon btn-sm" onClick={() => go('settings')} aria-label="الإعدادات" type="button" data-tip="الإعدادات">
            <Settings2 size={17} />
          </button>
          <button className="btn btn-ghost btn-icon btn-sm" onClick={() => go('create')} aria-label="تحليل جديد" type="button" data-tip="تحليل جديد">
            <ChevronLeft size={17} style={{ transform: 'rotate(180deg)' }} />
          </button>
        </div>
      </div>
    </header>
  );
}
