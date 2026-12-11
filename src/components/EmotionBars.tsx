import { emotionEmoji, emotionName, type EmotionScore } from '../core/sentiment';

const NEGATIVE = new Set(['sadness', 'anger', 'fear', 'disgust']);

export function EmotionBars({ emotions, hideZero = false }: { emotions: EmotionScore[]; hideZero?: boolean }) {
  const max = Math.max(0.0001, ...emotions.map((e) => e.score));
  const visible = hideZero ? emotions.filter((e) => e.score > 0.001) : emotions;
  return (
    <div className="col" style={{ gap: 2 }}>
      {visible.map((e) => {
        const pct = Math.round(e.score * 100);
        const rel = max > 0 ? (e.score / max) * 100 : 0;
        return (
          <div className="emotion-bar-row" key={e.label}>
            <span className="emotion-name">
              <span aria-hidden="true">{emotionEmoji(e.label)}</span>
              {emotionName(e.label)}
            </span>
            <div className={`emotion-track ${NEGATIVE.has(e.label) ? 'neg' : ''}`}>
              <i style={{ width: `${Math.max(2, rel)}%` }} />
            </div>
            <span className="emotion-pct">{pct > 0 ? `${pct}%` : '—'}</span>
          </div>
        );
      })}
    </div>
  );
}
