# VoxLearn

**Turn knowledge into an experience.**

VoxLearn is a voice-powered, offline-first AI interactive learning platform built with React, TypeScript, Vite, IndexedDB, and **Firebase AI Logic** hybrid inference. It transforms topics, concepts, notes, and uploaded materials into engaging learning experiences, interactive mastery challenges, and offline-ready knowledge tools.

---

## Core Capabilities

- **VoxLearn Studio**: Turn natural-language problem descriptions into declarative `CreateSpaceAppSpec v1.0` JSON applications, customize fields/branding, refine iteratively with AI, and verify logic deterministically.
- **Controlled Runtime & Safe Rules Engine**: Renders approved UI blocks (`kpi_strip`, `alert_banner`, `record_form`, `record_table`, `chart_bar`, `calculator`) and evaluates formulas/alerts deterministically with **zero `eval` or arbitrary AI-generated JavaScript**.
- **My Apps Library (Local Ownership)**: Save, reopen, rename (preserving records), duplicate, export/import `.createspace.json` packages, and run full CRUD offline in IndexedDB (`createspace_ai_db`).
- **Starter Catalog**: Five curated, verified offline-ready templates (Expense & Budget Manager, Classroom Attendance Tracker, Small Business Inventory & Margin, Equipment Maintenance Log, Study & Revision Planner).
- **Offline PWA Shell**: `manifest.webmanifest` + `public/sw.js` caches same-origin static app-shell assets for offline reloads while never caching secrets, Firebase requests, or private user data.
- **Six Interactive Learning Modes**: Story, Movie Storyboard / Cinema Stage, Step-by-Step Tutorial, Memory Palace, Interactive Simulation, and Quiz & Assessment — with voice read-aloud, slide deck mode, and mastery practice arena.

---

## Technology Stack

- **Frontend**: React 19, TypeScript, Vite 8, CSS3, `lucide-react`
- **AI & Security**: Firebase JavaScript SDK (`firebase/ai`, `firebase/app-check`), Hybrid Inference (`ONLY_ON_DEVICE` / `PREFER_ON_DEVICE`)
- **Validation & Persistence**: Zod (`^4.6.7`), IndexedDB (`idb`)

---

## Setup Instructions

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Firebase Environment Variables
Copy `.env.example` to `.env.local` and fill in your Firebase Web App config from the Firebase Console:

```bash
cp .env.example .env.local
```

> **Security note**: Never commit `.env.local`, service account credentials, or App Check debug tokens.

### 3. Firebase App Check Setup
- **Development (`npm run dev`)**: App Check automatically enables debug mode (`FIREBASE_APPCHECK_DEBUG_TOKEN = true`) and logs a temporary debug token in the browser console. Register that token in **Firebase Console → App Check → Apps → Manage debug tokens**.
- **Production (`npm run build`)**: Set `VITE_FIREBASE_APPCHECK_SITE_KEY` in `.env.local` to your reCAPTCHA Enterprise site key.

### 4. Run Locally
```bash
npm run dev
```

### 5. Build & Verify
```bash
npm run build
```

---

## Hybrid AI & Privacy Model

1. **Private Local Mode (`ONLY_ON_DEVICE`)**: Runs exclusively on-device via Chrome Gemini Nano. Never falls back to cloud inference; if local inference is unavailable on the current browser/hardware, generation pauses with an explanation.
2. **Smart Hybrid Mode (`PREFER_ON_DEVICE`)**: Prefers on-device Gemini Nano and falls back to Google Cloud (`gemini-3.8-flash`) only with explicit user consent.
3. **Actual Source Transparency**: Every generated experience or app displays the actual SDK `inferenceSource` (`ON_DEVICE` vs `IN_CLOUD`).
4. **Offline Runtime vs Offline AI**: Saved mini-applications and their IndexedDB records run 100% offline on any browser. AI *creation* offline requires a supported desktop Chrome environment with Gemini Nano downloaded.

---

## License

Licensed under the **Apache License 2.0**. See [LICENSE](LICENSE).
