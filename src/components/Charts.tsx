/**
 * رسوم بيانية SVG خفيفة بلا مكتبات — RTL-aware.
 */

import { useMemo, useId } from 'react';

/* ================================================================
   خط الانتشار مع فترة الثقة
   ================================================================ */
export interface Point {
  x: number;
  y: number;
}

export function buildCumulativeCurve(total: number, options?: { peak?: 'early' | 'mid' | 'late'; hours?: number; confidence?: [number, number] }): { main: Point[]; lo: Point[]; hi: Point[] } {
  const hours = options?.hours ?? 48;
  const peak = options?.peak ?? 'early';
  const points = 25;
  const main: Point[] = [];
  const lo: Point[] = [];
  const hi: Point[] = [];
  // منحنى لوجستي مع تشبع: 65% في أول 24 ساعة عادة لمنصات الفيديو القصير
  const tau = peak === 'early' ? 6.5 : peak === 'mid' ? 11 : 17;
  const share = peak === 'early' ? 0.66 : peak === 'mid' ? 0.55 : 0.44;
  for (let i = 0; i <= points; i++) {
    const x = (i / points) * hours;
    const base = 1 - Math.exp(-x / tau);
    const y = total * share * base + total * (1 - share) * Math.pow(base, 2.4);
    main.push({ x, y });
    const c = options?.confidence;
    const spread = c ? (c[1] - c[0]) / 2 : total * 0.35;
    lo.push({ x, y: Math.max(0, y - spread * Math.sqrt(base)) });
    hi.push({ x, y: y + spread * Math.sqrt(base) });
  }
  return { main, lo, hi };
}

function path(pts: Point[], w: number, h: number, maxY: number, pad = 4): string {
  if (!pts.length) return '';
  const maxX = pts[pts.length - 1].x || 1;
  return pts
    .map((p, i) => {
      const x = pad + (p.x / maxX) * (w - pad * 2);
      const y = h - pad - (Math.min(p.y, maxY) / maxY) * (h - pad * 2);
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

export function GrowthChart({
  total,
  confidence,
  hours = 48,
  peak = 'early',
  color = 'var(--brand)',
  labels = { x: 'ساعة', y: 'وصول تراكمي' },
}: {
  total: number;
  confidence?: [number, number];
  hours?: number;
  peak?: 'early' | 'mid' | 'late';
  color?: string;
  labels?: { x: string; y: string };
}) {
  const { main, lo, hi } = useMemo(() => buildCumulativeCurve(total, { hours, peak, confidence }), [total, hours, peak, confidence]);
  const maxY = Math.max(1, ...hi.map((p) => p.y), total);
  const W = 560;
  const H = 210;
  const padX = 42;
  const padY = 14;
  const innerW = W - padX - 10;
  const innerH = H - padY - 26;
  const id = useId().replace(/[:]/g, '');
  const toXY = (p: Point) => {
    const x = 10 + (p.x / hours) * innerW;
    const y = padY + innerH - (Math.min(p.y, maxY) / maxY) * innerH;
    return [x, y] as const;
  };
  const mainPath = path(main, innerW + 10, innerH + padY + 26, maxY, 10);
  const areaPath = `${mainPath} L${10 + innerW},${padY + innerH} L10,${padY + innerH} Z`;
  const confBand = hi.length
    ? `${hi.map((p, i) => { const [x, y] = toXY(p); return `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`; }).join(' ')} ${[...lo].reverse().map((p) => { const [x, y] = toXY(p); return `L${x.toFixed(1)},${y.toFixed(1)}`; }).join(' ')} Z`
    : '';
  const yTicks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div className="chart-wrap">
      <svg className="chart-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`منحنى وصول تراكمي متوقع حتى ${Math.round(total).toLocaleString('arb')} على مدى ${hours} ساعة`}>
        <defs>
          <linearGradient id={`area-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.28" />
            <stop offset="100%" stopColor={color} stopOpacity="0.01" />
          </linearGradient>
        </defs>
        <g className="chart-grid">
          {yTicks.map((t) => {
            const y = padY + innerH - t * innerH;
            return <line key={t} x1={10} x2={10 + innerW} y1={y} y2={y} />;
          })}
        </g>
        {confBand && <path d={confBand} fill={color} opacity="0.1" />}
        <path d={areaPath} fill={`url(#area-${id})`} />
        <path d={mainPath} fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeDasharray="700" style={{ animation: 'drawLine 1.2s var(--ease) both', ['--len' as string]: '700' }} />
        <g className="chart-axis">
          {yTicks.map((t) => {
            const y = padY + innerH - t * innerH;
            return (
              <text key={t} x={10 + innerW + 4} y={y + 3} textAnchor="start">
                {t === 0 ? '0' : `+${Math.round(t * maxY).toLocaleString('en')}`}
              </text>
            );
          })}
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const x = 10 + t * innerW;
            return (
              <text key={t} x={x} y={H - 4} textAnchor="middle">
                {Math.round(t * hours)}h
              </text>
            );
          })}
        </g>
      </svg>
      <div className="chart-legend">
        <span><i className="legend-dot" style={{ background: color }} />{labels.y} المتوقع</span>
        {confBand && <span><i className="legend-dot" style={{ background: 'var(--line-strong)' }} />فترة الثقة 80%</span>}
        <span className="muted">{labels.x} منذ النشر</span>
      </div>
    </div>
  );
}

/* ================================================================
   حلقة درجة (Score Ring)
   ================================================================ */
export function ScoreRing({
  value,
  size = 132,
  stroke = 10,
  label,
  sublabel,
  color,
}: {
  value: number;
  size?: number;
  stroke?: number;
  label?: string;
  sublabel?: string;
  color?: string;
}) {
  const clamped = Math.max(0, Math.min(100, value));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const dash = (clamped / 100) * c;
  const tint = color ?? (clamped >= 82 ? 'var(--pos)' : clamped >= 66 ? 'var(--brand)' : clamped >= 48 ? 'var(--warn)' : 'var(--neg)');
  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: 'rotate(-90deg)' }} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={tint}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${dash} ${c - dash}`}
          style={{ transition: 'stroke-dasharray 1s var(--ease)' }}
        />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', lineHeight: 1.1 }}>
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: size * 0.26, fontWeight: 600, direction: 'ltr' }} className="num">{clamped}</span>
        {label && <span style={{ fontSize: size * 0.08, color: 'var(--text-mute)', marginTop: 2 }}>{label}</span>}
        {sublabel && <span style={{ fontSize: Math.max(10, size * 0.07), color: tint, fontWeight: 600 }}>{sublabel}</span>}
      </div>
    </div>
  );
}

/* ================================================================
   Sparkline
   ================================================================ */
export function Sparkline({ data, color = 'var(--brand)', height = 30, width = 120 }: { data: number[]; color?: string; height?: number; width?: number }) {
  if (!data.length) return null;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * width},${height - ((v - min) / range) * (height - 4) - 2}`);
  return (
    <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
      <polyline points={pts.join(' ')} fill="none" stroke={color} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" opacity="0.9" />
    </svg>
  );
}

/* ================================================================
   توزيع المشاعر — Radar
   ================================================================ */
export function EmotionRadar({
  data,
  size = 240,
}: {
  data: Array<{ label: string; score: number; emoji?: string }>;
  size?: number;
}) {
  const items = data.slice(0, 6);
  if (!items.length) return null;
  const cx = size / 2;
  const cy = size / 2;
  const r = size / 2 - 30;
  const n = items.length;
  const angle = (i: number) => (Math.PI * 2 * i) / n - Math.PI / 2;
  const pointOf = (i: number, v: number) => {
    const a = angle(i);
    return [cx + Math.cos(a) * r * v, cy + Math.sin(a) * r * v] as const;
  };
  const polygon = items.map((d, i) => pointOf(i, Math.max(0.08, d.score)).map((v) => v.toFixed(1)).join(',')).join(' ');
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="خريطة المشاعر">
      {[0.25, 0.5, 0.75, 1].map((ring) => (
        <polygon
          key={ring}
          points={items.map((_, i) => pointOf(i, ring).map((v) => v.toFixed(1)).join(',')).join(' ')}
          fill="none"
          stroke="var(--line)"
          strokeWidth="1"
        />
      ))}
      {items.map((_, i) => {
        const [x, y] = pointOf(i, 1);
        return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke="var(--line)" strokeWidth="1" />;
      })}
      <polygon points={polygon} fill="rgba(167,139,250,0.28)" stroke="var(--violet)" strokeWidth="2" strokeLinejoin="round" />
      {items.map((d, i) => {
        const [x, y] = pointOf(i, Math.max(0.08, d.score));
        return <circle key={i} cx={x} cy={y} r="3.4" fill="var(--cyan)" />;
      })}
      {items.map((d, i) => {
        const angleDeg = ((angle(i) * 180) / Math.PI + 360) % 360;
        const anchor = angleDeg < 20 || angleDeg > 340 ? 'start' : angleDeg > 160 && angleDeg < 200 ? 'end' : 'middle';
        const [x, y] = pointOf(i, 1.26);
        return (
          <text key={i} x={x} y={y} textAnchor={anchor} dominantBaseline="middle" fill="var(--text-mute)" fontSize="9.5" fontFamily="var(--font-sans)">
            {d.label}
          </text>
        );
      })}
    </svg>
  );
}

/* ================================================================
   شريط أفقي بسيط
   ================================================================ */
export function Meter({ value, max = 100, tone = 'brand', label }: { value: number; max?: number; tone?: 'brand' | 'warn' | 'neg' | 'info'; label?: string }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1 }}>
      <div className={`bar thin ${tone === 'warn' ? 'warn' : tone === 'neg' ? 'neg' : ''}`} style={{ flex: 1 }}>
        <i style={{ width: `${pct}%`, background: tone === 'info' ? 'linear-gradient(90deg,#2563eb,#60a5fa)' : undefined }} />
      </div>
      {label && <span className="num tiny muted" style={{ minWidth: 38 }}>{label}</span>}
    </div>
  );
}
