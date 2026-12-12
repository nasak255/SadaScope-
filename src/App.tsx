import { useEffect } from 'react';
import { useApp } from './state/context';
import { TopBar } from './components/TopBar';
import { Footer } from './components/Footer';
import { MobileNav } from './components/MobileNav';
import { ToastStack } from './components/Toast';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomeView } from './views/HomeView';
import { CreateView } from './views/CreateView';
import { ResultsView } from './views/ResultsView';
import { ProfileView } from './views/ProfileView';
import { HistoryView } from './views/HistoryView';
import { SettingsView } from './views/SettingsView';
import { HelpView } from './views/HelpView';
import { TrainingView } from './views/TrainingView';

export function App() {
  const { route, settings } = useApp();

  useEffect(() => {
    const names: Record<string, string> = {
      home: 'الرئيسية', create: 'تحليل جديد', results: 'النتائج', profile: 'ملفي', history: 'سجلي',
      training: 'تدريب التوقع', settings: 'الإعدادات', help: 'الدليل',
    };
    document.title = `SadaScope — ${names[route] ?? 'استشراف المحتوى'}`;
  }, [route]);

  return (
    <ErrorBoundary>
      <div className={`app ${settings.reduceMotion ? 'reduce-motion' : ''}`}>
        <a href="#main" className="skip-link">تخطَّ إلى المحتوى</a>
        <TopBar />
        <main id="main" className="main" tabIndex={-1}>
          <div className="container">
            {route === 'home' && <HomeView />}
            {route === 'create' && <CreateView />}
            {route === 'results' && <ResultsView />}
            {route === 'profile' && <ProfileView />}
            {route === 'history' && <HistoryView />}
            {route === 'training' && <TrainingView />}
            {route === 'settings' && <SettingsView />}
            {route === 'help' && <HelpView />}
          </div>
        </main>
        <Footer />
        <MobileNav />
        <ToastStack />
      </div>
    </ErrorBoundary>
  );
}
