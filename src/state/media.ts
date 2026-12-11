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

/** أبعاد صورة عبر عنصر <img> — بديل خفيف عند فشل تحليل البكسل */
function imageDimensions(file: File | Blob): Promise<{ width?: number; height?: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({ width: img.naturalWidth || undefined, height: img.naturalHeight || undefined });
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('decode-failed'));
    };
    img.src = url;
    window.setTimeout(() => {
      URL.revokeObjectURL(url);
      reject(new Error('decode-timeout'));
    }, 6000);
  });
}

/** أبعاد ومدة فيديو عبر عنصر <video> — عند غياب تحليل الإطارات */
function videoDimensions(file: File | Blob): Promise<{ width?: number; height?: number; duration?: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.muted = true;
    v.onloadedmetadata = () => {
      resolve({ width: v.videoWidth || undefined, height: v.videoHeight || undefined, duration: v.duration && Number.isFinite(v.duration) ? v.duration : undefined });
      URL.revokeObjectURL(url);
    };
    v.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('decode-failed'));
    };
    v.src = url;
    window.setTimeout(() => {
      URL.revokeObjectURL(url);
      reject(new Error('decode-timeout'));
    }, 8000);
  });
}

export async function extractMedia(file: File): Promise<MediaExtractResult> {
  const { kind, warning } = validateFile(file);
  const warnings: string[] = warning ? [warning] : [];
  if (kind === 'image') {
    // التدهور التدريجي: إن فشل فك ترميز البكسل نُكمل بالميتاداتا فقط بدل رفض الملف
    let sampled: Awaited<ReturnType<typeof sampleImageFile>> | null = null;
    try {
      sampled = await sampleImageFile(file);
    } catch {
      warnings.push('تعذر تحليل بكسلات الصورة في هذا المتصفح — سنعتمد على النص فقط في التوقع البصري.');
    }
    const frames = sampled ? computeFrameFeatures(sampled) : undefined;
    const thumbnail = await fileToThumbnail(file, 640);
    if (!thumbnail) warnings.push('تعذر إنشاء صورة مصغرة — قد يقل تأثير التحليل البصري.');
    const dims = await imageDimensions(file).catch(() => null);
    if (!sampled && !thumbnail && !dims) {
      throw new MediaValidationError('الملف لا يبدو صورة صالحة. تأكد أنه غير تالف وجرّب JPG أو PNG.');
    }
    return {
      warnings,
      meta: {
        kind: 'image',
        fileName: file.name,
        mimetype: file.type || 'image/jpeg',
        sizeBytes: file.size,
        width: sampled?.sourceWidth ?? dims?.width,
        height: sampled?.sourceHeight ?? dims?.height,
        thumbnail,
        frames,
      },
    };
  }

  // فيديو — التدهور التدريجي نفسه: لا نرفض الفيديو إن فشل استخراج الإطارات
  let sampled: Awaited<ReturnType<typeof sampleVideoFile>> | null = null;
  try {
    sampled = await sampleVideoFile(file);
  } catch {
    warnings.push('تعذر استخراج إطارات الفيديو — سنعتمد على النص وبيانات الملف في التوقع.');
  }
  if (sampled && !sampled.frames.length) {
    warnings.push('لم نتمكن من قراءة إطارات الفيديو؛ التوقع البصري سيكون محدوداً.');
    sampled = null;
  }
  const frames = sampled ? computeFrameFeatures(sampled) : undefined;
  const dims = await videoDimensions(file).catch(() => null);
  if (!sampled && !frames && !dims) {
    throw new MediaValidationError('تعذر فك ترميز الفيديو. تأكد من صيغة MP4/WebM أو أن الملف غير تالف.');
  }
  const thumbnail = await captureVideoPoster(file, 0.4);
  const fps = await videoFps(file);
  const totalDuration = sampled?.duration ?? dims?.duration;
  if (totalDuration && totalDuration > 600) warnings.push('المدة تتجاوز 10 دقائق — التوقعات أقل دقة للأفلام الطويلة.');
  if (!thumbnail) warnings.push('تعذر إنشاء صورة مصغرة للفيديو، وقد يقلل ذلك من دقة التوقع البصري.');
  return {
    warnings,
    meta: {
      kind: 'video',
      fileName: file.name,
      mimetype: file.type || 'video/mp4',
      sizeBytes: file.size,
      width: sampled?.sourceWidth ?? dims?.width,
      height: sampled?.sourceHeight ?? dims?.height,
      duration: totalDuration,
      fps,
      thumbnail,
      frames,
    },
  };
}
