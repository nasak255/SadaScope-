import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { copyFileSync, mkdirSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';

const root = dirname(fileURLToPath(import.meta.url));

/**
 * ننسخ ملفات ONNX Runtime WASM محلياً حتى يعمل النموذج المحلي
 * دون الاتصال بأي CDN خارجي.
 */
function copyOrtWasm() {
  const from = resolve(root, 'node_modules/onnxruntime-web/dist');
  const to = resolve(root, 'public/ort');
  const files = [
    'ort-wasm-simd-threaded.asyncify.mjs',
    'ort-wasm-simd-threaded.asyncify.wasm',
    'ort-wasm-simd-threaded.jsep.mjs',
    'ort-wasm-simd-threaded.jsep.wasm',
  ];
  mkdirSync(to, { recursive: true });
  for (const f of files) {
    const src = resolve(from, f);
    if (existsSync(src)) copyFileSync(src, resolve(to, f));
  }
}

function ortWasmPlugin(): Plugin {
  return {
    name: 'sadascope-copy-ort-wasm',
    buildStart() {
      try {
        copyOrtWasm();
      } catch (err) {
        console.warn(`تعذر نسخ ملفات ONNX WASM: ${(err as Error).message}`);
      }
    },
    configureServer() {
      try {
        copyOrtWasm();
      } catch {
        /* ignore */
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), ortWasmPlugin()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    allowedHosts: true,
    headers: {
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'credentialless',
    },
  },
  preview: {
    host: '0.0.0.0',
    port: 4173,
    allowedHosts: true,
    headers: {
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'credentialless',
    },
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks: (id: string) => {
          if (id.includes('@huggingface/transformers')) return 'transformers';
          if (id.includes('node_modules/react')) return 'vendor';
          return undefined;
        },
      },
    },
  },
  optimizeDeps: {
    exclude: ['@huggingface/transformers'],
  },
});
