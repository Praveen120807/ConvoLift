# ConvoLift
### Learn from Every Answer. Improve with Every Attempt.

ConvoLift is an AI-powered English speaking improvement platform designed to help students, job seekers, and interview candidates improve their communication skills through practical speaking exercises and structured feedback.

Instead of simply teaching vocabulary or grammar, ConvoLift focuses on how users actually communicate. Users record their answers to interview-style questions, review their speaking reports, translate explanations into their preferred language, listen to improved sentences, and track their improvement over time.

**Project Track:** Learn a New Skill  
**Hackathon:** Sarvam AI Year-End Hackathon 2026  
**Live Frontend:** [https://convo-lift.vercel.app](https://convo-lift.vercel.app)  
**Live Backend:** [https://convolift-backend.vercel.app](https://convolift-backend.vercel.app)  
**Current Status:** Day 4 — Deployed on Vercel with **Context-Aware Interview Intelligence**, **Upstash Redis rate limiting**, **batched Mayura translation**, and **progressive report loading**.

---

## 1. The Problem

Many students and job seekers understand English but struggle to communicate effectively during interviews and professional conversations.

Common difficulties include:

- Grammar and sentence construction mistakes.
- Repeated use of filler words.
- Limited vocabulary and repetitive expressions.
- Difficulty structuring answers.
- Giving off-topic or incomplete responses during interviews.
- Lack of awareness about recurring communication mistakes.

Traditional language-learning applications often focus on lessons and vocabulary rather than analysing how users communicate in realistic situations.

## 2. Our Solution

ConvoLift provides a progressive, end-to-end speaking-practice workflow:

```text
Record Answer → Saaras v4 (STT) → Immediate Transcript on /report
                                → Sarvam 105B (Two-Stage Context-Aware Evaluation)
                                → Mayura v1 (Batched EN / TE / HI Translation)
                                → Bulbul v4 Flash (On-Demand WAV Speech Playback)
```

**Core idea:**

> One recording identifies a mistake. Multiple recordings reveal a pattern.

## 3. Key Features

### A. Record — Speaking Practice

- Categorised interview question bank (`Introduction`, `Technical`, `Behavioural`, `HR`).
- Browser-based audio recording via MediaRecorder API with timer, pause/resume, playback, discard, and re-record.
- Navigates to `/report` **immediately** after Saaras v4 completes (~`3.5s`) so users see their live verbatim transcript while Sarvam 105B runs asynchronously.
- Independent failure recovery: if Saaras fails, audio is preserved with retry; if Sarvam 105B fails, the live transcript is preserved with an in-place **Retry Analysis** button.

### B. Report — Context-Aware Speaking Feedback

- **Live verbatim transcript** from **Sarvam Saaras v4** with detected `languageCode`.
- **Two-stage context-aware evaluation** from **Sarvam 105B**:
  - Classifies answers as `RELEVANT`, `PARTIALLY_RELEVANT`, `IRRELEVANT`, or `INSUFFICIENT_INFORMATION`.
  - Uses category-specific rubrics for `Introduction`, `Technical`, `Behavioural`, and `HR`.
  - Hard backend guardrail strips hallucinated scores/corrections for `IRRELEVANT` and `INSUFFICIENT_INFORMATION` responses.
  - Displays overall score, 6 category scores (`grammar`, `vocabulary`, `clarity`, `relevance`, `structure`, `completeness`), strengths, grammar corrections, vocabulary suggestions, professionally improved answer, and 3 actionable recommendations for scorable responses.
- **Batched feedback translation** via **Sarvam Mayura v1** (`English`, `Telugu`, `Hindi`) — packs explanations into 1–2 API calls (≤ 950 chars/chunk) with in-memory caching to avoid duplicate calls and `429` errors.
- **On-demand speech playback** via **Sarvam Bulbul v4 Flash** (**Listen / Pause** buttons on the improved answer, grammar corrections, and non-scorable guidance messages).

### C. Progress — Session Tracking

- Tracks real attempts recorded in the current browser session (starts empty — zero mock data).
- Displays observed grammar/vocabulary issue counts, score trends, and clickable attempt history.

### D. Credit Protection & Security

- **Upstash Redis rate limiting** (`@upstash/redis` + `@upstash/ratelimit`) on all 4 Sarvam endpoints:
  - Per-IP per-minute: `5 req / 1 m` (sliding window)
  - Per-IP per-day: `30 req / 1 d` (fixed window)
  - Global per-day: `100 req / 1 d` (shared across all users/instances)
- Per-minute check runs first; per-IP daily and global daily checks run in parallel via `Promise.all`.
- Production fails closed with `HTTP 503` if Redis is unavailable; health and non-AI routes remain unaffected.
- `SARVAM_API_KEY` and Upstash Redis credentials live strictly in server-side environment variables.

## 4. Technology Stack

| Layer | Technology | Status |
|---|---|---|
| Frontend | React 19, Vite, Tailwind CSS 4, React Router, Lucide React | Deployed (Vercel) |
| Backend | Node.js (ES Modules), Express 5, Multer (`memoryStorage`), Native Fetch | Deployed (Vercel) |
| Rate Limiting | Upstash Redis (`@upstash/redis`, `@upstash/ratelimit`) | Deployed & Verified |
| Speech-to-Text | Sarvam **Saaras v4** (`saaras:v4`, `verbatim`) | Live in Production |
| Evaluation | Sarvam **105B** (`sarvam-105b`, two-stage context-aware) | Live in Production |
| Translation | Sarvam **Mayura v1** (`mayura:v1`, `modern-colloquial`, batched) | Live in Production |
| Text-to-Speech | Sarvam **Bulbul v4 Flash** (`bulbul:v4-flash`, binary WAV) | Live in Production |
| Database | PostgreSQL | Planned |

## 5. Backend API Endpoints

| Method | Endpoint | Rate Limited | Description |
|---|---|---|---|
| `GET` | `/api/health` | No | Health check (`{ "status": "UP", "application": "ConvoLift" }`) |
| `POST` | `/api/audio/upload` | No | Validates multipart audio (`audio` field, ≤ 4 MB, memory storage) |
| `POST` | `/api/audio/transcribe` | Yes | Transcribes audio via **Sarvam Saaras v4** (`verbatim`) |
| `POST` | `/api/audio/speak` | Yes | Synthesizes speech via **Sarvam Bulbul v4 Flash** (binary `audio/wav`) |
| `POST` | `/api/analysis/analyze` | Yes | Two-stage context-aware evaluation via **Sarvam 105B** |
| `POST` | `/api/translation/translate-feedback` | Yes | Translates feedback via **Sarvam Mayura v1** |
| `POST` | `/api/sessions` | No | Creates a practice session (`question`, `category`) — in-memory |
| `GET` | `/api/sessions` | No | Lists available sessions — in-memory |
| `GET` | `/api/sessions/:sessionId` | No | Retrieves a session by UUID — in-memory |
| `GET` | `/api/reports/:sessionId` | No | Retrieves the report for a session (`404` until generated) |

## 6. Day 4 Progress Report

### Completed

- [x] Implemented **Context-Aware Interview Intelligence** (two-stage evaluation, 4 categories, 4 relevance statuses, and non-scorable answer guardrails stripping hallucinated scores).
- [x] Implemented **Upstash Redis API rate limiting** (`5/min`, `30/day` per IP, `100/day` global) with fail-closed `503` protection in production and live `PING → PONG` verification.
- [x] Parallelized per-IP daily and global daily Redis checks via `Promise.all`.
- [x] Compacted the Sarvam 105B system prompt, reducing local analysis latency from `22,724 ms` → **`10,988 ms`** (**`51.6%` faster**; `6,594 ms` in production).
- [x] Added Vercel serverless deployment configs (`backend/api/index.js`, `backend/vercel.json` with `maxDuration: 60`, and `frontend/vercel.json` SPA fallback rewrite).
- [x] Deployed both frontend (`https://convo-lift.vercel.app`) and backend (`https://convolift-backend.vercel.app`) to Vercel.
- [x] Benchmarked all live production endpoints and implemented **batched Mayura v1 translation** (reducing 3 items from `~5,085 ms` / 3 calls → **`2,591 ms`** / 1 call, preventing self-triggered `429`s).
- [x] Implemented **progressive report loading** (users see live transcripts in **`3,486 ms`** instead of waiting **`10,080 ms`** — **`65.4%` faster** time-to-first-useful-content).

### Pending

- [ ] PostgreSQL integration for persistent sessions, reports, and cross-session recurring mistakes.
- [ ] Structured filler-word counting from live transcripts.

## 7. Production Benchmarks (`https://convolift-backend.vercel.app`)

| Endpoint / Flow | Latency | Result |
|---|---|---|
| `GET /api/health` | `774 ms` | `HTTP 200` (`UP`) |
| `POST /api/audio/transcribe` (Saaras v4) | `3,486 ms` | `HTTP 200` (exact verbatim transcript) |
| `POST /api/analysis/analyze` (Sarvam 105B) | `6,594 ms` | `HTTP 200` (validated JSON) |
| `POST /api/translation/translate-feedback` (Mayura, 1 item) | `1,695 ms` | `HTTP 200` |
| `POST /api/translation/translate-feedback` (Mayura, 3-item batch) | `2,591 ms` | `HTTP 200` (`splitCount=3/3`, **`49%` faster**) |
| `POST /api/audio/speak` (Bulbul v4 Flash, binary WAV) | `4,209 ms` | `HTTP 200` (`292,868` bytes) |
| **Time to first useful content** (progressive `/report`) | **`3,486 ms`** (down from `10,080 ms`) | **`65.4%` faster perceived load** |
| **Frontend build (`npm run build`)** | **`1.67s`** | **`0` errors** (`339.92 kB` JS bundle) |

## 8. Running Locally

### Backend
```bash
cd backend
npm install
cp .env.example .env
# Add SARVAM_API_KEY, UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN
npm run dev
```

### Frontend
```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

## 9. Current Limitations

1. **In-memory session storage:** `/api/sessions` and `/api/reports` reset on serverless cold starts until PostgreSQL is integrated.
2. **Filler words:** Not yet extracted as structured counts from live Sarvam 105B output.
3. **Upload & duration limits:** Multer enforces a **4 MB** upload cap (aligned with Vercel's 4.5 MB body limit), and Sarvam REST STT supports recordings up to **30 seconds**.
4. **Upstream inference time:** Sarvam 105B (~`6.6s`) and Bulbul v4 Flash (~`4.2s`) latency are dominated by Sarvam's server-side inference.

---

**ConvoLift — Learn from Every Answer. Improve with Every Attempt.**
