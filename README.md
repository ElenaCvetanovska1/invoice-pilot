# InvoicePilot

AI-powered invoice processing application for Macedonian accountants. UI in Macedonian Cyrillic, code in English.

## Stack

**Backend:** ASP.NET Core 10 Web API (C#) with in-memory storage, Swagger, CORS.
**Frontend:** React 19 + Vite 6 + TypeScript, Tailwind CSS v4, TanStack Query v5, Zustand, React Hook Form + Zod, react-dropzone, Sonner, Lucide.

## Setup

### Backend

```bash
cd InvoicePilot.Api
dotnet run
```

API runs at `http://localhost:5001`. Swagger UI available at `http://localhost:5001/swagger`.

### Frontend

```bash
cd invoice-pilot-ui
npm install
npm run dev
```

App runs at `http://localhost:5173`.

## Features

- Контролна табла (Dashboard) with KPI cards and recent invoices
- Фирми (Companies) — CRUD management with business types
- Фактури (Invoices) — incoming/outgoing tabs, filters, details with journal entries
- Upload fajls (PDF/JPG/PNG/WEBP) with dropzone and preview
- Claude AI integration placeholder for invoice OCR + automatic accounting entries

## Seed Data

On startup the API seeds 3 companies and 5 invoices so the UI is not empty.

## Project Structure

```
InvoicePilot/
├── InvoicePilot.Api/       ASP.NET Core 10 Web API
└── invoice-pilot-ui/       React + Vite frontend
```

## Notes

- All UI strings are in Macedonian Cyrillic.
- All code identifiers are in English.
- No database — data resets on API restart.
- Claude integration is a TODO placeholder in `Services/ClaudeService.cs`.
