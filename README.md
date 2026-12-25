# ConvoLift
### Learn from Every Answer. Improve with Every Attempt.

ConvoLift is an AI-powered English speaking improvement platform designed to help students, job seekers, and interview candidates improve their communication skills through practical speaking exercises and structured feedback.

Instead of simply teaching vocabulary or grammar, ConvoLift focuses on how users actually communicate. Users record their answers to interview-style questions, review their speaking reports, identify recurring mistakes, and track their improvement over time.

**Project Track:** Learn a New Skill  
**Hackathon:** Sarvam AI Year-End Hackathon 2026  
**Current Status:** Frontend completed; backend and live AI integration pending.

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

### B. Report — Speaking Feedback

Each submitted recording currently generates a simulated report containing:

- Overall indicative feedback score.
- Session audio playback when available.
- Transcript with highlighted sections.
- Highlights-only viewing option.
- Grammar issue comparison cards.
- Vocabulary improvement suggestions.
- Filler-word frequency analysis.
- Three actionable suggestions for the next attempt.

The report interface is prepared for future integration with real speech transcription and AI-generated feedback.

### C. Progress — Improvement Tracking

- Speaking practice overview metrics.
- Observed trend visualisations.
- Estimated scores displayed separately from observed trends.
- Recurring mistake tracking.
- Mistake status indicators:
  - Appears resolved
  - Needs practice
- Clickable improvement history.
- Historical report navigation.
- Empty-state handling.

The current progress screen uses a predefined mock history. Dynamic mistake detection across real recordings is planned for the backend integration phase.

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

### Planned Backend

| Technology | Purpose |
|---|---|
| Java | Backend development |
| Spring Boot | REST API development |
| Spring RestClient | Sarvam API communication |
| PostgreSQL | Persistent application storage |

### Planned AI Integration

The following Sarvam AI capabilities are being evaluated for meaningful integration:

| Sarvam Product | Planned Purpose |
|---|---|
| Saaras | Speech-to-text transcription |
| Sarvam 105B | Speaking analysis and feedback |
| Mayura | Multilingual explanations and corrections |
| Bulbul | Text-to-speech for corrected sentences |
| Voice Agents | Interactive mock interview practice |
| Dictate | Comparison of raw and polished speech |
| Vision / Document AI | Extracting interview material from documents |
| Prism | Additional evaluation capabilities, subject to documented functionality |

These are planned integrations, not completed features.

## 5. Application Structure

The current frontend follows a component-based architecture.

```text
ConvoLift/
│
├── README.md
├── .gitignore
│
└── frontend/
    ├── public/
    ├── src/
    │   ├── components/
    │   │   ├── report/
    │   │   └── progress/
    │   │
    │   ├── context/
    │   │   └── SessionContext.jsx
    │   │
    │   ├── hooks/
    │   │   └── useAudioRecorder.js
    │   │
    │   ├── pages/
    │   │   ├── RecordPage.jsx
    │   │   ├── ReportPage.jsx
    │   │   └── ProgressPage.jsx
    │   │
    │   ├── App.jsx
    │   ├── main.jsx
    │   └── index.css
    │
    ├── package.json
    └── vite.config.js
```

*Note: This is a simplified representation of the current frontend structure.*

## 6. Current Implementation Status

### Completed

- [x] React + Vite project setup.
- [x] Responsive application layout.
- [x] Desktop sidebar navigation.
- [x] Mobile navigation.
- [x] Record screen.
- [x] Categorised question bank.
- [x] Browser audio recording.
- [x] Pause and resume functionality.
- [x] Audio playback and re-recording.
- [x] Report screen and feedback components.
- [x] Grammar and vocabulary feedback UI.
- [x] Filler-word analysis UI.
- [x] Progress dashboard.
- [x] Improvement history interface.
- [x] Recurring mistake interface.
- [x] Frontend production build verification.

### Pending

- [ ] Spring Boot backend setup.
- [ ] PostgreSQL integration.
- [ ] Persistent recording and session storage.
- [ ] Saaras speech-to-text integration.
- [ ] Sarvam 105B speaking analysis.
- [ ] Mayura multilingual explanations.
- [ ] Bulbul corrected-sentence audio.
- [ ] Dynamic recurring mistake detection.
- [ ] Additional Sarvam product integrations.
- [ ] Frontend-backend integration.
- [ ] Application deployment.

## 7. Current Limitations

The current implementation is a frontend prototype with simulated analysis.

1. **Temporary session storage:** Recordings and submitted sessions are stored in React state. Refreshing the application resets the session data.
2. **Simulated feedback:** Transcripts, grammar issues, vocabulary suggestions, filler counts, and scores currently use mock data.
3. **Static recurring mistakes:** The recurring mistake list is based on predefined sample data rather than dynamically analysing new recordings.
4. **No backend:** Spring Boot APIs and PostgreSQL storage have not yet been implemented.
5. **No live Sarvam integration:** Sarvam AI services are not currently connected to the application.

## 8. Running the Project Locally

### Prerequisites

- Node.js
- npm

### Installation

Clone the repository:

```bash
git clone https://github.com/Praveen120807/ConvoLift.git
```

Navigate to the frontend:

```bash
cd ConvoLift/frontend
```

Install dependencies:

```bash
npm install
```

### Start Development Server

```bash
npm run dev
```

### Production Build

```bash
npm run build
```

### Preview Production Build

```bash
npm run preview
```

## 9. Build Verification

The frontend production build was successfully verified.

| Metric | Result |
|---|---|
| Build status | Passed |
| Build time | 1.94 seconds |
| Errors | 0 |
| Warnings | 0 |
| CSS bundle | 31.25 kB |
| JavaScript bundle | 329.53 kB |

Build command:

```bash
npm run build
```

## 10. Development Roadmap

Our development will proceed in the following stages:

**Phase 1 — Frontend Foundation**  
Completed. Application layout, recording interface, report interface, and progress dashboard.

**Phase 2 — Backend Foundation**  
Spring Boot setup, REST APIs, PostgreSQL integration, and persistent session management.

**Phase 3 — Core Sarvam Integration**  
Saaras transcription and Sarvam 105B speaking analysis.

**Phase 4 — Enhanced AI Feedback**  
Mayura explanations and Bulbul speech generation.

**Phase 5 — Advanced Integrations**  
Voice Agents, Dictate, Vision, and Prism, where their capabilities provide meaningful value.

**Phase 6 — Deployment and Finalisation**  
Frontend and backend deployment, end-to-end testing, documentation, and hackathon submission.

---

## 11. Project Vision

ConvoLift aims to help people become better communicators through consistent practice, actionable feedback, and measurable improvement.

The goal is not simply to tell users whether their English is correct.

It is to help them understand **how they communicate, what they repeatedly struggle with, and how they can improve with every attempt.**

**ConvoLift — Learn from Every Answer. Improve with Every Attempt.**
