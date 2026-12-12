/**
 * توليد بطاقة مشاركة (صورة PNG) من نتيجة التحليل — كل الرسم داخل Canvas ويعمل أوفلاين.
 * لا يُرسل أي شيء إلى أي خادم: الصورة تُبنى من البيانات الموجودة في الذاكرة.
 */
import type { PredictionResult } from './predictor';
import type { Recommendation } from './recommend';
import type { SentimentResult } from './sentiment';
import type { HistoryEntry } from '../state/types';
import { PLATFORM_MAP } from './platforms';
import { formatNumber, formatPercent } from './util';

export interface ShareCardInput {
  entry: HistoryEntry;
  prediction: PredictionResult;
  sentiment: SentimentResult;
  recommendations: Recommendation[];
}

const W = 1200;
const H = 1500;

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/** قصّ النص ليناسب عرضاً محدداً مع إضافة «…» */
function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
      if (lines.length === maxLines - 1) break;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, maxLines).map((l, i, arr) => (i === arr.length - 1 && lines.length > arr.length ? `${l}…` : l));
}

function verdictOf(score: number): { label: string; color: string } {
  if (score >= 82) return { label: 'ممتاز — جاهز للنشر', color: '#10b981' };
  if (score >= 66) return { label: 'جيد — يحتاج لمسات', color: '#34d399' };
  if (score >= 48) return { label: 'متوسط — حسّنه أولاً', color: '#f59e0b' };
  return { label: 'ضعيف — أعد الصياغة', color: '#f43f5e' };
}

export function renderShareCard(input: ShareCardInput): string {
  const { entry, prediction, sentiment, recommendations } = input;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const bestForScore = [...prediction.platforms].filter((p) => p.feasible).sort((a, b) => b.score - a.score)[0];
  const bestScore = bestForScore?.score ?? 0;

  // خلفية متدرجة
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#081120');
  bg.addColorStop(0.55, '#0b1626');
  bg.addColorStop(1, '#071019');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // توهج علوي
  const glow = ctx.createRadialGradient(W * 0.82, 120, 20, W * 0.82, 120, 620);
  glow.addColorStop(0, 'rgba(16,185,129,0.28)');
  glow.addColorStop(1, 'rgba(16,185,129,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, 700);

  // شبكة خفيفة
  ctx.strokeStyle = 'rgba(148,163,184,0.06)';
  ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 48) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
  }
  for (let y = 0; y < H; y += 48) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }

  ctx.textAlign = 'right';
  ctx.direction = 'rtl';

  // شعار
  ctx.fillStyle = '#10b981';
  roundRect(ctx, W - 132, 62, 70, 70, 18);
  ctx.fill();
  ctx.fillStyle = '#04140d';
  ctx.font = 'bold 44px "IBM Plex Sans Arabic", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('S', W - 97, 112);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#e6edf7';
  ctx.font = 'bold 46px "IBM Plex Sans Arabic", system-ui, sans-serif';
  ctx.fillText('SadaScope', W - 150, 112);
  ctx.fillStyle = '#8aa0bd';
  ctx.font = '26px "IBM Plex Sans Arabic", system-ui, sans-serif';
  ctx.fillText('استشراف المحتوى · توقعات محلية 100%', W - 60, 172);
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(16,185,129,0.14)';
  roundRect(ctx, 60, 78, 250, 52, 26);
  ctx.fill();
  ctx.fillStyle = '#34d399';
  ctx.font = 'bold 24px "IBM Plex Sans Arabic", system-ui, sans-serif';
  ctx.fillText('قبل النشر', 84, 113);
  ctx.textAlign = 'right';

  // خط فاصل
  ctx.strokeStyle = 'rgba(148,163,184,0.18)';
  ctx.beginPath(); ctx.moveTo(60, 205); ctx.lineTo(W - 60, 205); ctx.stroke();

  // العنوان
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 56px "IBM Plex Sans Arabic", system-ui, sans-serif';
  const titleLines = wrap(ctx, entry.title || 'محتوى جديد', W - 140, 2);
  titleLines.forEach((line, i) => ctx.fillText(line, W - 70, 285 + i * 74));

  // بطاقة النتيجة
  const cardY = 285 + titleLines.length * 74 + 26;
  ctx.fillStyle = 'rgba(16,26,43,0.92)';
  roundRect(ctx, 60, cardY, W - 120, 300, 28);
  ctx.fill();
  ctx.strokeStyle = 'rgba(16,185,129,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // حلقة الدرجة
  const cx = 200;
  const cy = cardY + 150;
  ctx.beginPath();
  ctx.arc(cx, cy, 96, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(148,163,184,0.16)';
  ctx.lineWidth = 16;
  ctx.stroke();
  const frac = Math.max(0, Math.min(1, bestScore / 100));
  ctx.beginPath();
  ctx.arc(cx, cy, 96, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
  ctx.strokeStyle = verdictOf(bestScore).color;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 58px "IBM Plex Sans Arabic", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.round(bestScore)), cx, cy + 14);
  ctx.font = '22px "IBM Plex Sans Arabic", system-ui, sans-serif';
  ctx.fillStyle = '#8aa0bd';
  ctx.fillText('من 100', cx, cy + 48);
  ctx.textAlign = 'right';

  const verdict = verdictOf(bestScore);
  ctx.fillStyle = verdict.color;
  ctx.font = 'bold 40px "IBM Plex Sans Arabic", system-ui, sans-serif';
  ctx.fillText(verdict.label, W - 300, cardY + 92);

  const best = bestForScore;
  const bestName = best ? PLATFORM_MAP[best.platformId]?.nameAr ?? best.platformId : '—';
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '30px "IBM Plex Sans Arabic", system-ui, sans-serif';
  ctx.fillText(`أفضل منصة: ${bestName}`, W - 300, cardY + 152);
  ctx.fillStyle = '#8aa0bd';
  ctx.font = '26px "IBM Plex Sans Arabic", system-ui, sans-serif';
  ctx.fillText(`التصنيف: ${entry.category} · الهدف: ${entry.goal}`, W - 300, cardY + 200);
  ctx.fillStyle = '#34d399';
  ctx.font = 'bold 28px "IBM Plex Sans Arabic", system-ui, sans-serif';
  ctx.fillText(`مشاعر: ${sentiment.label === 'positive' ? 'إيجابية' : sentiment.label === 'negative' ? 'سلبية' : 'محايدة'} ${Math.round(sentiment.score * 100)}%`, W - 300, cardY + 250);

  // شبكة أرقام
  const metrics = [
    { label: 'وصول متوقع', value: formatNumber(best?.reach ?? 0) },
    { label: 'تفاعل متوقع', value: formatNumber((best?.likes ?? 0) + (best?.comments ?? 0) + (best?.shares ?? 0) + (best?.saves ?? 0)) },
    { label: 'معدل التفاعل', value: formatPercent(best?.engagementRate ?? 0) },
    { label: 'منصات مرشّحة', value: String(prediction.platforms.filter((p) => p.feasible).length) },
  ];
  const gridY = cardY + 330;
  const cellW = (W - 120 - 3 * 20) / 4;
  metrics.forEach((m, i) => {
    const x = 60 + i * (cellW + 20);
    ctx.fillStyle = 'rgba(16,26,43,0.85)';
    roundRect(ctx, x, gridY, cellW, 150, 20);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 40px "IBM Plex Sans Arabic", system-ui, sans-serif';
    ctx.fillText(m.value, x + cellW / 2, gridY + 72);
    ctx.fillStyle = '#8aa0bd';
    ctx.font = '22px "IBM Plex Sans Arabic", system-ui, sans-serif';
    ctx.fillText(m.label, x + cellW / 2, gridY + 116);
  });
  ctx.textAlign = 'right';

  // توصية علوية
  const topRec = [...recommendations].sort((a, b) => (a.priority === 'critical' ? 0 : a.priority === 'high' ? 1 : a.priority === 'medium' ? 2 : 3) - (b.priority === 'critical' ? 0 : b.priority === 'high' ? 1 : b.priority === 'medium' ? 2 : 3))[0];
  if (topRec) {
    const boxY = gridY + 186;
    ctx.fillStyle = 'rgba(34,211,238,0.08)';
    roundRect(ctx, 60, boxY, W - 120, 120, 20);
    ctx.fill();
    ctx.strokeStyle = 'rgba(34,211,238,0.3)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#22d3ee';
    ctx.font = 'bold 24px "IBM Plex Sans Arabic", system-ui, sans-serif';
    ctx.fillText('التوصية الأساسية', W - 90, boxY + 44);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '28px "IBM Plex Sans Arabic", system-ui, sans-serif';
    const recLines = wrap(ctx, topRec.title, W - 180, 2);
    recLines.forEach((l, i) => ctx.fillText(l, W - 90, boxY + 88 + i * 36));
  }

  // تذييل
  ctx.strokeStyle = 'rgba(148,163,184,0.18)';
  ctx.beginPath(); ctx.moveTo(60, H - 120); ctx.lineTo(W - 60, H - 120); ctx.stroke();
  ctx.fillStyle = '#8aa0bd';
  ctx.font = '24px "IBM Plex Sans Arabic", system-ui, sans-serif';
  ctx.fillText('توقعات تقديرية محلية — ليست ضماناً للنتائج', W - 70, H - 72);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#10b981';
  ctx.font = 'bold 26px "IBM Plex Sans Arabic", system-ui, sans-serif';
  ctx.fillText('sadascope · github.com/nasak255/SadaScope-', 70, H - 72);
  ctx.textAlign = 'right';

  return canvas.toDataURL('image/png');
}

export function downloadShareCard(input: ShareCardInput, filename = 'sadascope-card.png'): boolean {
  try {
    const url = renderShareCard(input);
    if (!url) return false;
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    return true;
  } catch {
    return false;
  }
}
