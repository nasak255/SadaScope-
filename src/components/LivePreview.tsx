import { useMemo } from 'react';
import { PLATFORMS, type MediaType } from '../core/platforms';
import { PlatformIcon } from './PlatformIcon';
import { ScoreRing } from './Charts';
import { classifyContent } from '../core/heuristics';
import { detectLanguage } from '../core/text';
import { formatNumber } from '../core/util';
import { categoryLabel } from '../views/HomeView';
import type { PredictionResult } from '../core/predictor';
import { Sparkles, Activity } from 'lucide-react';

export function LivePreview({
  title,
  caption,
  mediaKind,
  prediction,
  analyzing,
}: {
  title: string;
  caption: string;
  mediaKind: MediaType | 'none';
  prediction: PredictionResult | null;
  analyzing: boolean;
}) {
  const classification = useMemo(() => classifyContent(title, caption), [title, caption]);
  const lang = useMemo(() => detectLanguage(`${title} ${caption}`), [title, caption]);
  const feasible = prediction ? [...prediction.platforms].filter((p) => p.feasible).sort((a, b) => b.score - a.score) : [];
  const best = feasible.slice(0, 3);
  const topScore = feasible[0]?.score ?? 0;
  const mediaLabel = mediaKind === 'video' ? 'فيديو' : mediaKind === 'image' ? 'صورة' : 'نص';

  return (
    <div className="card sticky-col" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="row-between">
        <div className="card-title" style={{ marginBottom: 0 }}>
          <Activity size={16} /> معاينة حية
        </div>
        <span className={`badge ${analyzing ? 'badge-warn' : 'badge-brand'}`}>{analyzing ? 'يعيد الحساب…' : 'مباشر'}</span>
      </div>

      <div className="row" style={{ alignItems: 'center', gap: 16 }}>
        {prediction ? (
          <ScoreRing value={topScore} size={110} label="أعلى منصة" sublabel={prediction.platforms.find((p) => p.platformId === feasible[0]?.platformId) ? PLATFORMS.find((p) => p.id === feasible[0]?.platformId)?.nameAr : ''} />
        ) : (
          <div className="skeleton" style={{ width: 110, height: 110, borderRadius: '50%' }} />
        )}
        <div className="col" style={{ gap: 6, flex: 1, minWidth: 0 }}>
          <div className="row wrap" style={{ gap: 6 }}>
            <span className="badge badge-muted">التصنيف: {categoryLabel(classification.category)}</span>
            <span className="badge badge-muted">الوسيط: {mediaLabel}</span>
            <span className="badge badge-muted">لغة: {lang.lang === 'ar' ? 'العربية' : lang.lang.toUpperCase()}</span>
          </div>
          <span className="tiny muted" style={{ lineHeight: 1.6 }}>
            {prediction
              ? `توقعات على ${feasible.length} منصة متاحة • ثقة ~${Math.round((feasible[0]?.confidenceLevel ?? 0.7) * 100)}%`
              : 'اكتب عنواناً أو وصفاً لبدء الحساب التلقائي'}
          </span>
        </div>
      </div>

      <div className="col" style={{ gap: 9 }}>
        <div className="row-between tiny muted">
          <span>أفضل المنصات لهذا المحتوى</span>
          <span className="num">{feasible.length} متاحة</span>
        </div>
        {best.length === 0 && <div className="skeleton" style={{ height: 44 }} />}
        {best.map((f, idx) => {
          const platform = PLATFORMS.find((p) => p.id === f.platformId)!;
          return (
            <div key={f.platformId} className="row" style={{ gap: 10, padding: '6px 0' }}>
              <span className="num tiny muted" style={{ width: 14 }}>{idx + 1}</span>
              <div className="platform-icon" style={{ width: 28, height: 28, background: platform.gradient, border: 'none', borderRadius: 7 }}>
                <PlatformIcon id={f.platformId} size={14} color="#06110c" />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="row-between" style={{ gap: 6 }}>
                  <span style={{ fontSize: '.83rem', fontWeight: 600 }}>{platform.nameAr}</span>
                  <span className="num tiny" style={{ color: f.score >= 66 ? 'var(--pos)' : f.score >= 48 ? 'var(--warn)' : 'var(--neg)' }}>{f.score}</span>
                </div>
                <div className="bar thin" style={{ marginTop: 3 }}>
                  <i style={{ width: `${f.score}%`, background: f.score >= 66 ? undefined : f.score >= 48 ? 'linear-gradient(90deg,var(--warn),#fcd34d)' : 'linear-gradient(90deg,#dc2626,var(--neg))' }} />
                </div>
              </div>
              <span className="num tiny muted" style={{ width: 52, textAlign: 'left' }} title="الوصول المتوقع">{formatNumber(f.reach)} وصول</span>
            </div>
          );
        })}
      </div>

      {prediction && (
        <>
          <div className="divider-label">إشارات جوهرية</div>
          <div className="col" style={{ gap: 8 }}>
            <SignalRow label="قوة الهوك" value={prediction.features.hookStrength} />
            <SignalRow label="الوضوح" value={prediction.features.clarity} />
            <SignalRow label="الدعوة للتفاعل" value={prediction.features.ctaStrength} />
            <SignalRow label="الشحنة العاطفية" value={prediction.features.emotionalIntensity} />
            <SignalRow label="جودة الوسائط" value={prediction.features.visualScore} />
          </div>
          {prediction.features.warnings.length > 0 && (
            <div className="insight-box warn" style={{ fontSize: '.78rem', padding: 10 }}>
              <Sparkles size={14} />
              <span>{prediction.features.warnings[0]}</span>
            </div>
          )}
        </>
      )}
      <p className="hint" style={{ marginTop: -4 }}>
        هذه معاينة سريعة. التقرير الكامل يشمل النطاقات والثقة ومنحنى الانتشار والتوصيات.
      </p>
    </div>
  );
}

function SignalRow({ label, value }: { label: string; value: number }) {
  const pct = Math.round(value * 100);
  return (
    <div className="row" style={{ gap: 8 }}>
      <span className="tiny" style={{ width: 96, color: 'var(--text-dim)' }}>{label}</span>
      <div className="bar thin" style={{ flex: 1 }}>
        <i style={{ width: `${pct}%`, background: pct >= 70 ? undefined : pct >= 50 ? 'linear-gradient(90deg,var(--warn),#fcd34d)' : 'linear-gradient(90deg,#dc2626,var(--neg))' }} />
      </div>
      <span className="num tiny" style={{ width: 28, textAlign: 'left', color: 'var(--text-mute)' }}>{pct}</span>
    </div>
  );
}
