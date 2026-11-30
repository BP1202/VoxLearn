# VoxLearn

**Turn knowledge into an experience.**

**Try it out:** https://storycraft-ai-ccf0a.web.app

VoxLearn is an offline-first, voice-assisted AI learning platform built with React, TypeScript, Vite, IndexedDB, and **Firebase AI Logic** hybrid inference (`firebase/ai` + `firebase/app-check`). Instead of static summaries or generic chat replies, VoxLearn transforms topics, notes, photos, and PDFs into interactive learning experiences, grounded document Q&A, and active-recall mastery challenges.

Built for **#BuildHybridAI 2026 (Web / Chrome)**.

---

## Key Features

- **Three Unified Learning Formats** (`Learn` tab)
  - **Visual Story & Cinema** (Story + Movie Storyboard)
  - **Guided Lab & Memory** (Step-by-Step Tutorial + Memory Palace)
  - **Simulation & Quiz** (Interactive Simulation + Quiz & Assessment)
  - Every experience is validated with **Zod** schemas, supports inline editing, slide-deck presentation mode, and multi-language audio narration.
- **Knowledge Desk** (`Knowledge` tab)
  - Upload PDFs, images, or text notes and store them locally in IndexedDB.
  - Ask questions grounded in your uploaded sources with verified page citations, a side-by-side PDF/text reader, contextual word explanations, and Speak & Master pronunciation practice.
- **Practice Arena (PlayForge)** (`Practice` tab)
  - Four active-recall challenge modes: **Recall Rush**, **Word Forge**, **Reality Lab**, and **Teach & Defeat** with adaptive timers (`1m`, `3m`, `5m`) and mastery tracking.
- **Voicy — Interactive Product Explainer**
  - Zero-hallucination, deterministic guided tour with glowing UI spotlights and customizable Web Speech narration (`Tour This Tab` or `Full App Tour`).
- **Offline-First Library** (`My Learning` tab)
  - Revisit saved lessons, practice games, history, and your vocabulary dictionary completely offline via IndexedDB (`idb`) and a static-shell PWA service worker (`public/sw.js`).
- **Accessible & Customizable** (`Settings` tab + Header)
  - Dark & Light theme switcher, High-Contrast mode, text scaling (`90%`–`125%`), spoken playback speed (`0.85x`–`1.2x`), and a curated **VoxLearn Voice** picker.

---

## What Makes VoxLearn Special

- **Highlight Any Word for Instant Meaning, Example & Audio**
  - Highlight any unfamiliar word inside generated lessons or Knowledge Desk answers to open an instant contextual popover with its definition, real-world example, spoken pronunciation, and one-click save to your offline Vocabulary Dictionary.
- **Zero-Boredom Generation Wait (`Curiosity Break`)**
  - Nobody likes staring at a spinner while AI generates content. While Firebase AI Logic prepares your lesson or Practice Arena mission, VoxLearn keeps you engaged with bite-sized mini-activities — funny math problems, riddles, quick quizzes, fill-in-the-blanks, and random number/letter picks — and alerts you as soon as your experience is ready.
- **Speak & Writing Skill Check**
  - Dedicated **Speak & Master** reading/pronunciation practice and **Reflection & Application** writing/speaking checks give learners immediate, constructive feedback on clarity, comprehension, and real-world thinking.
- **Voicy — Your VoxLearn Guide**
  - Voicy introduces itself and walks new users through either the current tab or the entire app, automatically scrolling, spotlighting each UI section, and narrating with your chosen VoxLearn voice and speed.

---

## Hybrid AI & Privacy Architecture

VoxLearn uses the **Firebase AI Logic** JavaScript SDK (`firebase/ai`) with explicit hybrid inference controls:

1. **Private Local Mode (`InferenceMode.ONLY_ON_DEVICE`)**
   - Runs 100% on-device via Chrome's built-in Gemini Nano model.
   - Never silently falls back to cloud inference; explains clearly if local inference is unavailable on the current browser or hardware.
2. **Smart Hybrid Mode (`InferenceMode.PREFER_ON_DEVICE`)**
   - Prefers on-device Gemini Nano for fast, private, zero-cost inference and falls back to Google Cloud (`gemini-3.8-flash`) only with explicit user consent when multimodal input or unsupported capabilities require it.
3. **Actual Source Transparency**
   - Every generated response inspects and displays the runtime `inferenceSource` (`ON_DEVICE` vs `IN_CLOUD`) and latency.
4. **Security & Prompt Injection Defense**
   - Secured with **Firebase App Check** (`initializeAppCheck` with reCAPTCHA Enterprise in production and debug tokens in local development).
   - Treats all user topics, pasted notes, and uploaded files as untrusted data, wrapped in explicit data delimiters with fixed system instructions and strict Zod output validation.

---

## Technology Stack

- **Frontend**: React 19, TypeScript (strict), Vite 8, CSS3, `lucide-react`
- **Firebase**: `firebase/ai` (Firebase AI Logic Hybrid Inference), `firebase/app-check`
- **Validation & Persistence**: Zod (`^4.6.7`), IndexedDB (`idb`), `pdfjs-dist`

---

## Setup Instructions

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env.local` and add your Firebase Web App configuration:

```bash
cp .env.example .env.local
```

> **Security note**: Never commit `.env.local`, service account credentials, or App Check debug tokens.

### 3. Firebase App Check Setup
- **Development (`npm run dev`)**: App Check automatically enables debug mode (`FIREBASE_APPCHECK_DEBUG_TOKEN = true`) and logs a debug token in the browser console. Register it in **Firebase Console -> App Check -> Apps -> Manage debug tokens**.
- **Production (`npm run build`)**: Set `VITE_FIREBASE_APPCHECK_SITE_KEY` in `.env.local` to your reCAPTCHA Enterprise site key.

### 4. Run Locally
```bash
npm run dev
```

### 5. Build for Production
```bash
npm run build
```

---

## Platform Notes & Limitations

- **Web On-Device Inference**: Requires a supported desktop Chrome environment with Gemini Nano enabled and downloaded.
- **Offline Reading vs. Offline Generation**: Saved learning packs, uploaded documents, and practice history work offline in any modern browser. Offline AI generation requires local Gemini Nano availability.

---

## License

Licensed under the **Apache License 2.0**. See [LICENSE](LICENSE).
