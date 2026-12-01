# Gesture Particle Studio

## 1. Overview

**Gesture Particle Studio** is an interactive browser-based 3D particle studio powered by **Three.js**, custom **GLSL shaders**, and **MediaPipe Tasks Vision**. Sculpt up to 50,000 real-time GPU particles using natural webcam or mobile camera hand gestures—or configure formations, color palettes, presets, and exports directly through the studio interface.

---

## 2. Features

- **Real-Time WebGL GPU Particle Engine**: Smooth morphing across 8 formations (`Galaxy`, `Sphere`, `Heart`, `Explosion`, `Spiral`, `Waves`, `Fireworks`, and `Text Formation`) with adjustable count (`5,000–50,000`), size, speed, glow, and warm amber/gold color palettes.
- **Two-Hand MediaPipe Tracking**: Tracks up to 2 hands and 21 landmarks per hand in real time with a live skeleton overlay and automatic GPU-to-CPU delegate fallback.
- **Gesture Interaction & Profiles**:
  - **Open Palm** → Repel particles
  - **Closed Fist** → Attract particles
  - **Pinch** → Orbit force & dynamic particle sizing
  - **Two Fingers** → Switch formation (cooldown-protected)
  - **Hand Movement** → Spatial interaction focal point & particle trails
  - **Two-Hand Spread** → Global particle expansion & contraction
  - Built-in `Classic`, `Creative`, `Cinematic`, and editable `Custom` interaction profiles plus fast-motion bursts, gesture color shifts, and ambient lighting.
- **User Experience & Studio Tools**:
  - Live-canvas Welcome screen & restartable 10-step Onboarding Tutorial
  - Interactive Gesture Calibration Wizard with separation validation
  - Custom & Built-in Visual Presets Library (non-destructive Preview, Save, Rename, Duplicate, Delete, Restore Defaults)
  - Fullscreen Presentation Mode (`F` / `Esc`), PNG canvas screenshot export (`S`), and collapsible real-time Performance Monitor (`Auto`, `Low`, `Balanced`, `High`)
  - Keyboard shortcuts (`F`, `Space`, `R`, `N`, `P`, `S`, `H`, `G`, `?`) and React `ErrorBoundary` recovery.

---

## 3. Technology Stack

- **Frontend**: React `19.x`, TypeScript `5.9.x`, Vite `8.x`, Lucide React
- **3D Rendering**: Three.js (`THREE.WebGLRenderer`, custom GLSL vertex & fragment shaders)
- **Hand Tracking**: `@mediapipe/tasks-vision@1.2.3` (`HandLandmarker` in `VIDEO` mode)
- **Linting & Testing**: ESLint, oxlint, Node built-in test runner (`node --test`)
- **Deployment Target**: Static Vite SPA (Vercel-ready, zero backend or database)

---

## 4. Prerequisites

- **Node.js** `20.x` or newer
- **npm** `10.x` or newer
- Modern browser with WebGL support (and a camera + HTTPS/localhost for hand tracking)

---

## 5. Installation Instructions

```bash
npm install
```

---

## 6. Development Commands

```bash
# Start Vite dev server
npm run dev

# Type-check TypeScript project
npx tsc -b

# Run ESLint and oxlint
npm run lint
npm run lint:ox

# Run automated unit and regression tests
npm test
```

> **Windows PowerShell note**: If execution policy blocks `npm.ps1` / `npx.ps1`, invoke `npm.cmd` and `npx.cmd`.

---

## 7. Production Build Instructions

```bash
# Type-check and build optimized production bundle into dist/
npm run build

# Preview production dist/ bundle locally
npm run preview
```

---

## 8. Vercel Deployment Instructions

This repository includes a `vercel.json` configured for static Vite SPA hosting with asset caching, security headers, and `Permissions-Policy: camera=(self)`.

1. Push the repository to GitHub/GitLab/Bitbucket (or import the project in the Vercel dashboard).
2. Confirm Vercel settings (auto-detected from `vercel.json`):
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
3. Deploy. Vercel serves the app over **HTTPS** automatically, enabling camera access across desktop and mobile browsers.

---

## 9. HTTPS Camera Permission Requirements

- Browsers restrict `navigator.mediaDevices.getUserMedia` to **secure contexts** (`https://` or `http://localhost`).
- Testing on mobile phones over a local LAN IP (`http://192.168.x.x`) will fail with an insecure-context error unless tunneled/served via **HTTPS** (e.g., Vercel preview/production deployment).
- Camera permissions are **never requested automatically** on page load—the browser prompt appears only after clicking **Connect Camera**.

---

## 10. MediaPipe Model & WASM Asset Information

- **Local WASM Runtime**: Pre-packaged `@mediapipe/tasks-vision@1.2.3` binaries live in `public/mediapipe/wasm/` (`vision_wasm_internal.js`, `vision_wasm_internal.wasm`, `vision_wasm_module_internal.js`, `vision_wasm_module_internal.wasm`) and are served directly from `/mediapipe/wasm`.
- **CDN WASM Fallback**: `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/wasm` is configured as a fallback in `src/vision/HandTrackingConfig.ts` if local WASM loading fails.
- **HandLandmarker Model**: Loaded at camera tracking start from Google Storage (`https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`). **First-time hand tracking initialization requires internet access** so the browser can download (and HTTP-cache) the model file.

---

## 11. Browser Compatibility

Designed for modern WebGL2/WebGL + MediaDevices browsers:

- **Desktop**: Google Chrome, Microsoft Edge (recommended for WebGL GPU delegate + fast WASM performance)
- **Mobile**: Chrome on Android (over HTTPS), Safari on iOS/iPadOS where WebGL and `getUserMedia` are supported (note: iOS Safari restricts Fullscreen API on non-video containers; the studio handles fullscreen fallback cleanly)
- **In-app WebViews**: Embedded social/messaging webviews frequently restrict `getUserMedia`; open the deployed HTTPS URL in Safari or Chrome directly.

---

## 12. Performance Recommendations

- **Desktop**: Runs up to `50,000` particles at `30 FPS` hand-tracking inference and `1280×720` ideal camera stream.
- **Mobile / Battery Devices**: Automatically defaults to lighter mobile video resolution (`960×540`), `24 FPS` tracking cadence, and capped DPR (`<= 1.25`).
- If frame rates drop on lower-power GPUs:
  - Switch **Quality** to **Low** or **Balanced** in the **Performance Monitor** or **Studio Settings**.
  - Lower **Particle Count** (`10,000`–`18,000`) or disable **Particle Trails** / **Ambient Background** in **Controls**.

---

## 13. Troubleshooting

- **"HTTPS Required" / Camera Blocked**: Verify the URL begins with `https://` (or `http://localhost`). Check browser site permissions (lock/site settings icon) and ensure no other video call app holds exclusive camera access, then click **Retry Camera**.
- **MediaPipe Model Failed to Load**: Confirm internet access for `storage.googleapis.com` and click **Retry Model Load** inside the Camera panel.
- **WebGL Fallback / Context Lost**: Enable hardware acceleration in browser settings, close background GPU-heavy tabs, and click **Retry WebGL Engine** if prompted.

---

## 14. Privacy Information

- **Zero Video Recording or Uploads**: All camera video processing and 21-point hand landmark detection execute **locally inside your browser**. No video frames, images, or landmark streams are uploaded or stored remotely.
- **Zero Tracking or Backend**: There is no backend server, analytics tracker, or database. Saved presets, calibration thresholds, and preferences are stored only in your browser's `localStorage`.
- **Network Access Disclosure**: The only external requests triggered by the app are fetching the official Google `hand_landmarker.task` model (and jsDelivr WASM fallback if `/mediapipe/wasm` fails) when activating hand tracking.
