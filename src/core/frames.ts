/**
 * استخراج الخصائص البصرية من الصور والفيديو — كل شيء داخل المتصفح.
 *
 * نرسم إطارات مصغّرة (\<64px) على Canvas ثم نحسب:
 * الإضاءة، التباين، التشبع، حرارة اللون، الحدة (Sobel)، نسبة البشرة،
 * الحركة (فرق بين إطارين)، الاتجاه، والألوان السائدة.
 */

import { clamp } from './util';
import type { FrameFeatures } from './predictor';

export interface SampledFrames {
  frames: ImageData[];
  width: number;
  height: number;
  sourceWidth: number;
  sourceHeight: number;
  duration?: number;
}

const SAMPLE_W = 96;

function toCanvas(width: number, height: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('تعذّر إنشاء سياق الرسم على Canvas');
  return { canvas, ctx };
}

function sampleVideo(video: HTMLVideoElement, times: number[]): SampledFrames {
  const sourceWidth = video.videoWidth || 640;
  const sourceHeight = video.videoHeight || 360;
  const h = Math.round((SAMPLE_W * sourceHeight) / sourceWidth);
  const { ctx } = toCanvas(SAMPLE_W, h);
  const frames: ImageData[] = [];
  for (const t of times) {
    try {
      video.currentTime = t;
      ctx.drawImage(video, 0, 0, SAMPLE_W, h);
      frames.push(ctx.getImageData(0, 0, SAMPLE_W, h));
    } catch {
      /* تجاهل الإطارات التي فشل رسمها */
    }
  }
  return { frames, width: SAMPLE_W, height: h, sourceWidth, sourceHeight, duration: video.duration };
}

function waitForEvent(target: HTMLVideoElement | HTMLImageElement, event: string, timeout = 12000): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error(`انتهت مهلة ${event}`));
    }, timeout);
    const onOk = () => {
      cleanup();
      resolve();
    };
    const onErr = () => {
      cleanup();
      reject(new Error('تعذر فك ترميز الملف'));
    };
    const cleanup = () => {
      clearTimeout(timer);
      target.removeEventListener(event, onOk);
      target.removeEventListener('error', onErr as EventListener);
    };
    target.addEventListener(event, onOk, { once: true });
    target.addEventListener('error', onErr as EventListener, { once: true });
  });
}

/** عيّنات من الفيديو (حتى 6 إطارات موزعة) */
export async function sampleVideoFile(file: File): Promise<SampledFrames> {
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.src = url;
  try {
    if (video.readyState < 2) await waitForEvent(video, 'loadeddata');
    const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
    const count = duration > 20 ? 6 : 4;
    const times: number[] = [];
    for (let i = 1; i <= count; i++) {
      const t = (duration * i) / (count + 1);
      times.push(clamp(t, 0, Math.max(0, duration - 0.05)));
    }
    const out = sampleVideo(video, times.length ? times : [0]);
    return { ...out, duration: duration || undefined };
  } finally {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}

/** لقطة واحدة من الفيديو في منتصف المدة */
export async function captureVideoPoster(file: File, at = 0.5): Promise<string | undefined> {
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.src = url;
  try {
    if (video.readyState < 2) await waitForEvent(video, 'loadeddata');
    const t = clamp((video.duration || 0) * at, 0, Math.max(0, (video.duration || 0) - 0.05));
    video.currentTime = t;
    await waitForEvent(video, 'seeked', 8000).catch(() => undefined);
    const { canvas, ctx } = toCanvas(160, Math.round((160 * (video.videoHeight || 9)) / (video.videoWidth || 16)));
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.72);
  } catch {
    return undefined;
  } finally {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}

export async function sampleImageFile(file: File | Blob): Promise<SampledFrames> {
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.src = url;
  try {
    if (!img.complete) await waitForEvent(img, 'load');
    const sourceWidth = img.naturalWidth;
    const sourceHeight = img.naturalHeight;
    const h = Math.max(1, Math.round((SAMPLE_W * sourceHeight) / sourceWidth));
    const { ctx } = toCanvas(SAMPLE_W, h);
    ctx.drawImage(img, 0, 0, SAMPLE_W, h);
    const data = ctx.getImageData(0, 0, SAMPLE_W, h);
    return { frames: [data], width: SAMPLE_W, height: h, sourceWidth, sourceHeight };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function fileToThumbnail(file: Blob, max = 640): Promise<string | undefined> {
  try {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.src = url;
    try {
      if (!img.complete) await waitForEvent(img, 'load');
      const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const { canvas, ctx } = toCanvas(Math.round(img.naturalWidth * scale), Math.round(img.naturalHeight * scale));
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/jpeg', 0.8);
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch {
    return undefined;
  }
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
  else if (max === g) h = ((b - r) / d + 2) / 6;
  else h = ((r - g) / d + 4) / 6;
  return [h, s, l];
}

function isSkin(r: number, g: number, b: number): boolean {
  const [h, s, l] = rgbToHsl(r, g, b);
  const hue = h * 360;
  return ((hue >= 0 && hue <= 50) || (hue >= 340)) && s > 0.12 && s < 0.7 && l > 0.2 && l < 0.88;
}

function sobelSharpness(gray: Float32Array, w: number, h: number): number {
  let sum = 0;
  let count = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const gx = -gray[i - w - 1] - 2 * gray[i - 1] - gray[i + w - 1] + gray[i - w + 1] + 2 * gray[i + 1] + gray[i + w + 1];
      const gy = -gray[i - w - 1] - 2 * gray[i - w] - gray[i - w + 1] + gray[i + w - 1] + 2 * gray[i + w] + gray[i + w + 1];
      sum += Math.hypot(gx, gy);
      count++;
    }
  }
  return clamp(sum / Math.max(1, count) / 255, 0, 1);
}

function colorBuckets(data: ImageData): string[] {
  const buckets = new Map<string, { count: number; r: number; g: number; b: number }>();
  const d = data.data;
  for (let i = 0; i < d.length; i += 16) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    const key = `${r >> 5}-${g >> 5}-${b >> 5}`;
    const entry = buckets.get(key);
    if (entry) { entry.count++; entry.r += r; entry.g += g; entry.b += b; }
    else buckets.set(key, { count: 1, r, g, b });
  }
  return [...buckets.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, 3)
    .map((c) => `#${[c.r, c.g, c.b].map((v) => Math.round(v / c.count).toString(16).padStart(2, '0')).join('')}`);
}

/** حساب خصائص الإطارات */
export function computeFrameFeatures(sampled: SampledFrames): FrameFeatures {
  const { frames, width, height, sourceWidth, sourceHeight } = sampled;
  if (!frames.length) {
    return {
      brightness: 0.5, contrast: 0.2, saturation: 0.35, warmth: 0, sharpness: 0.12,
      skinRatio: 0, motion: 0,
      aspect: sourceWidth === sourceHeight ? 'square' : sourceWidth > sourceHeight ? 'landscape' : 'portrait',
      dominantColors: [],
    };
  }
  let brightnessSum = 0;
  let satSum = 0;
  let warmthSum = 0;
  let skin = 0;
  let total = 0;
  let sharpnessSum = 0;
  let lumList: number[] = [];
  const grays: Float32Array[] = [];
  for (const frame of frames) {
    const d = frame.data;
    const gray = new Float32Array(width * height);
    const lums: number[] = [];
    for (let p = 0, i = 0; i < d.length; i += 4, p++) {
      const r = d[i], g = d[i + 1], b = d[i + 2];
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      gray[p] = lum;
      lums.push(lum);
      brightnessSum += lum;
      const [hh, ss] = rgbToHsl(r, g, b);
      satSum += ss;
      const hue = hh * 360;
      // دفء: البرتقالي/الأحمر دافئ، الأزرق بارد
      warmthSum += hue >= 300 || hue <= 90 ? 0.6 : hue >= 90 && hue <= 180 ? 0 : -0.6;
      if (isSkin(r, g, b)) skin++;
      total++;
    }
    const mean = lums.reduce((a, b) => a + b, 0) / lums.length;
    lumList = lums;
    void mean;
    sharpnessSum += sobelSharpness(gray, width, height);
    grays.push(gray);
  }
  const meanLum = brightnessSum / Math.max(1, total);
  const variance = lumList.reduce((acc, l) => acc + (l - meanLum) ** 2, 0) / Math.max(1, lumList.length);
  let motion = 0;
  if (grays.length > 1) {
    let diff = 0;
    for (let f = 1; f < grays.length; f++) {
      const a = grays[f - 1];
      const b = grays[f];
      for (let i = 0; i < a.length; i++) diff += Math.abs(a[i] - b[i]);
    }
    motion = clamp(diff / (grays[0].length * (grays.length - 1)), 0, 1);
  }
  const aspect: FrameFeatures['aspect'] =
    Math.abs(sourceWidth - sourceHeight) < Math.max(sourceWidth, sourceHeight) * 0.06
      ? 'square'
      : sourceWidth > sourceHeight
        ? 'landscape'
        : 'portrait';

  return {
    brightness: clamp(meanLum, 0, 1),
    contrast: clamp(Math.sqrt(variance) * 3.2, 0, 1),
    saturation: clamp(satSum / Math.max(1, total), 0, 1),
    warmth: clamp(warmthSum / Math.max(1, total), -1, 1),
    sharpness: clamp(sharpnessSum / frames.length, 0, 1),
    skinRatio: clamp(skin / Math.max(1, total), 0, 1),
    motion,
    aspect,
    dominantColors: colorBuckets(frames[Math.floor(frames.length / 2)]),
  };
}

/** متوافق مع الاختبارات: تحليل مصفوفة بكسل جاهزة */
export function analyzeImageData(data: ImageData): FrameFeatures {
  return computeFrameFeatures({
    frames: [data], width: data.width, height: data.height,
    sourceWidth: data.width, sourceHeight: data.height,
  });
}
