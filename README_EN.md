# 🔭 SadaScope

**Predict your content's performance before you post — entirely in your browser.**

SadaScope is an open-source (MIT) tool that forecasts views, engagement and sharing for a post on **9 platforms** (TikTok, Instagram, YouTube Shorts, LinkedIn, Facebook, X, Threads, Snapchat, Pinterest). It also analyses sentiment, classifies the content, ranks the best platform for it, and gives actionable recommendations.

The prediction engine is a **transparent rule-based model** with all weights visible in the code; **AI is optional** and only used to enrich the hook, caption and hashtags. Everything runs client-side: no servers, no accounts, no tracking.

[العربية](README.md)

<img src="docs/screenshots/homepage.png" alt="SadaScope home screen" width="100%" />

## Run it in two commands

```bash
npm install --ignore-scripts
npm run dev
```

Open http://localhost:5173. Requires Node.js 20.19+ (22 LTS recommended).

Production build and preview:

```bash
npm run build
npm run preview
```

`dist/` is a fully static site. To enable `SharedArrayBuffer` (faster WASM), serve it with:

```http
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: credentialless
```

These match the headers `vite dev` and `vite preview` send in `vite.config.ts`.

## What it does

- Forecasts reach, likes, comments, shares and saves per platform with a confidence band.
- Analyses text sentiment (10 emotions) and classifies content into 24 categories.
- Analyses an uploaded image or video locally (lighting, contrast, sharpness, motion, faces) — the file never leaves the device.
- Recommends the best platform and a publishing plan, and learns from the real results you log (local calibration).
- Optional AI enrichment (a local Qwen2.5 model via Transformers.js, or Pollinations with explicit consent) for the hook, alternative caption and hashtags. The core analysis works with no network.

## Methodology and limits

- The engine is **rule-based and transparent**: equations, per-platform signal weights and thresholds live in `src/core/algorithms.ts` and `src/core/predictor.ts`. There is no ML model trained on published posts.
- The accuracy figure reported in the Arabic README (MAPE 43.8% on 14 cases, run with `npm run eval:accuracy`) is an **internal, in-sample measure** on 14 manually estimated benchmark cases. The engine weights were tuned on those same cases, so it is **not external accuracy on real published data**. Replace the cases in `scripts/eval-accuracy.ts` with your own numbers to get an external check.
- Baseline engagement rates come from industry reports (Buffer 2025/2026, Socialinsider 2026) with different denominators, so SadaScope shows ranges, not guarantees. Predictions are estimates, not promises.
- Sentiment and classification use local lexicons/rules: solid for common Arabic and English, weaker on heavy sarcasm or slang.
- Tests: 14 files, 112 tests (`npm test`), plus typecheck and build (`npm run verify`), run in CI on every push and pull request.

## Privacy

- No backend, no accounts, no analytics or tracking.
- Images and videos are processed in the browser and discarded; only a thumbnail and extracted features are stored.
- All data stays in `localStorage` under `sadascope:*` keys. Export/import as JSON and delete everything from Settings.
- If you enable Pollinations, only the title/caption text is sent (after explicit consent, max 1400 chars, emails/numbers/links stripped); media is never sent. An API key, if you add one, is stored in `localStorage` in plain text on your device, sent only to Pollinations, and excluded from exports.
- The optional local model downloads once (about 420 MB), then runs offline. There is no service worker, so reloading the app offline requires a network connection for the static files first.

## Security and license

Report vulnerabilities as described in [SECURITY.md](SECURITY.md). Licensed under [MIT](LICENSE) © 2026 SadaScope contributors.
