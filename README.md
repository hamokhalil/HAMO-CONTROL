# HAMO CONTROL — Smart Device & Digital Command Center

A complete, working web application built with plain HTML5, CSS3 and JavaScript. No build step, no backend, no tracking. Every reading it shows comes from your own browser or from a public service you explicitly ask it to contact.

**Live site:** published with GitHub Pages from the `main` branch (root folder).

---

## 1. Running it locally

The app is static, but the Service Worker and the clipboard/Crypto APIs need a real HTTP origin (not `file://`). Any static server works:

```bash
# Python (already installed on most systems)
cd HAMO-CONTROL
python3 -m http.server 8080
# then open http://localhost:8080/
```

```bash
# or Node.js
npx serve .
```

```bash
# or VS Code: "Live Server" extension → Open with Live Server
```

Open the address the server prints. `localhost` counts as a secure context, so the Service Worker, Web Crypto hashing and clipboard all work there.

## 2. Publishing on GitHub Pages

**Option A — this repository (already done)**

1. Push the project to the `main` branch of a public repository.
2. In the repository: **Settings → Pages**.
3. Under *Build and deployment* choose **Deploy from a branch**, branch **main**, folder **/ (root)**, then **Save**.
4. Wait for the deployment to finish. The site is served at
   `https://<username>.github.io/<repository>/`.

**Option B — a new copy**

```bash
git init
git add .
git commit -m "HAMO CONTROL"
git branch -M main
git remote add origin https://github.com/<username>/HAMO-CONTROL.git
git push -u origin main
```

Then enable Pages as in Option A. Nothing else is required: there is no build, no npm install, no environment variables. The paths in the app are all relative, so it works from a repository sub-path as well as from a custom domain root.

## 3. Files

```
index.html                 Shell: loading screen, sidebar, top bar, script order
manifest.webmanifest       PWA manifest (name, icons, shortcuts, standalone display)
sw.js                      Service worker: core cache + offline navigation
css/base.css               Design tokens, themes, reset, loading screen, toasts
css/app.css                Layout, sidebar, cards, controls, responsive rules
js/i18n.js                 English + Arabic dictionary and translation helper
js/ui.js                   Icons, DOM helpers, toasts, modals, formatters, detection
js/store.js                Settings, statistics, network log (localStorage)
                           + files, folders, notes (IndexedDB)
js/charts.js               Small hand-written SVG charts (line, bars, gauge, donut)
js/app.js                  Shell: routing, navigation, clock, theme, PWA wiring
js/sections/dashboard.js   Live dashboard
js/sections/internet.js    Speed, latency, stability, IP, reachability, log
js/sections/device.js      Device, display, hardware, technology, PWA status
js/sections/files.js       File manager + image convert/compress
js/sections/tools.js       Tool registry and tool grid
js/tools/create.js         QR, barcode, password generator
js/tools/convert.js        Encoder, Base64, JSON, HTML/CSS/JS formatters, hash,
                           units, colour picker
js/tools/time.js           Calculator, stopwatch, timer, world clock, notes
js/sections/performance.js Benchmarks, resource timing, history, HTML report
js/sections/security.js    Password strength, link reputation, HTTPS, permissions
js/sections/settings.js    Appearance, language, notifications, privacy, data
vendor/                    Third-party libraries, stored locally (see credits)
icons/                     App icons (192, 512, maskable) and favicon
```

## 4. What each section does

**Dashboard** — live clock and date, connection status and the Network Information API values, battery level and charging state, browser and OS, screen and viewport, storage quota, usage counters counted locally, a seven-day activity chart and a capability snapshot. Anything the browser refuses to expose is labelled as unavailable.

**Internet tools** — download/upload throughput measured against Cloudflare's public speed test endpoints, latency and jitter from repeated probes, a stability test that reports spread across samples, public IP lookup through ipify (only when you press the button), a reachability test against four sites, and a stored log of past results.

**Device information** — browser, version, engine, OS, platform, languages, time zone, user agent, screen and viewport, pixel ratio, colour depth, orientation, touch support, logical processors, device memory where reported, GPU renderer from WebGL, 40 capability checks and PWA status.

**File manager** — files you pick are stored in this browser's IndexedDB. Search, sort by name/size/type/date, virtual folders, previews for images, audio, video, PDF and text, download, delete, plus image conversion (JPEG/PNG/WebP) and compression with a quality and size control. The site can only read files you choose; it cannot browse your device.

**Advanced tools (17)** — QR generator, barcode generator (CODE128, CODE39, EAN13, EAN8, UPC, ITF14, MSI, pharmacode, codabar, CODE93), password generator, text encoder/decoder (URL, HTML, hex, ROT13), Base64 converter for text and files, JSON formatter/minifier/key sorter, HTML, CSS and JavaScript formatters, SHA-1/256/384/512 hash generator, colour picker with HEX/RGB/HSL/HSV and shades, unit converter (8 categories), scientific calculator with a real expression parser, stopwatch with laps, countdown timer with tone and notification, world clock, and a notes manager.

**Performance centre** — JavaScript execution benchmark, a 2,500-node render/layout measurement, a two-second animation frame count, main-thread task delay, page resource timing and navigation timing. Runs are stored so you can compare them, and the report downloads as a self-contained HTML file.

**Security centre** — the link check is bounded and fails honestly: every external call has an 8–10 second ceiling, a failure is typed (unreachable, timeout, HTTP error, response that is not a DNS or registry record), the resolver attempt line names which service failed and why, and a check that could not consult the blocklist is labelled **Blocklist not checked** rather than clean. Plain `http://` links get their own warning. Local password strength analysis with pattern checks and an entropy estimate, strong password generation, a link reputation lookup that sends **only the hostname** to Cloudflare's security DNS and to the domain registry (RDAP) after you tick consent, an HTTPS explanation, the site's own permission states, and protection tips. Nothing you type is stored or transmitted.

**Settings** — theme, accent colour, font size, motion, language (English/العربية with full RTL), notification permission, local statistics switch, export/import of settings as JSON, and a reset that clears only HAMO CONTROL data.

## 5. Which tools need internet

| Works offline | Needs internet |
| --- | --- |
| Dashboard readings (except IP), device info, file manager, all 17 tools, notes, performance tests, password strength, HTTPS and permission panels, settings | Speed/latency/stability tests, public IP lookup, reachability test, link reputation lookup |

The interface itself opens offline once the service worker has cached the core files. The service worker is scoped to this project's directory and its cache names are prefixed with `hamo-control-`, so it cannot interfere with another site that shares the same `github.io` origin.

## 6. Storage and privacy

- Settings, statistics, network log and performance runs live in `localStorage` under keys beginning `hamo-control.`.
- Files, folders and notes live in the IndexedDB database `hamo-control-db`.
- Nothing is uploaded. There is no analytics, no account and no server.
- This is ordinary browser storage: it is not encrypted, and clearing site data (or the browser's own cleanup) deletes it. Keep a copy of anything you would not want to lose.
- Password fields are transient: they are never saved and never sent.

## 7. Browser support

Tested in Chrome (desktop and a 390 × 844 phone viewport). Built for current Chromium, Firefox and Safari: features that a browser does not implement are shown as unavailable rather than faked. Some values (battery, device memory, Network Information, data saver, GPU renderer) are only exposed by some browsers.

## 8. Credits

Third-party libraries are stored locally in `vendor/`, not loaded from a CDN, so the app keeps working offline:

- **qrcode-generator** by Kazuhiko Arase — MIT
- **JsBarcode** by Johan Lindell — MIT
- **js-beautify** — MIT

Everything else is written for this project. Icons are hand-written SVG paths.

## 9. Language

The app opens in **Egyptian colloquial Arabic** with a full RTL layout; the English version is one tap away on the globe button in the top bar and the choice is remembered. Every user-facing string lives in two files: `js/i18n.ar.js` (Egyptian Arabic) and the `EN` table inside `js/i18n.js`. Technical names people say in English (QR, JSON, Base64, API, PWA, URL, timeout) stay in English inside the Arabic sentence. Numbers and clock times use Latin digits in both languages.

## 10. Updates and the service worker

The worker cache is versioned (`hamo-control-v<version>`). Each release bumps the constant in `sw.js`, so a returning visitor gets a new cache and the previous one is deleted during activation. `index.html` is fetched network-first, assets are stale-while-revalidate, and the worker script itself is registered with `updateViaCache: 'none'` so a new `sw.js` is seen on the next visit. When a new worker finishes installing while an old one is still in control, the page shows a "reload to update" bar; the Settings page has a **Check for updates** button that asks the browser directly.

## 11. Version

1.2.1 — Arabic copy review: fixed malformed words, broken verb forms and mixed prefixes across the Egyptian strings (including the storage/privacy line, the resolver failure wording and the HTTPS secure-context labels).

1.2.0 — full Egyptian Arabic interface as the default language with the English version kept, RTL layout verified at phone and desktop widths, Latin digits for numbers and clock times, and every hard-coded English string moved into the translation files.

1.1.3 — review pass: registrar line in the link report, local-time day statistics, pattern-aware password scoring with an explicit estimate disclaimer, a link check that states its limits and never calls a link safe, public-suffix-aware base-domain extraction, versioned service worker with an update prompt, and per-browser explanations where battery, memory or network readings are unavailable.
