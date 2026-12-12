# Tania

Sovereign Macedonian AI Business Workspace built for **AJ HACK · VEZILKA Hackathon 2026** (`team72` · ДИГИТАЛЦИ).

## Features
- **Dashboard (`Company Overview`):** Live Q4 financial & reconciliation KPIs synced directly from SQLite (`./.stack-data/tania.db`).
- **Audit (`Business Table` + OCR + PII Shield + Cited Q&A):** Upload Macedonian Cyrillic scans, PDFs, or CSVs (`paddleocr-v8` / `dots.mocr`), redact personal data via `gliner-ner` + Macedonian regex patterns, run cited RAG Q&A (`qwen3-embedding-0.6b` + `qwen4-13`), and execute safe read-only `SELECT` SQL queries.
- **Transcribe (Optional Addon):** Live VEZILKA `whisper` transcription, `gliner-ner` PII Shield, LLM-assisted role attribution, and persistent `.txt` saving under `./.stack-data/transcripts/`.

## Local Development
```bash
cp .env.example .env   # fill in LITELLM_API_KEY and QWEN_MODEL
npm install && npm run build
python3 -m venv .venv && .venv/bin/pip install -r backend/requirements.txt
.venv/bin/uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

## RepoRun Deployment
Configured with `Dockerfile`, `docker-compose.yml` (`1.5 CPU`, `1536m RAM`, `./.stack-data` persistence), and `stack.yml` (`access: team`).
