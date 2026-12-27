# ConvoLift
### Learn from Every Answer. Improve with Every Attempt.

ConvoLift is an AI-powered English speaking improvement platform designed to help students, job seekers, and interview candidates improve their communication skills through practical speaking exercises and structured feedback.

Instead of simply teaching vocabulary or grammar, ConvoLift focuses on how users actually communicate. Users record their answers to interview-style questions, review their speaking reports, identify recurring mistakes, and track their improvement over time.

**Project Track:** Learn a New Skill  
**Hackathon:** Sarvam AI Year-End Hackathon 2026  
**Current Status:** Day 2 — Node.js + Express backend built and **Sarvam Saaras v4** (`verbatim` mode) live speech-to-text integrated end-to-end. Additional AI analysis and database persistence pending.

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

ConvoLift provides a structured speaking-practice experience.

Users select a question, record their response, and receive a detailed report highlighting areas that need improvement.

The long-term objective is to move beyond individual feedback and identify patterns across multiple attempts.

**Core idea:**

> One recording identifies a mistake. Multiple recordings reveal a pattern.

## 3. Key Features

### A. Record — Speaking Practice

- Categorised interview question bank:
  - Introduction
  - Technical
  - Behavioural
  - HR
- Browser-based audio recording using the MediaRecorder API.
- Recording duration timer.
- Pause and resume support where available.
- Inline audio playback.
- Discard and re-record functionality.
- Microphone permission and browser compatibility handling.
- Empty-recording and recording-error handling.
- Live audio submission to `POST /api/audio/transcribe` with loading state, duplicate-submission prevention, readable error banner, and retry support.

### B. Report — Speaking Feedback

Each submitted recording displays the **live verbatim transcript** returned by **Sarvam Saaras v4** (along with detected `languageCode` when provided), while the remaining analysis sections continue to use placeholder mock data until the next AI phase:

- Live verbatim transcript from Sarvam Saaras v4 *(live)*, or mock highlighted transcript for sample/historical reports.
- Session audio playback when available *(live)*.
- Overall indicative feedback score *(simulated)*.
- Highlights-only viewing option *(for sample/historical reports)*.
- Grammar issue comparison cards *(simulated)*.
- Vocabulary improvement suggestions *(simulated)*.
- Filler-word frequency analysis *(simulated)*.
- Actionable suggestions for the next attempt *(simulated)*.

### C. Progress — Improvement Tracking

- Speaking practice overview metrics.
- Observed trend visualisations.
- Estimated scores displayed separately from observed trends.
- Recurring mistake tracking with status indicators (`Appears resolved`, `Needs practice`).
- Clickable improvement history and historical report navigation.
- Empty-state handling.

The current progress screen uses a predefined mock history. Dynamic mistake detection across real recordings is planned for the database and analysis phase.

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

| Sarvam Product | Purpose | Status |
|---|---|---|
| **Saaras v4 (`verbatim` mode)** | Live speech-to-text transcription | **Completed** |
| Sarvam 105B | Speaking analysis and feedback | Planned |
| Mayura | Multilingual explanations and corrections | Planned |
| Bulbul v4 | Text-to-speech for corrected sentences | Planned |
| Voice Agents | Interactive mock interview practice | Planned |
| Dictate | Comparison of raw and polished speech | Planned |
| Vision / Document AI | Extracting interview material from documents | Planned |
| Prism | Additional evaluation capabilities, subject to documented functionality | Planned |

## 5. Backend API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Service health check (`{ "status": "UP", "application": "ConvoLift" }`) |
| `POST` | `/api/audio/upload` | Validates and receives multipart audio (`audio` field, ≤ 4 MB, memory storage) |
| `POST` | `/api/audio/transcribe` | Sends audio to **Sarvam Saaras v4** (`verbatim`) and returns the transcript |
| `POST` | `/api/sessions` | Creates a new practice session (`question`, `category`) — in-memory |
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
│   │   ├── config/
│   │   │   └── env.js
│   │   ├── controllers/
│   │   │   ├── audio.controller.js
│   │   │   ├── health.controller.js
│   │   │   ├── report.controller.js
│   │   │   └── session.controller.js
│   │   ├── middleware/
│   │   │   ├── error.middleware.js
│   │   │   └── upload.middleware.js
│   │   ├── routes/
│   │   │   ├── audio.routes.js
│   │   │   ├── health.routes.js
│   │   │   ├── report.routes.js
│   │   │   └── session.routes.js
│   │   ├── services/
│   │   │   ├── sarvam.service.js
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
    │   │   └── progress/
    │   ├── context/
    │   │   └── SessionContext.jsx
    │   ├── data/
    │   │   └── mockData.js
    │   ├── hooks/
    │   │   └── useAudioRecorder.js
    │   ├── pages/
    │   │   ├── RecordPage.jsx
    │   │   ├── ReportPage.jsx
    │   │   └── ProgressPage.jsx
    │   ├── utils/
    │   │   └── audioApi.js
    │   ├── App.jsx
    │   ├── main.jsx
    │   └── index.css
    ├── package.json
    └── vite.config.js
```

## 7. Day 2 Progress Report

### Completed

- [x] Rebuilt the backend from scratch using **Node.js + Express (ES Modules)**.
- [x] Implemented `GET /api/health` with centralized error handling, restricted CORS (`maxAge: 3600`), and graceful shutdown (`SIGINT`/`SIGTERM`).
- [x] Implemented secure `POST /api/audio/upload` with Multer (`memoryStorage`), 4 MB cap, MIME validation, filename sanitization, and zero disk persistence.
- [x] Implemented session and report API scaffolding (`POST/GET /api/sessions`, `GET /api/sessions/:sessionId`, `GET /api/reports/:sessionId`) using temporary in-memory storage.
- [x] Completed backend technical audit (fixed malformed JSON error handling, added CORS preflight `maxAge`, verified 0 secrets exposed and 0 `npm audit` vulnerabilities).
- [x] Implemented live **Sarvam Saaras v4** (`verbatim` mode) integration via `POST /api/audio/transcribe` in `backend/src/services/sarvam.service.js`.
- [x] Connected the React `RecordPage` → `ReportPage` workflow to display live verbatim transcripts with loading, error, and retry handling.
- [x] Kept `SARVAM_API_KEY` strictly server-side (`.env` gitignored).

### Pending

- [ ] Verify end-to-end live transcription with a valid `SARVAM_API_KEY` in `backend/.env` and browser recording test.
- [ ] PostgreSQL integration for persistent sessions and reports.
- [ ] Sarvam 105B speaking analysis (grammar, vocabulary, fillers, scores).
- [ ] Mayura multilingual explanations (Telugu/Hindi).
- [ ] Bulbul v4 corrected-sentence audio generation.
- [ ] Dynamic recurring mistake detection across real attempts.
- [ ] Deployment (Vercel frontend & backend).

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
npm run dev
```

Frontend runs at `http://localhost:5173`.

## 9. Verification Results

| Component | Check | Result |
|---|---|---|
| Backend audit suite | 22 endpoint & edge-case checks (health, CORS, 404, upload validation, sessions, reports) | **22 / 22 passed** |
| Sarvam endpoint checks | Missing/invalid audio, missing API key (`500`), live invalid key (`401`), network failure (`503`) | **8 / 8 passed** |
| Frontend (`frontend/`) | `npm run build` | **Passed** (`2.62s`, 0 errors) |
| Dependencies (`backend/`) | `npm audit` | **0 vulnerabilities** |

## 10. Current Limitations

1. **In-memory session storage:** Sessions and reports reset on every server restart until PostgreSQL is integrated.
2. **Placeholder analysis sections:** Grammar issues, vocabulary suggestions, filler counts, scores, and tips on `/report` still use mock data while transcripts are powered by Sarvam Saaras v4.
3. **Upload & duration limits:** Multer enforces a **4 MB** cap (aligned with Vercel's 4.5 MB body limit), and Sarvam REST STT supports recordings up to **30 seconds**.
4. **Live valid-key check pending:** A real `SARVAM_API_KEY` must be placed in `backend/.env` locally to test valid audio transcription.

## 11. Development Roadmap

**Phase 1 — Frontend Foundation** *(Completed)*  
Application layout, recording interface, report interface, and progress dashboard.

**Phase 2 — Backend Foundation & Saaras v4** *(Completed)*  
Node.js + Express REST APIs, secure audio uploads, session/report scaffolding, and live Sarvam Saaras v4 integration.

**Phase 3 — Database & Core AI Analysis** *(Next)*  
PostgreSQL persistence and Sarvam 105B speaking analysis.

**Phase 4 — Enhanced AI Feedback**  
Mayura multilingual explanations (Telugu/Hindi) and Bulbul v4 speech generation.

**Phase 5 — Deployment & Finalisation**  
Vercel deployment, end-to-end verification, documentation, and hackathon submission.

---

**ConvoLift — Learn from Every Answer. Improve with Every Attempt.**
