import { Component, type ErrorInfo, type ReactNode } from 'react';
import { CircleExclamationPoint, RefreshCw, Download } from 'lucide-react';

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // لا نرسل أي شيء لأي خادم — نسجل محلياً فقط
    console.error('SadaScope error:', error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="container" style={{ paddingBlock: 80, maxWidth: 640 }}>
          <div className="card col" style={{ gap: 16, alignItems: 'center', textAlign: 'center' }}>
            <div className="feature-icon" style={{ background: 'var(--neg-soft)', color: 'var(--neg)', borderColor: 'rgba(248,113,113,.3)', width: 54, height: 54 }}>
              <CircleExclamationPoint size={26} />
            </div>
            <h2>حدث خطأ غير متوقع</h2>
            <p className="dim" style={{ fontSize: '.9rem', lineHeight: 1.8 }}>
              بياناتك المحلية محفوظة في متصفحك. يمكنك إعادة التحميل أو مسح البيانات مؤقتاً للعودة.
            </p>
            <pre className="small" style={{ background: 'var(--bg-input)', padding: 12, borderRadius: 8, width: '100%', overflow: 'auto', direction: 'ltr', textAlign: 'left', color: 'var(--neg)' }}>
              {this.state.error.message}
            </pre>
            <div className="row wrap" style={{ justifyContent: 'center' }}>
              <button className="btn btn-primary" onClick={() => window.location.reload()} type="button">
                <RefreshCw size={15} /> إعادة التحميل
              </button>
              <button className="btn btn-outline" onClick={() => { try { localStorage.clear(); } catch { /* ignore */ } window.location.reload(); }} type="button">
                <Download size={15} /> مسح البيانات وإعادة البدء
              </button>
            </div>
            <span className="tiny muted">SadaScope يعمل محلياً — لا تُرسل هذه الرسالة إلى أي مكان.</span>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
