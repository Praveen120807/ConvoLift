# ConvoLift
### Learn from Every Answer. Improve with Every Attempt.

ConvoLift is an AI-powered English speaking improvement platform designed to help students, job seekers, and interview candidates improve their communication skills through practical speaking exercises and structured feedback.

Instead of simply teaching vocabulary or grammar, ConvoLift focuses on how users actually communicate. Users record their answers to interview-style questions, review their speaking reports, translate explanations into their preferred language, listen to improved sentences, and track their improvement over time.

**Project Track:** Learn a New Skill  
**Hackathon:** Sarvam AI Year-End Hackathon 2026  
**Current Status:** Day 3 — All four core **Sarvam AI** integrations (**Saaras v4**, **Sarvam 105B**, **Mayura v1**, **Bulbul v4 Flash**) are implemented, wired end-to-end across React + Express, verified live via API tests, and all mock reports/history have been removed.

---

## 1. The Problem

Many students and job seekers understand English but struggle to communicate effectively during interviews and professional conversations.

Common difficulties include:

- Grammar and sentence construction mistakes.
- Repeated use of filler words.
- Limited vocabulary and repetitive expressions.
- Difficulty structuring answers.
- Lack of awareness about recurring communication mistakes.
- Limited opportunities to practise and measure improvement.

Traditional language-learning applications often focus on lessons and vocabulary rather than analysing how users communicate in realistic situations.

## 2. Our Solution

ConvoLift provides a structured, end-to-end speaking-practice workflow:

```text
Record Answer → Saaras v4 (STT) → Sarvam 105B (Analysis) → Mayura v1 (EN/TE/HI) → Bulbul v4 Flash (TTS)
```

**Core idea:**

> One recording identifies a mistake. Multiple recordings reveal a pattern.

## 3. Key Features

### A. Record — Speaking Practice

- Categorised interview question bank (`Introduction`, `Technical`, `Behavioural`, `HR`).
- Browser-based audio recording via MediaRecorder API with timer, pause/resume, playback, discard, and re-record.
- Live staged submission (`Transcribing your answer…` → `Analysing your answer…`) with duplicate-submit prevention and retry handling.
- Independent failure recovery: if Saaras fails, analysis does not run and audio is preserved; if Sarvam 105B fails, the live transcript is preserved with an in-place **Retry Analysis** button.

### B. Report — Live Speaking Feedback

- **Live verbatim transcript** from **Sarvam Saaras v4** with detected `languageCode`.
- **Overall score** and **5 category scores** (`grammar`, `vocabulary`, `clarity`, `relevance`, `structure`) from **Sarvam 105B**.
- **Strengths**, **grammar corrections**, **vocabulary suggestions**, **weak sentences**, **professionally improved answer**, and **3 actionable recommendations**.
- **Feedback translation** via **Sarvam Mayura v1** (`English`, `Telugu`, `Hindi`) with in-memory caching to avoid duplicate API calls.
- **On-demand speech playback** via **Sarvam Bulbul v4 Flash** (**Listen / Pause** buttons on the improved answer and grammar corrections).
- **Session audio playback** preserved for the latest recording.

### C. Progress — Session Tracking

- Tracks real attempts recorded in the current browser session (starts empty — zero mock data).
- Displays observed grammar/vocabulary issue counts, score trends, and clickable attempt history.

## 4. Technology Stack

### Frontend

| Technology | Purpose |
|---|---|
| React 19 | UI development |
| Vite | Development server and build tool |
| JavaScript | Application logic |
| Tailwind CSS 4 | Styling and responsive design |
| React Router | Application navigation |
| Lucide React | Icons |
| MediaRecorder API | Browser audio recording |

### Backend

| Technology | Purpose | Status |
|---|---|---|
| Node.js | JavaScript runtime (ES Modules) | Completed |
| Express.js 5 | REST API server | Completed |
| Multer | In-memory multipart audio upload (≤ 4 MB) | Completed |
| Native Fetch API | Server-side Sarvam API communication | Completed |
| dotenv & cors | Environment configuration & CORS | Completed |
| PostgreSQL | Persistent application storage | Planned |

### AI Integration

| Sarvam Product | Model | Purpose | Status |
|---|---|---|---|
| **Saaras v4** | `saaras:v4` (`verbatim`) | Live speech-to-text transcription | **Completed & Verified Live** |
| **Sarvam 105B** | `sarvam-105b` | Structured interview answer analysis | **Completed & Verified Live** |
| **Mayura v1** | `mayura:v1` (`modern-colloquial`) | English → Telugu / Hindi explanations | **Completed & Verified Live** |
| **Bulbul v4 Flash** | `bulbul:v4-flash` | On-demand English / Telugu / Hindi TTS | **Completed & Verified Live** |

## 5. Backend API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Service health check (`{ "status": "UP", "application": "ConvoLift" }`) |
| `POST` | `/api/audio/upload` | Validates multipart audio (`audio` field, ≤ 4 MB, memory storage) |
| `POST` | `/api/audio/transcribe` | Transcribes audio via **Sarvam Saaras v4** (`verbatim`) |
| `POST` | `/api/audio/speak` | Synthesizes speech via **Sarvam Bulbul v4 Flash** (returns binary `audio/wav`) |
| `POST` | `/api/analysis/analyze` | Analyses `{ question, transcript }` via **Sarvam 105B** |
| `POST` | `/api/translation/translate-feedback` | Translates feedback `{ text, targetLanguage }` via **Sarvam Mayura v1** |
| `POST` | `/api/sessions` | Creates a practice session (`question`, `category`) — in-memory |
| `GET` | `/api/sessions` | Lists available sessions — in-memory |
| `GET` | `/api/sessions/:sessionId` | Retrieves a session by UUID — in-memory |
| `GET` | `/api/reports/:sessionId` | Retrieves the report for a session (returns `404` until generated) |

Supported audio MIME types: `audio/webm`, `audio/wav`, `audio/mpeg`, `audio/mp4`, `audio/ogg`, `audio/aac`.

## 6. Application Structure

```text
ConvoLift/
├── README.md
├── .gitignore
├── backend/
│   ├── src/
│   │   ├── config/env.js
│   │   ├── controllers/
│   │   │   ├── analysis.controller.js
│   │   │   ├── audio.controller.js
│   │   │   ├── health.controller.js
│   │   │   ├── report.controller.js
│   │   │   ├── session.controller.js
│   │   │   └── translation.controller.js
│   │   ├── middleware/
│   │   │   ├── error.middleware.js
│   │   │   └── upload.middleware.js
│   │   ├── routes/
│   │   │   ├── analysis.routes.js
│   │   │   ├── audio.routes.js
│   │   │   ├── health.routes.js
│   │   │   ├── report.routes.js
│   │   │   ├── session.routes.js
│   │   │   └── translation.routes.js
│   │   ├── services/
│   │   │   ├── sarvam.service.js
│   │   │   ├── sarvamAnalysis.service.js
│   │   │   ├── sarvamTranslate.service.js
│   │   │   ├── sarvamTts.service.js
│   │   │   └── session.service.js
│   │   ├── utils/
│   │   │   ├── audio.util.js
│   │   │   └── validation.util.js
│   │   └── app.js
│   ├── server.js
│   ├── .env.example
│   ├── .gitignore
│   ├── package.json
│   └── README.md
└── frontend/
    ├── public/
    ├── src/
    │   ├── components/
    │   │   ├── report/
    │   │   │   └── ListenButton.jsx
    │   │   └── progress/
    │   ├── config/api.js
    │   ├── context/SessionContext.jsx
    │   ├── data/questions.js
    │   ├── hooks/useAudioRecorder.js
    │   ├── pages/
    │   │   ├── RecordPage.jsx
    │   │   ├── ReportPage.jsx
    │   │   └── ProgressPage.jsx
    │   ├── utils/
    │   │   ├── audioApi.js
    │   │   └── progressCalculations.js
    │   ├── App.jsx
    │   ├── main.jsx
    │   └── index.css
    ├── .env.example
    ├── package.json
    └── vite.config.js
```

## 7. Day 3 Progress Report

### Completed

- [x] Integrated **Sarvam 105B** (`POST /api/analysis/analyze`) with strict JSON schema validation and reasoning-token handling (`max_tokens: 4096`).
- [x] Integrated **Sarvam Mayura v1** (`POST /api/translation/translate-feedback`) for English → Telugu (`te-IN`) & Hindi (`hi-IN`) explanations with 1,000-character limit validation.
- [x] Integrated **Sarvam Bulbul v4 Flash** (`POST /api/audio/speak`) returning binary `audio/wav` for English, Telugu, and Hindi with 2,500-character limit validation and valid persona IDs.
- [x] Added reusable `<ListenButton />` component with loading state, play/pause toggle, duplicate-request guard, inline errors, and `URL.revokeObjectURL` cleanup.
- [x] Wired the full 4-model pipeline (`Record → Saaras v4 → Sarvam 105B → Mayura v1 → Bulbul v4 Flash`) into `RecordPage`, `SessionContext`, and `ReportPage` with independent error handling and in-memory translation caching.
- [x] Added centralized frontend API configuration (`frontend/src/config/api.js` and `frontend/.env.example`).
- [x] Removed `frontend/src/data/mockData.js` and extracted the static question bank into `frontend/src/data/questions.js` — zero mock reports or history remain.
- [x] Passed live API verification across all 4 Sarvam models and full static/security audit (`0` vulnerabilities, `0` secrets exposed in frontend).

### Pending

- [ ] Interactive browser click-through verification (physical microphone recording & speaker playback).
- [ ] PostgreSQL integration for persistent sessions, reports, and cross-session recurring mistakes.
- [ ] Structured filler-word counting from live transcripts.
- [ ] Production deployment (Vercel frontend & backend).

## 8. Running the Project Locally

### Prerequisites

- **Node.js** & **npm**
- A **Sarvam AI API key** (`SARVAM_API_KEY`)

### 1. Backend Setup

```bash
cd backend
npm install
cp .env.example .env
# Add your real SARVAM_API_KEY to backend/.env (never commit .env)
npm run dev
```

Backend runs at `http://localhost:5000` (health check: `GET http://localhost:5000/api/health`).

### 2. Frontend Setup

In a separate terminal:

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Frontend runs at `http://localhost:5173`.

## 9. Verification Results

| Component | Check | Result |
|---|---|---|
| Static & security audit | 24 backend JS syntax checks, frontend secret scan, `.gitignore`, `npm audit` | **PASS** (`0` secrets, `0` vulnerabilities) |
| Saaras v4 (`saaras:v4`) | Live WAV transcription + empty/missing/unsupported/401/503 checks | **PASS** (exact verbatim match, `en-IN`) |
| Sarvam 105B (`sarvam-105b`) | Live structured JSON analysis + validation/401/503/malformed checks | **PASS** (`overallScore`, 5 categories, 3 recommendations) |
| Mayura v1 (`mayura:v1`) | Live EN → Telugu & EN → Hindi + limit/lang/empty/401/503 checks | **PASS** |
| Bulbul v4 Flash (`bulbul:v4-flash`) | Live EN/TE/HI binary WAV (`RIFF`/`WAVE`, 22,050 Hz) + validation/401 | **PASS** |
| Frontend (`frontend/`) | `npm run build` (post mock-data removal) | **PASS** (`2.72s`, 0 errors, `334.98 kB` JS bundle) |

## 10. Current Limitations

1. **In-memory storage:** Sessions, reports, and translation caches reset on page reload or server restart until PostgreSQL is integrated.
2. **Filler words:** Not yet extracted as structured counts from live Sarvam 105B output.
3. **Upload & duration limits:** Multer enforces a **4 MB** upload cap (aligned with Vercel's 4.5 MB body limit), and Sarvam REST STT supports recordings up to **30 seconds**.
4. **Browser mic/speaker check:** Physical microphone capture and speaker playback require a manual test in your browser at `http://localhost:5173/record`.

---

**ConvoLift — Learn from Every Answer. Improve with Every Attempt.**
