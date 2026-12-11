/**
 * خطاف التحليل: يبني التحليل الثقيل داخل مؤقت لتجنب تجميد الواجهة.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { runFullAnalysis, type FullAnalysis } from './analysis';
import type { Category } from '../core/constants';
import type { MediaMeta, Goal, HistoryEntry } from './types';

export type AnalysisState =
  | { status: 'idle' }
  | { status: 'running' }
  | { status: 'ready'; result: FullAnalysis }
  | { status: 'error'; message: string };

export function useAnalysis(history: HistoryEntry[]) {
  const [state, setState] = useState<AnalysisState>({ status: 'idle' });
  const timer = useRef<number | null>(null);
  const requestId = useRef(0);

  const analyze = useCallback(
    (params: { title: string; caption: string; category: Category | 'auto'; goal: Goal; media: MediaMeta | null }) => {
      if (timer.current) window.clearTimeout(timer.current);
      const id = ++requestId.current;
      setState({ status: 'running' });
      timer.current = window.setTimeout(() => {
        try {
          const result = runFullAnalysis({ ...params, history });
          if (requestId.current !== id) return;
          setState({ status: 'ready', result });
          if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('sadascope:analysis-ready', { detail: result }));
        } catch (err) {
          if (requestId.current !== id) return;
          setState({ status: 'error', message: err instanceof Error ? err.message : 'فشل التحليل' });
        }
      }, 220);
    },
    [history],
  );

  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current);
  }, []);

  return { state, analyze };
}

/** debounce بسيط لتحديث التحليل تلقائياً */
export function useDebounced<T>(value: T, delay = 450): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(t);
  }, [value, delay]);
  return debounced;
}
