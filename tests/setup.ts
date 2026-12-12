// إعداد مشترك للاختبارات — بيئة Node للاختبارات المنطقية وjsdom لاختبارات الواجهة.
import '@testing-library/jest-dom/vitest';

// jsdom يفتقد matchMedia و ResizeObserver و canvas (تُستخدم في الواجهة)
if (typeof window !== 'undefined') {
  if (!window.matchMedia) {
    window.matchMedia = ((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    })) as typeof window.matchMedia;
  }
  if (!('ResizeObserver' in window)) {
    class RO { observe() {} unobserve() {} disconnect() {} }
    (window as unknown as { ResizeObserver: typeof RO }).ResizeObserver = RO;
  }
  if (!window.HTMLCanvasElement.prototype.getContext) {
    window.HTMLCanvasElement.prototype.getContext = (() => null) as unknown as typeof window.HTMLCanvasElement.prototype.getContext;
  }
  if (!window.scrollTo) window.scrollTo = (() => {}) as typeof window.scrollTo;
}
