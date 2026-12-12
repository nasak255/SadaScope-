import { useRef, useState, useCallback } from 'react';
import { CircleX, FileImage, Image, LoaderCircle, Play, Upload, Video, WandSparkles, X } from 'lucide-react';
import { extractMedia, MediaValidationError, MAX_VIDEO_BYTES, MAX_IMAGE_BYTES } from '../state/media';
import type { MediaMeta } from '../state/types';
import { formatBytes, formatDuration } from '../core/util';

export function MediaUploader({
  media,
  onChange,
  onError,
}: {
  media: MediaMeta | null;
  onChange: (media: MediaMeta | null) => void;
  onError: (message: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [progressMsg, setProgressMsg] = useState('');
  const [warnings, setWarnings] = useState<string[]>([]);

  const handleFile = useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      setLoading(true);
      setWarnings([]);
      setProgressMsg('قراءة الملف وفك ترميزه محلياً…');
      try {
        const res = await extractMedia(file);
        if (!res.meta.thumbnail && res.meta.kind === 'video') {
          setProgressMsg('استخراج آخر التفاصيل…');
        }
        onChange(res.meta);
        setWarnings(res.warnings);
      } catch (err) {
        if (err instanceof MediaValidationError) onError(err.message);
        else onError('تعذر تحليل الوسائط. جرّب ملفاً بصيغة أبسط (MP4/JPG).');
        onChange(null);
      } finally {
        setLoading(false);
        setProgressMsg('');
      }
    },
    [onChange, onError],
  );

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    void handleFile(file);
  };

  const describe = (m: MediaMeta) => {
    const bits: string[] = [];
    if (m.kind === 'image' && m.width) bits.push(`${m.width}×${m.height}`);
    if (m.kind === 'video') {
      if (m.duration) bits.push(`المدة ${formatDuration(m.duration)}`);
      if (m.width) bits.push(`${m.width}×${m.height}`);
      if (m.fps) bits.push(`${m.fps} إطار/ث`);
    }
    bits.push(formatBytes(m.sizeBytes));
    return bits;
  };

  return (
    <div className="col" style={{ gap: 10 }}>
      <div
        className={`dropzone ${dragging ? 'dragging' : ''} ${media ? 'has-media' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inputRef.current?.click(); } }}
        role="button"
        tabIndex={0}
        aria-label="رفع صورة أو فيديو — يعالج محلياً ولا يُرفع لأي مكان"
        aria-busy={loading}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/*,video/*"
          aria-label="اختيار صورة أو فيديو من الجهاز"
          style={{ display: 'none' }}
          onChange={(e) => { void handleFile(e.target.files?.[0]); e.target.value = ''; }}
        />
        {loading ? (
          <>
            <div className="dropzone-icon"><LoaderCircle size={22} className="spin" /></div>
            <div className="dropzone-text">
              <b>جارٍ التحليل محلياً…</b>
              <span>{progressMsg || 'هذه الخطوة لا تتصل بأي خادم'}</span>
            </div>
          </>
        ) : media ? (
          <>
            {media.thumbnail ? (
              <img src={media.thumbnail} alt="" className="media-thumb" />
            ) : (
              <div className="media-thumb" style={{ display: 'grid', placeItems: 'center', background: 'var(--bg-panel-2)' }}>
                {media.kind === 'video' ? <Video size={22} /> : <Image size={22} />}
              </div>
            )}
            <div className="dropzone-text" style={{ minWidth: 0, flex: 1 }}>
              <b className="truncate" style={{ maxWidth: 220 }}>{media.fileName}</b>
              <span className="row" style={{ gap: 6, marginTop: 2 }}>
                {media.kind === 'video' ? <Video size={12} /> : <FileImage size={12} />}
                {describe(media).join(' • ')}
              </span>
              <div className="media-meta">
                {media.frames && (
                  <>
                    <span className="badge badge-muted">إضاءة {Math.round(media.frames.brightness * 100)}%</span>
                    <span className="badge badge-muted">تشبع {Math.round(media.frames.saturation * 100)}%</span>
                    <span className="badge badge-muted">{media.frames.aspect === 'portrait' ? 'عمودي ↑' : media.frames.aspect === 'landscape' ? 'أفقي ←' : 'مربع'}</span>
                    {media.kind === 'video' && <span className="badge badge-muted">حركة {Math.round(media.frames.motion * 100)}%</span>}
                    {media.frames.skinRatio > 0.03 && <span className="badge badge-muted">وجوه/بشرة {Math.round(media.frames.skinRatio * 100)}%</span>}
                  </>
                )}
              </div>
            </div>
            <button
              className="btn btn-ghost btn-icon btn-sm"
              onClick={(e) => { e.stopPropagation(); onChange(null); setWarnings([]); }}
              aria-label="إزالة الوسائط"
              type="button"
            >
              <X size={15} />
            </button>
          </>
        ) : (
          <>
            <div className="dropzone-icon"><Upload size={22} /></div>
            <div className="dropzone-text">
              <b>اسحب صورة أو فيديو هنا، أو اضغط للاختيار</b>
              <span>يُعالَج محلياً داخل متصفحك — لا يُرفع إلى أي خادم. فيديو ≤ {formatBytes(MAX_VIDEO_BYTES)}، صورة ≤ {formatBytes(MAX_IMAGE_BYTES)}</span>
            </div>
          </>
        )}
      </div>

      {media && (
        <div className="media-preview-box">
          {media.kind === 'video' && media.thumbnail ? (
            <>
              <img src={media.thumbnail} alt="إطار من الفيديو" />
              <div className="preview-caption">
                <span className="row" style={{ gap: 6 }}><Play size={12} /> معاينة الإطار الأوسط</span>
                <span className="num">{formatDuration(media.duration ?? 0)}</span>
              </div>
            </>
          ) : media.thumbnail ? (
            <div className="preview-caption" style={{ borderTop: 0 }}>
              <span className="row" style={{ gap: 6 }}><WandSparkles size={12} /> معاينة الصورة</span>
              <span className="num">{media.width}×{media.height}</span>
            </div>
          ) : null}
        </div>
      )}

      {warnings.length > 0 && (
        <div className="col" style={{ gap: 6 }}>
          {warnings.map((w, i) => (
            <div key={i} className="insight-box warn" style={{ fontSize: '.78rem', padding: 10 }}>
              <CircleX size={14} />
              <span>{w}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
