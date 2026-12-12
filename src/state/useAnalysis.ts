/**
 * خطاف التحليل: يبني التحليل الثقيل داخل مؤقت لتجنب تجميد الواجهة.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { runFullAnalysis, type FullAnalysis } from './analysis';
import type { TrainingSample } from '../core/learning';
import type { Category } from '../core/constants';
import type { MediaMeta, Goal, HistoryEntry } from './types';
import type { Profile } from './types';

export type AnalysisState =
  | { status: 'idle' }
  | { status: 'running' }
  | { status: 'ready'; result: FullAnalysis }
  | { status: 'error'; message: string };

/** العينات التي أضافها المستخدم يدوياً أو استوردها (تُقرأ مرة عند كل تحليل) */
export function readManualSamples(): TrainingSample[] {
  try {
    const raw = localStorage.getItem('sadascope:training-samples');
    const parsed = raw ? (JSON.parse(raw) as TrainingSample[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function useAnalysis(history: HistoryEntry[], profile?: Profile) {
  const [state, setState] = useState<AnalysisState>({ status: 'idle' });
  const timer = useRef<number | null>(null);
  const requestId = useRef(0);

  const analyze = useCallback(
    (params: { title: string; caption: string; category: Category | 'auto'; goal: Goal; media: MediaMeta | null; training?: TrainingSample[] }) => {
      if (timer.current) window.clearTimeout(timer.current);
      const id = ++requestId.current;
      setState({ status: 'running' });
      timer.current = window.setTimeout(() => {
        try {
          const manual = params.training ?? readManualSamples();
          const result = runFullAnalysis({
            ...params,
            history,
            training: manual,
            followers: profile?.followers,
            postsPerWeek: profile?.postingFrequency,
          });
          if (requestId.current !== id) return;
          setState({ status: 'ready', result });
          if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('sadascope:analysis-ready', { detail: result }));
        } catch (err) {
          if (requestId.current !== id) return;
          setState({ status: 'error', message: err instanceof Error ? err.message : 'فشل التحليل' });
        }
      }, 220);
    },
    [history, profile],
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
