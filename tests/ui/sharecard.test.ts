// @vitest-environment jsdom
import { describe, expect, it, beforeEach, vi } from 'vitest';
import { renderShareCard, downloadShareCard } from '../../src/core/shareCard';
import { runFullAnalysis } from '../../src/state/analysis';
import type { HistoryEntry } from '../../src/state/types';

const entry: HistoryEntry = {
  id: 'e-share', createdAt: new Date().toISOString(), title: 'عنوان بطاقة المشاركة', caption: 'وصف البطاقة', category: 'marketing', goal: 'reach',
  mediaKind: 'image', bestPlatforms: ['instagram', 'linkedin', 'tiktok'], topScore: 78,
  forecastSummary: [
    { platformId: 'instagram', score: 78, reach: 2400, confidence: [1400, 3800] },
    { platformId: 'linkedin', score: 74, reach: 1800, confidence: [1000, 2600] },
  ],
  sentimentLabel: 'positive', sentimentScore: 0.4,
};

const analysis = runFullAnalysis({ title: entry.title, caption: entry.caption, category: 'auto', goal: 'reach', media: null });

function stubCanvas(opts: { dataUrl?: string; nullCtx?: boolean } = {}) {
  const calls: string[] = [];
  const ctx = new Proxy({} as Record<string, unknown>, {
    get(_t, prop: string) {
      if (prop === 'measureText') return (text: string) => ({ width: text.length * 12 });
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => ({ addColorStop: () => {} });
      if (prop === 'canvas') return { width: 1200, height: 1500 };
      if (prop === 'fillStyle' || prop === 'strokeStyle' || prop === 'lineWidth' || prop === 'font' || prop === 'textAlign' || prop === 'direction' || prop === 'lineCap') return '';
      calls.push(String(prop));
      return () => {};
    },
    set() { return true; },
  });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(((() => (opts.nullCtx ? null : ctx)) as unknown) as typeof HTMLCanvasElement.prototype.getContext);
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(opts.dataUrl ?? 'data:image/png;base64,AAA');
  return calls;
}

describe('بطاقة المشاركة (Canvas)', () => {
  beforeEach(() => { vi.restoreAllMocks(); });

  it('ترسم البطاقة وتعيد Data URL لصورة PNG', () => {
    const calls = stubCanvas();
    const url = renderShareCard({ entry, prediction: analysis.prediction, sentiment: analysis.sentiment, recommendations: analysis.recommendations.recommendations });
    expect(url).toMatch(/^data:image\/png/);
    expect(calls).toContain('fillRect');
    expect(calls).toContain('fillText');
    expect(calls).toContain('arc');
  });

  it('تعيد سلسلة فارغة عند غياب سياق الرسم', () => {
    stubCanvas({ nullCtx: true });
    const url = renderShareCard({ entry, prediction: analysis.prediction, sentiment: analysis.sentiment, recommendations: [] });
    expect(url).toBe('');
  });

  it('تنزيل البطاقة ينجح مع إرفاق الرابط بالنقر', () => {
    stubCanvas();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const ok = downloadShareCard({ entry, prediction: analysis.prediction, sentiment: analysis.sentiment, recommendations: analysis.recommendations.recommendations });
    expect(ok).toBe(true);
    expect(click).toHaveBeenCalled();
  });

  it('تفشل بأمان إذا رفض المتصفح toDataURL', () => {
    stubCanvas();
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(() => { throw new Error('tainted'); });
    const ok = downloadShareCard({ entry, prediction: analysis.prediction, sentiment: analysis.sentiment, recommendations: [] });
    expect(ok).toBe(false);
  });
});
