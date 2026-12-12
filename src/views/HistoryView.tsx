import { useMemo, useState } from 'react';
import {
  ChartLine, CircleCheck, ClockArrowDown, Download, Info, Pencil, RefreshCw,
  Save, ScanSearch, Trash2, Upload, WandSparkles, X, CircleX, Gauge,
} from 'lucide-react';
import { useApp } from '../state/context';
import { PLATFORM_MAP, type PlatformId } from '../core/platforms';
import { PlatformIcon } from '../components/PlatformIcon';
import { categoryLabel } from './HomeView';
import { trainLocalModel, describeLearned, modelStatus } from '../core/learning';
import { historyToTrainingSamples } from '../state/analysis';
import { formatNumber, formatPercent } from '../core/util';
import type { HistoryEntry } from '../state/types';
import { Modal } from '../components/Modal';

export function HistoryView() {
  const { history, removeHistory, updateHistory, navigate, notify } = useApp();
  const [editing, setEditing] = useState<HistoryEntry | null>(null);
  const [filter, setFilter] = useState<'all' | 'pending' | 'recorded'>('all');

  const filtered = useMemo(() => {
    if (filter === 'pending') return history.filter((h) => !h.actual);
    if (filter === 'recorded') return history.filter((h) => !!h.actual);
    return history;
  }, [history, filter]);

  const learned = useMemo(() => trainLocalModel(historyToTrainingSamples(history)), [history]);
  const learnedSignals = useMemo(() => describeLearned(learned), [learned]);
  const status = modelStatus(learned);

  const exportAll = () => {
    const blob = new Blob([JSON.stringify({ app: 'SadaScope', exportedAt: new Date().toISOString(), history }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sadascope-history-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 800);
    notify('تم تصدير سجلك', 'success');
  };

  const performDelete = (h: HistoryEntry) => {
    if (!window.confirm(`حذف "${h.title}" من السجل؟ لا يمكن التراجع.`)) return;
    removeHistory(h.id);
    notify('حُذف من السجل', 'info');
  };

  return (
    <div className="view">
      <div className="view-header">
        <div className="view-title">
          <div className="eyebrow"><ClockArrowDown size={14} /> سجل التحليلات</div>
          <h1>سجلي</h1>
          <p className="view-subtitle">كل تحليل يُحفظ هنا محلياً. سجّل النتائج الفعلية بعد النشر ليتعلم SadaScope من واقعك.</p>
        </div>
        <div className="row wrap">
          <button className="btn btn-outline btn-sm" onClick={exportAll} type="button" disabled={!history.length}>
            <Download size={14} /> تصدير JSON
          </button>
          <button className="btn btn-primary btn-sm" onClick={() => navigate('create')} type="button">
            <WandSparkles size={14} /> تحليل جديد
          </button>
        </div>
      </div>

      {learned.n >= 1 && (
        <div className="grid g3" style={{ marginBottom: 18 }}>
          <div className="card-flat">
            <span className="tiny muted row" style={{ gap: 5 }}><ChartLine size={12} /> عينات تعلّمك</span>
            <b className="num" style={{ fontSize: '1.4rem', display: 'block', marginTop: 3 }}>{learned.n}</b>
          </div>
          <div className="card-flat">
            <span className="tiny muted row" style={{ gap: 5 }}><Gauge size={12} /> معامل وصولك</span>
            <b className={`num ${learned.reachFactor > 0.97 && learned.reachFactor < 1.9 ? 'text-pos' : 'text-warn'}`} style={{ fontSize: '1.4rem', display: 'block', marginTop: 3 }}>
              ×{learned.reachFactor.toFixed(2)}
            </b>
          </div>
          <div className="card-flat">
            <span className="tiny muted row" style={{ gap: 5 }}><CircleCheck size={12} /> حالة النموذج</span>
            <b style={{ fontSize: '.95rem', display: 'block', marginTop: 7 }}>{status.labelAr}</b>
            <span className="tiny muted">{learnedSignals.length ? learnedSignals[0].detailAr : status.hintAr}</span>
          </div>
        </div>
      )}

      {history.length === 0 ? (
        <div className="empty card" style={{ marginTop: 10 }}>
          <ScanSearch size={42} />
          <b>سجلك فارغ حالياً</b>
          <span>عندما تُجري تحليلاً، يُحفظ هنا مع توقعاته ونتائجه. يمكنك لاحقاً تسجيل الأرقام الفعلية لتحسين دقة التوقع.</span>
          <button className="btn btn-primary" onClick={() => navigate('create')} type="button"><WandSparkles size={15} /> إنشاء أول تحليل</button>
        </div>
      ) : (
        <>
          <div className="row-between" style={{ marginBottom: 12 }}>
            <div className="segmented" role="group" aria-label="تصفية السجل">
              <button aria-pressed={filter === 'all'} onClick={() => setFilter('all')} type="button">الكل ({history.length})</button>
              <button aria-pressed={filter === 'pending'} onClick={() => setFilter('pending')} type="button">بانتظار النتائج</button>
              <button aria-pressed={filter === 'recorded'} onClick={() => setFilter('recorded')} type="button">مسجّلة ({history.filter((h) => h.actual).length})</button>
            </div>
          </div>

          <div className="col" style={{ gap: 10 }}>
            {filtered.map((h) => {
              const actual = h.actual;
              const ratio = actual ? actual.views / Math.max(1, h.forecastSummary.find((f) => f.platformId === actual.platformId)?.reach ?? 1) : 0;
              return (
                <div key={h.id} className="history-item">
                  {h.thumbnail ? (
                    <img src={h.thumbnail} alt="" className="history-thumb" />
                  ) : (
                    <div className="history-thumb">
                      {h.mediaKind === 'video' ? '▶' : h.mediaKind === 'image' ? '◍' : '✎'}
                    </div>
                  )}
                  <div className="history-meta">
                    <b>{h.title || 'بدون عنوان'}</b>
                    <span className="row wrap" style={{ gap: 6 }}>
                      <span className="badge badge-muted" style={{ fontSize: '.64rem' }}>{categoryLabel(h.category)}</span>
                      <span className="tiny muted">{new Date(h.createdAt).toLocaleDateString('ar')} · {new Date(h.createdAt).toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' })}</span>
                      {actual && (
                        <span className={`badge ${ratio >= 0.85 ? 'badge-pos' : 'badge-warn'}`} style={{ fontSize: '.64rem' }}>
                          فعلي {formatNumber(actual.views)} ({Math.round(ratio * 100)}%)
                        </span>
                      )}
                    </span>
                    <span className="row wrap" style={{ gap: 5, marginTop: 2 }}>
                      {h.bestPlatforms.slice(0, 2).map((pid) => (
                        <span key={pid} className="row" style={{ gap: 3, fontSize: '.7rem', color: 'var(--text-mute)' }}>
                          <PlatformIcon id={pid} size={11} /> {PLATFORM_MAP[pid].nameAr}
                        </span>
                      ))}
                    </span>
                  </div>
                  <div className="col" style={{ gap: 4, alignItems: 'flex-end' }}>
                    <span className="history-score" style={{ color: h.topScore >= 66 ? 'var(--pos)' : h.topScore >= 48 ? 'var(--warn)' : 'var(--neg)' }}>{h.topScore}</span>
                    <span className="tiny muted">درجة</span>
                  </div>
                  <div className="row no-print" style={{ gap: 4 }}>
                    <button className="btn btn-outline btn-sm" onClick={() => setEditing(h)} type="button" data-tip="تسجيل النتائج الفعلية">
                      {actual ? <Pencil size={13} /> : <Upload size={13} />}
                    </button>
                    <button className="btn btn-ghost btn-sm" onClick={() => performDelete(h)} type="button" aria-label="حذف" data-tip="حذف">
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {history.length > 0 && (
        <div className="insight-box" style={{ marginTop: 18 }}>
          <Info size={15} />
          <span>المعايرة تُطبَّق تلقائياً على التحليلات القادمة بعد 3 نتائج فعلية على الأقل. كل شيء محلي — يمكنك تصدير السجل أو حذفه.</span>
        </div>
      )}

      {editing && (
        <ActualResultsModal
          entry={editing}
          onClose={() => setEditing(null)}
          onSave={(actual) => {
            updateHistory(editing.id, { actual });
            setEditing(null);
            notify('سُجلت النتائج الفعلية — سيتعلم SadaScope من واقعك', 'success');
          }}
          onDelete={() => {
            removeHistory(editing.id);
            setEditing(null);
            notify('حُذف التحليل', 'info');
          }}
        />
      )}
    </div>
  );
}

function ActualResultsModal({
  entry,
  onClose,
  onSave,
  onDelete,
}: {
  entry: HistoryEntry;
  onClose: () => void;
  onSave: (actual: NonNullable<HistoryEntry['actual']>) => void;
  onDelete: () => void;
}) {
  const initialPlatform = entry.actual?.platformId ?? entry.bestPlatforms[0] ?? 'instagram';
  const [platformId, setPlatformId] = useState<PlatformId>(initialPlatform);
  const [views, setViews] = useState(entry.actual?.views?.toString() ?? '');
  const [likes, setLikes] = useState(entry.actual?.likes?.toString() ?? '');
  const [comments, setComments] = useState(entry.actual?.comments?.toString() ?? '');
  const [shares, setShares] = useState(entry.actual?.shares?.toString() ?? '');
  const [saves, setSaves] = useState(entry.actual?.saves?.toString() ?? '');
  const [error, setError] = useState('');

  const forecast = entry.forecastSummary.find((f) => f.platformId === platformId);

  const submit = () => {
    const n = (v: string) => Number(v.replace(/[^\d]/g, ''));
    if (views.trim() === '' || n(views) < 0) {
      setError('أدخل عدد المشاهدات الفعلية (رقم صحيح ≥ 0).');
      return;
    }
    onSave({
      platformId,
      views: n(views),
      likes: n(likes),
      comments: n(comments),
      shares: n(shares),
      saves: n(saves),
      recordedAt: new Date().toISOString(),
    });
  };

  return (
    <Modal title="تسجيل النتائج الفعلية" onClose={onClose}>
      <div className="col" style={{ gap: 16 }}>
        <div className="insight-box">
          <Info size={15} />
          <span>سجّل أرقام المنشور الحقيقية بعد 24–72 ساعة. يُستخدم ذلك لمعايرة التوقعات القادمة محلياً، ولا يُرسل لأي جهة.</span>
        </div>
        <div className="field">
          <label className="label" htmlFor="actual-platform">المنصة التي نُشر عليها</label>
          <select id="actual-platform" className="select" value={platformId} onChange={(e) => setPlatformId(e.target.value as PlatformId)}>
            {entry.forecastSummary.map((f) => (
              <option key={f.platformId} value={f.platformId}>{PLATFORM_MAP[f.platformId].nameAr} — توقع الوصول {formatNumber(f.reach)}</option>
            ))}
          </select>
          {forecast && (
            <span className="hint">متوقع مسبقاً: وصول {formatNumber(forecast.reach)} · نطاق {formatNumber(forecast.confidence[0])}–{formatNumber(forecast.confidence[1])}</span>
          )}
        </div>
        <div className="form-row">
          <div className="field">
            <label className="label" htmlFor="actual-views">المشاهدات/الوصول *</label>
            <input id="actual-views" className="input" inputMode="numeric" value={views} onChange={(e) => { setViews(e.target.value); setError(''); }} placeholder="0" style={{ direction: 'ltr' }} />
          </div>
          <div className="field">
            <label className="label" htmlFor="actual-likes">الإعجابات</label>
            <input id="actual-likes" className="input" inputMode="numeric" value={likes} onChange={(e) => setLikes(e.target.value)} placeholder="0" style={{ direction: 'ltr' }} />
          </div>
          <div className="field">
            <label className="label" htmlFor="actual-comments">التعليقات</label>
            <input id="actual-comments" className="input" inputMode="numeric" value={comments} onChange={(e) => setComments(e.target.value)} placeholder="0" style={{ direction: 'ltr' }} />
          </div>
          <div className="field">
            <label className="label" htmlFor="actual-shares">المشاركات</label>
            <input id="actual-shares" className="input" inputMode="numeric" value={shares} onChange={(e) => setShares(e.target.value)} placeholder="0" style={{ direction: 'ltr' }} />
          </div>
          <div className="field">
            <label className="label" htmlFor="actual-saves">الحفظ</label>
            <input id="actual-saves" className="input" inputMode="numeric" value={saves} onChange={(e) => setSaves(e.target.value)} placeholder="0" style={{ direction: 'ltr' }} />
          </div>
        </div>
        {error && <span className="error-text"><CircleX size={13} />{error}</span>}
        {forecast && views && (
          <div className="insight-box pos">
            <RefreshCw size={15} />
            <span>
              الدقة مقابل التوقع: {formatPercent(Number(views.replace(/[^\d]/g, '')) / Math.max(1, forecast.reach))} من الوصول المتوقع.
              {Number(views.replace(/[^\d]/g, '')) > forecast.confidence[1] && ' تجاوزت النطاق — بعض المحتوى يحقق انتشاراً استثنائياً.'}
            </span>
          </div>
        )}
        <div className="row-between" style={{ paddingTop: 4 }}>
          <button className="btn btn-danger btn-sm" onClick={onDelete} type="button"><Trash2 size={13} /> حذف التحليل</button>
          <div className="row">
            <button className="btn btn-ghost btn-sm" onClick={onClose} type="button"><X size={13} /> إلغاء</button>
            <button className="btn btn-primary btn-sm" onClick={submit} type="button"><Save size={13} /> حفظ النتائج</button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
