import { ArrowUpRight, Clock, Gauge, Info, TrendingUp } from 'lucide-react';
import type { PlatformForecast } from '../core/predictor';
import { PLATFORM_MAP } from '../core/platforms';
import { PlatformIcon, PLATFORM_COLORS } from './PlatformIcon';
import { formatNumber, formatPercent } from '../core/util';
import { GrowthChart } from './Charts';
import { confidenceLabel } from '../core/confidence';
import { useState } from 'react';

export function PlatformForecastCard({ forecast, best }: { forecast: PlatformForecast; best: boolean }) {
  const [expanded, setExpanded] = useState(best);
  const platform = PLATFORM_MAP[forecast.platformId];
  const conf = confidenceLabel(forecast);
  const scoreTint = forecast.score >= 82 ? 'var(--pos)' : forecast.score >= 66 ? 'var(--brand)' : forecast.score >= 48 ? 'var(--warn)' : 'var(--neg)';
  const verdictLabel = forecast.verdict === 'excellent' ? 'ممتاز' : forecast.verdict === 'good' ? 'جيد' : forecast.verdict === 'average' ? 'متوسط' : 'ضعيف';

  return (
    <div className={`platform-card ${best ? 'best' : ''} ${!forecast.feasible ? 'unfeasible' : ''} ${forecast.score < 48 ? 'weak' : ''}`}>
      <div className="platform-head">
        <div className="platform-icon" style={{ background: platform.gradient, border: 'none' }}>
          <PlatformIcon id={forecast.platformId} size={18} color={forecast.platformId === 'snapchat' ? '#1a1a1a' : '#fff'} />
        </div>
        <div style={{ minWidth: 0 }}>
          <div className="platform-name">{platform.nameAr}</div>
          <div className="platform-sub">{platform.nameEn}</div>
        </div>
        <div className="platform-score-pill">
          <span className="score-num" style={{ color: scoreTint }}>{forecast.score}</span>
          <span className="badge" style={{ background: `${scoreTint}18`, color: scoreTint, border: `1px solid ${scoreTint}40`, fontSize: '.68rem' }}>{verdictLabel}</span>
        </div>
      </div>

      {!forecast.feasible ? (
        <div className="insight-box warn" style={{ fontSize: '.78rem', padding: 10 }}>
          <Info size={13} />
          <span>{forecast.infeasibleReason} — التقييم أدناه تقديري فقط.</span>
        </div>
      ) : (
        <>
          <div className="platform-stats">
            <div className="pstat"><b style={{ color: 'var(--text)' }}>{formatNumber(forecast.reach)}</b><span>وصول متوقع</span></div>
            <div className="pstat"><b style={{ color: 'var(--info)' }}>{formatPercent(forecast.engagementRate)}</b><span>معدل التفاعل</span></div>
            <div className="pstat"><b style={{ color: 'var(--accent)' }}>{formatNumber(forecast.views)}</b><span>مشاهدات</span></div>
          </div>
          <div className="row-between tiny" style={{ color: 'var(--text-mute)' }}>
            <span className="row" style={{ gap: 4 }}><TrendingUp size={11} /> {formatNumber(forecast.confidence[0])} – {formatNumber(forecast.confidence[1])}</span>
            <span className={`badge ${conf.level === 'high' ? 'badge-pos' : conf.level === 'medium' ? 'badge-info' : 'badge-warn'}`} style={{ fontSize: '.64rem' }}>{conf.label}</span>
          </div>
          <div className="platform-foot">
            <span className="hour-pill"><Clock size={11} /> <span className="num">{platform.bestHours.slice(0, 3).join(':00، ')}:00</span></span>
            <span className="row" style={{ gap: 4 }}><Gauge size={11} /> فيروسية {Math.round(forecast.virality * 100)}%</span>
            <button className="btn btn-ghost btn-sm" onClick={() => setExpanded((v) => !v)} type="button" style={{ padding: '2px 6px', minHeight: 24, fontSize: '.72rem' }}>
              {expanded ? 'إخفاء' : 'التفاصيل'} <ArrowUpRight size={11} style={{ transform: expanded ? 'rotate(45deg)' : 'rotate(180deg)' }} />
            </button>
          </div>

          {expanded && (
            <div className="col" style={{ gap: 10, animation: 'fadeIn var(--fast) both' }}>
              <GrowthChart total={forecast.reach} confidence={forecast.confidence} peak={platform.categoryAffinity.marketing && platform.categoryAffinity.marketing > 1.1 ? 'mid' : 'early'} color={PLATFORM_COLORS[forecast.platformId]} />
              <div className="gate-strip" title={forecast.explanationAr}>
                <span className="gate-strip-head">
                  <Gauge size={12} /> {forecast.gatePassed ? 'البوابة مُجتازة' : 'البوابة غير مُجتازة'}
                </span>
                <div className="gate-strip-bar">
                  <i style={{ width: `${Math.min(100, (forecast.gateValue / Math.max(0.01, forecast.gateThreshold)) * 100 / 1.6)}%` }} />
                  <span className="gate-mark" style={{ insetInlineStart: `${(0.5 / 1.6) * 100}%` }} aria-hidden="true" />
                </div>
                <span className="tiny num" style={{ color: forecast.gatePassed ? 'var(--pos)' : 'var(--warn)' }}>
                  {Math.round(forecast.gateValue * 100)}% / عتبة {Math.round(forecast.gateThreshold * 100)}%
                </span>
              </div>
              <div className="signal-row">
                {forecast.topSignals.map((sig) => (
                  <span className="signal-pill" key={sig.key} title={`الوزن في هذه المنصة: ${Math.round(sig.weight * 100)}%`}>
                    <b className="num">{Math.round(sig.value * 100)}</b>{sig.labelAr}
                  </span>
                ))}
              </div>
              <div className="divider-label">أهم العوامل المؤثرة</div>
              <div className="col" style={{ gap: 2 }}>
                {[...forecast.factors]
                  .sort((a, b) => Math.abs(b.multiplier - 1) - Math.abs(a.multiplier - 1))
                  .slice(0, 5)
                  .map((f) => {
                    const delta = (f.multiplier - 1) * 100;
                    const width = Math.abs(delta) * 2.2;
                    return (
                      <div className="factor-row" key={f.key} title={f.note}>
                        <span className="factor-name">{f.labelAr}</span>
                        <div className={`factor-bar ${f.multiplier < 1 ? 'below' : ''}`}>
                          <i style={{ width: `${Math.min(48, width)}%` }} />
                        </div>
                        <span className={`factor-val ${f.multiplier >= 1 ? 'text-pos' : 'text-neg'}`}>
                          {f.multiplier >= 1 ? '+' : ''}{delta.toFixed(0)}%
                        </span>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

