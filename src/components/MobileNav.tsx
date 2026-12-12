import { Brain, CircleHelp, ClockArrowDown, Radar, ScanSearch, User, WandSparkles } from 'lucide-react';
import { useApp, type Route } from '../state/context';

const ITEMS: Array<{ id: Route; label: string; icon: typeof Radar }> = [
  { id: 'home', label: 'الرئيسية', icon: Radar },
  { id: 'create', label: 'تحليل', icon: WandSparkles },
  { id: 'results', label: 'النتائج', icon: ScanSearch },
  { id: 'history', label: 'سجلي', icon: ClockArrowDown },
  { id: 'training', label: 'التدريب', icon: Brain },
  { id: 'profile', label: 'ملفي', icon: User },
];

/** شريط تنقل سفلي للشاشات الصغيرة — يمنح الوصول لكل الأقسام بإبهام واحد */
export function MobileNav() {
  const { route, navigate } = useApp();
  return (
    <nav className="mobile-tabbar no-print" aria-label="التنقل السريع">
      {ITEMS.map((item) => {
        const Icon = item.icon;
        const active = route === item.id;
        return (
          <button
            key={item.id}
            type="button"
            className={`mobile-tab ${active ? 'active' : ''}`}
            onClick={() => navigate(item.id)}
            aria-current={active ? 'page' : undefined}
          >
            <Icon size={19} />
            <span>{item.label}</span>
          </button>
        );
      })}
      <button
        type="button"
        className={`mobile-tab ${route === 'help' ? 'active' : ''}`}
        onClick={() => navigate('help')}
        aria-current={route === 'help' ? 'page' : undefined}
      >
        <CircleHelp size={19} />
        <span>الدليل</span>
      </button>
    </nav>
  );
}
