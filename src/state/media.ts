/**
 * استخراج ميتاداتا الوسائط محلياً (بلا رفع): صورة/فيديو ← خصائص + لقطة مصغرة.
 */

import { computeFrameFeatures, sampleImageFile, sampleVideoFile, captureVideoPoster, fileToThumbnail } from '../core/frames';
import type { MediaMeta } from './types';

export const MAX_VIDEO_BYTES = 200 * 1024 * 1024; // 200MB
export const MAX_IMAGE_BYTES = 40 * 1024 * 1024; // 40MB
const ACCEPTED_VIDEO = ['video/mp4', 'video/webm', 'video/quicktime', 'video/ogg', 'video/x-matroska'];
const ACCEPTED_IMAGE = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];

export interface MediaExtractResult {
  meta: MediaMeta;
  warnings: string[];
}

export class MediaValidationError extends Error {}

export function validateFile(file: File): { kind: 'video' | 'image'; warning?: string } {
  if (!file || file.size === 0) throw new MediaValidationError('الملف فارغ أو غير مقروء.');
  const isVideo = file.type.startsWith('video/') || /\.(mp4|webm|mov|m4v|mkv|ogv)$/i.test(file.name);
  const isImage = file.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|avif|heic)$/i.test(file.name);
  if (!isVideo && !isImage) throw new MediaValidationError('نوع الملف غير مدعوم. ارفع صورة (JPG/PNG/WebP) أو فيديو (MP4/WebM).');
  if (isVideo) {
    if (file.size > MAX_VIDEO_BYTES) throw new MediaValidationError('حجم الفيديو يتجاوز 200MB. قصّر المدة أو اضغطه أولاً.');
    if (file.type && !ACCEPTED_VIDEO.includes(file.type)) {
      // نسمح بالمتصفح بما يفك ترميزه فعلاً، لكن ننبه
      return { kind: 'video', warning: `صيغة ${file.type} قد لا تُدعم في بعض المتصفحات — يُفضل MP4.` };
    }
    return { kind: 'video' };
  }
  if (file.size > MAX_IMAGE_BYTES) throw new MediaValidationError('حجم الصورة يتجاوز 40MB.');
  if (file.type && !ACCEPTED_IMAGE.includes(file.type)) {
    return { kind: 'image', warning: `صيغة ${file.type} غير مدعومة دائماً — يُفضل JPG/PNG/WebP.` };
  }
  return { kind: 'image' };
}

function videoFps(file: File): Promise<number | undefined> {
  return new Promise((resolve) => {
    if (typeof (window as unknown as { requestVideoFrameCallback?: unknown }).requestVideoFrameCallback !== 'function') {
      resolve(undefined);
      return;
    }
    const v = document.createElement('video');
    v.src = URL.createObjectURL(file);
    v.muted = true;
    let frames = 0;
    const start = performance.now();
    const cb = () => {
      frames++;
      if (frames < 12) (v as HTMLVideoElement & { requestVideoFrameCallback: (cb: () => void) => void }).requestVideoFrameCallback(cb);
      else {
        const elapsed = (performance.now() - start) / 1000;
        resolve(elapsed > 0 ? Math.round(frames / elapsed) : undefined);
        URL.revokeObjectURL(v.src);
      }
    };
    v.onloadeddata = () => {
      (v as HTMLVideoElement & { requestVideoFrameCallback: (cb: () => void) => void }).requestVideoFrameCallback(cb);
      void v.play().catch(() => undefined);
    };
    window.setTimeout(() => resolve(undefined), 3000);
  });
}

export async function extractMedia(file: File): Promise<MediaExtractResult> {
  const { kind, warning } = validateFile(file);
  const warnings: string[] = warning ? [warning] : [];
  if (kind === 'image') {
    let sampled;
    try {
      sampled = await sampleImageFile(file);
    } catch {
      throw new MediaValidationError('تعذر فك ترميز الصورة. جرّب تحويلها إلى JPG.');
    }
    const frames = computeFrameFeatures(sampled);
    const thumbnail = await fileToThumbnail(file, 640);
    return {
      warnings,
      meta: {
        kind: 'image',
        fileName: file.name,
        mimetype: file.type || 'image/jpeg',
        sizeBytes: file.size,
        width: sampled.sourceWidth,
        height: sampled.sourceHeight,
        thumbnail,
        frames,
      },
    };
  }

  // فيديو
  let sampled;
  try {
    sampled = await sampleVideoFile(file);
  } catch {
    throw new MediaValidationError('تعذر فك ترميز الفيديو. تأكد من صيغة MP4/WebM أو أن الملف غير تالف.');
  }
  if (!sampled.frames.length) {
    throw new MediaValidationError('لم نتمكن من قراءة إطارات الفيديو. جرّب ملفاً آخر أو صيغة MP4.');
  }
  const frames = computeFrameFeatures(sampled);
  const thumbnail = await captureVideoPoster(file, 0.4);
  const fps = await videoFps(file);
  if (sampled.duration && sampled.duration > 600) warnings.push('المدة تتجاوز 10 دقائق — التوقعات أقل دقة للأفلام الطويلة.');
  if (!thumbnail) warnings.push('تعذر إنشاء صورة مصغرة للفيديو، وقد يقلل ذلك من دقة التوقع البصري.');
  return {
    warnings,
    meta: {
      kind: 'video',
      fileName: file.name,
      mimetype: file.type || 'video/mp4',
      sizeBytes: file.size,
      width: sampled.sourceWidth,
      height: sampled.sourceHeight,
      duration: sampled.duration,
      fps,
      thumbnail,
      frames,
    },
  };
}
