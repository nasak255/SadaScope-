/** أدوات مساعدة عامة — بلا أي تبعيات خارجية. */

export function clamp(n: number, min: number, max: number): number {
  return n < min ? min : n > max ? max : n;
}

export function round(n: number, digits = 0): number {
  const f = Math.pow(10, digits);
  return Math.round(n * f) / f;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

/** مولد أرقام شبه عشوائي ثابت البذرة (mulberry32) — يضمن نتائج قابلة للتكرار. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** بصمة نصية بسيطة (FNV-1a) لتوليد بذرة ثابتة للنص. */
export function hashText(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** أرقام موحّدة باللاتينية (أوضح داخل الواجهة العربية المتداخلة) */
export function formatNumber(n: number): string {
  if (!Number.isFinite(n)) return '—';
  if (n >= 1_000_000) return `${round(n / 1_000_000, 1)}M`;
  if (n >= 10_000) return `${round(n / 1000, 1)}K`;
  if (n >= 1000) return `${round(n / 1000, 2)}K`;
  return `${Math.round(n)}`;
}

/** تكبير/تصغير آمن: يوفر مساحة الشاشة لبطاقات المنصات */
export function fitSize(n: number): string {
  return formatNumber(n);
}

export function formatPercent(n: number, digits = 1): string {
  return `${round(n * 100, digits)}%`;
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '—';
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return m > 0 ? `${m}:${String(s).padStart(2, '0')}` : `0:${String(s).padStart(2, '0')}`;
}

export function formatBytes(bytes: number): string {
  if (!bytes) return '—';
  const units = ['B', 'KB', 'MB', 'GB'];
  let i = 0;
  let v = bytes;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${round(v, 1)} ${units[i]}`;
}

export function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

/** استخراج JSON من نص قد يحتوي شرحاً أو أكواد markdown. */
export function extractJson<T = unknown>(raw: string): T | null {
  const text = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '');
  try {
    return JSON.parse(text) as T;
  } catch {
    /* fall through */
  }
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start >= 0 && end > start) {
    try {
      return JSON.parse(text.slice(start, end + 1)) as T;
    } catch {
      return null;
    }
  }
  return null;
}

/** تنويعات مختصرة على المتجهات لمقارنة النسب. */
export function pctChange(from: number, to: number): number {
  if (!from) return 0;
  return (to - from) / from;
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** تقسيم آمن لملفات كسولة */
export async function withTimeout<T>(promise: Promise<T>, ms: number, message = 'انتهت مهلة العملية'): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
