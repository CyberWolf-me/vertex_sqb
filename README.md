# Excel to PDF Report Builder

Web app that transforms uploaded Excel data into an AI-generated summary and downloadable PDF report.

## Features

- Upload `.xlsx` or `.xls` and validate file structure.
- Detect semantic data types (date, currency, percentage, numeric, text).
- Automatically run AI summarization immediately after upload.
- Let users choose summary style (Balanced, Executive Brief, Technical Deep-Dive, Action Plan).
- Export professional PDF report with narrative summary and chart analysis.

## Run Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Vertex AI (Required)

The app generates narrative insights using Gemini on Vertex through the Google Gen AI SDK (`@google/genai`).

1. Create `.env.local` from `.env.example`.
2. Put your service account JSON in a local file (for example `D:\sqbbb\gcp-service-account.json`).
3. Set:
   - `GOOGLE_CLOUD_PROJECT`
   - `GOOGLE_CLOUD_LOCATION`
   - `VERTEX_MODEL`
   - `GOOGLE_APPLICATION_CREDENTIALS` (absolute path to JSON key)

Security note: never commit service account JSON or paste secrets into source files.

## Health Endpoint

- `GET /api/vertex-health` (checks Vertex connectivity and returns a sample insight)

## Architecture

- Frontend + API: Next.js
- Excel parsing: `xlsx`
- PDF rendering: `pdfkit`
- Chart rendering: `chartjs-node-canvas`

## Notes

- Handles missing values by normalizing empty cells to `null`.
- Returns an error if Vertex AI is unavailable during report generation.
