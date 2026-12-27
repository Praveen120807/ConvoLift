# ConvoLift Backend

Modular **Node.js + Express (ES Modules)** REST API backend for **ConvoLift**.

## Project Structure

```text
backend/
├── src/
│   ├── config/
│   │   └── env.js
│   ├── controllers/
│   │   └── health.controller.js
│   ├── routes/
│   │   └── health.routes.js
│   ├── middleware/
│   │   └── error.middleware.js
│   ├── services/
│   ├── utils/
│   └── app.js
├── server.js
├── .env
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

## Installation

```bash
cd backend
npm install
```

## Environment Configuration

Copy `.env.example` to `.env` if needed (never commit `.env` or real secrets):

| Variable | Default | Description |
|---|---|---|
| `PORT` | `5000` | Port the HTTP server listens on |
| `NODE_ENV` | `development` | Runtime environment |
| `APP_NAME` | `ConvoLift` | Application name returned by `/api/health` |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:5173` | Comma-separated allowed CORS origins |
| `SARVAM_API_KEY` | *(empty)* | Reserved for upcoming Sarvam AI integrations |

## Running the Server

Development (auto-reload with Node's `--watch`):

```bash
npm run dev
```

Production:

```bash
npm start
```

## Available Endpoints

### `GET /api/health`

Response (`200 OK`):

```json
{
  "status": "UP",
  "application": "ConvoLift"
}
```
