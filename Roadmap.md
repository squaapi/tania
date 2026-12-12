# Roadmap — Tania (Macedonian AI Business Workspace)

> **Brand Name:** **Tania** (Team `team72` · ДИГИТАЛЦИ)
> **Design System:** [DESIGN.md](file:///Users/serdarcvetkov/asana/DESIGN.md) (Swiss typography + liquid glass)
> **Event:** AJ HACK · VEZILKA Hackathon 2026 (12–13 Dec 2026, FINKI, Skopje)
> **Hard Deadlines:**
> - **Hackathon MVP Submission (Discord):** Sat 12 Dec 2026, **22:00**
> - **Finalists Announced (Discord):** Sat 12 Dec 2026, **24:00**
> - **Finale Presentation (Discord & Jury):** Sun 13 Dec 2026, **15:00**

---

## 1. Product Vision & Strategic Positioning

### Core Concept
A **Slack-style collaborative AI workspace for Macedonian businesses and public institutions**—pairing ChatGPT-level ease of use with Claude Code–style modular adaptability, backed by **VEZILKA’s local models, automated PII protection, and verified citations**.

- **Inside the Organization Workspace:** Teams create an organization, add members, upload internal/scanned documents, spreadsheets, and invoices, and enable modular **Extensions** that render live interactive panels (dashboards, redacted documents, cited answers) alongside chat.
- **Outside on the Company’s Website:** A **Website Chat Extension** generates a **1-line `<script>` embed** so any business or institution can place a source-cited, PII-shielded Macedonian assistant onto its existing website—powered by the knowledge base the team already manages inside the workspace.
- **Addon UX Model:** All available extensions appear in the workspace directory. Extensions not yet activated display a clean **“Not added to your workspace yet”** state (and for Website Chat, **“Not connected to your site yet”**) with one-click setup/activation.

### Demand & Theme Alignment (from VEZILKA EOI Slide & Hackathon Brief)
- **Demand evidence (Jun–Nov 2026, 69 organisations / 74 submissions / 35 concrete needs):**
  - Segments: **24 public institutions**, **18 SMEs**, **9 start-ups**; **31** specifically request solution development.
  - Top solution types covered by our architecture: **Prediction, forecasting, monitoring (11)**, **Process automation & AI agents (10)**, **Chatbots & assistants (8)**, **Documents: OCR, extraction, anonymisation (8)**, **RAG search & Q&A (7)**, **Speech (6)**, **Macedonian language tools (5)**.
  - Recurring non-negotiables: **Macedonian language, local hosting, personal-data protection**.
- **Hackathon Themes Addressed:**
  - **Theme 9 (Primary):** *AI Agents & Automation for SMEs* — task-completing workflows rather than a generic chatbot.
  - **Theme 3:** *Digitization & Understanding of Documents and Archives* — OCR → structured data → RAG.
  - **Theme 4:** *AI for Public Administration & Citizen Services* — source-cited institution/website assistant and text-to-SQL analytics.
  - **Theme 11 (Core Bonus Layer):** *Trustworthy & Responsible AI* — automatic `gliner-ner` PII masking, citation verification, human-in-the-loop review, and audit trails.
  - **Theme 2 (Stretch / Phase 2):** *Macedonian Language & Speech* — `whisper` dictation and Macedonian correction.

---

## 2. Technical Architecture & VEZILKA Constraints

### VEZILKA LiteLLM Endpoints (`https://litellm.vezilka.ai/v1`)
| Role | Model | Implementation Rules |
|---|---|---|
| Chat, RAG, SQL/Dashboard Spec | `qwen4-13` *(team72 assigned instance)* | `358,400`-token window; reasoning consumes output tokens → set **`max_tokens >= 32768`**; summarize/compact history at **50% context**. |
| OCR (Primary) | `paddleocr-v8` (`POST /v1/ocr`) | Macedonian Cyrillic OCR; send inline base64 `image_url` (`type: "image_url"`). |
| OCR (Complex Layout Fallback) | `dots.mocr` (`POST /v1/chat/completions`) | Vision-language fallback for tables, stamps, or mixed layouts. |
| PII Detection / NER | `gliner-ner` (`POST /v1/chat/completions`) | Detects personal/organisation/location entities before LLM calls. |
| Embeddings | `qwen3-embedding-0.6b` (`POST /v1/embeddings`) | 512-dim vectors for workspace RAG. |
| Speech-to-Text *(P1 Stretch)* | `whisper` (`POST /v1/audio/transcriptions`) | Macedonian fine-tuned ASR (`moonshine-base`/`tiny` optional). |
| Excluded from MVP Critical Path | `omnivoice`, `h3-video`, `yue2`, `qwen-image` | `[TBD]` status or high latency (~50s for images); revisit post-hackathon. |

### Mandatory Reliability Rules
1. **Per-Model Request Queue:** LiteLLM allows **1 concurrent request per model** across shared endpoints. The backend must enforce an async `Semaphore(1)` / FIFO queue per model name with exponential backoff on transient errors.
2. **RepoRun Quotas (`https://reporun.finki.net.mk`, workspace `ajhak`):**
   - Total stack cap: **2 CPUs, 2 GB RAM, 4 GB disk**.
   - Target stack: **FastAPI + SQLite (`./.stack-data/app.db`) + in-process NumPy cosine search** + lightweight React/Vite SPA (target `< 512 MB` RAM).
   - Required root files: `docker-compose.yml` (with `cpus`, `mem_limit`, no `ports:`, no `env_file:`, no `restart:`, no labels) and `stack.yml` (`access: team` on every ingress endpoint).
   - Secrets (`LITELLM_BASE_URL`, `LITELLM_API_KEY`, `QWEN_MODEL`) stored only in RepoRun Environment UI / git-ignored `.env`.
3. **`access: team` Demo Strategy:** Because RepoRun blocks unauthenticated external requests, the stack includes a built-in `/demo-site` sandbox page embedding `<script src="/widget.js">` alongside `/workspace` so the entire site-embed flow runs live inside one signed-in teammate browser session.

---

## 3. Core Platform Modules (Always-On Layer)

1. **Slack-Style Organization & Member Switcher (Lightweight MVP)**
   - Create / switch Organization (`Org`), add / switch active team member (stored in SQLite for fast MVP attribution without email/OAuth overhead).
   - Shared workspace threads, shared uploaded documents/tables, and per-member action attribution in the audit log.
2. **Trust & Privacy Shield (Always On)**
   - **PII Scrubbing:** Runs `gliner-ner` + Macedonian regex patterns (emails, phones, tax/ID numbers) before text goes to `qwen4-N`. Displays a live badge (*"N entities masked"*) with inspectable entity diff and strict/standard mode toggle.
   - **Verified Citations:** Grounded replies attach clickable source document/chunk badges.
   - **Audit & Transparency Drawer:** Records user, timestamp, extension invoked, masked entity counts, executed read-only SQL, and cited sources.
3. **Extension Directory (Addon Store UX)**
   - Lists all workspace extensions (both MVP active/toggleable modules and Phase 2 upcoming modules).
   - Uninstalled modules show a clear **"Not added to your workspace yet"** (or **"Not connected to your site yet"**) empty state with a 1-click **Add Extension** action.

---

## 4. Part 1 — Hackathon MVP Roadmap (Sat 12 Dec, 13:30 → 22:00)

### Priority Scope (Locked for Tonight — 22:00 Submission)

- **P0 Core MVP — Dashboard + Audit (Live VEZILKA Pipeline):**
  - **Audit:** Upload Macedonian Cyrillic scans/PDFs/CSVs → `paddleocr-v8` (`dots.mocr` fallback) → `gliner-ner` PII Shield (with 1-click anonymised export) → `qwen3-embedding-0.6b` RAG + `qwen4-13` extraction/cited Q&A + read-only `SELECT` SQL guard → SQLite ledger (`./.stack-data/tania.db`). All DDV/VAT flags are presented as **AI review flags** (for verification by a licensed accountant, not legal/tax advice).
  - **Dashboard:** Live executive Company Overview reading directly from the same SQLite ledger (KPIs, trajectory, category spend, business unit table, and Tax & Audit Snapshot update automatically on every OCR upload or approval).
- **P1 Optional Addon — Transcribe (Whisper + Role Attribution + File Saving):**
  - Available as an installable addon in the sidebar: upload audio → `whisper` transcription → `gliner-ner` PII masking → `qwen4-13` LLM-assisted speaker role attribution & action items → persistent file saving under `./.stack-data/transcripts/` + `.txt` export + `Send to Audit`.
- **Phase 2 Roadmap Addon — Customer Care + 1-Line Website Chat:**
  - Shown in the Extension Directory as an upcoming addon; scheduled for post-hackathon VEZILKA follow-on.

---

### Time-Boxed Execution Schedule (Today, 12 Dec)

| Time | Milestone | Deliverable |
|---|---|---|
| **13:30 – 14:30** | **1. Design Handoff & Repo Setup** | Receive `DESIGN.md`; obtain Discord team keys (`LITELLM_API_KEY`, `QWEN_MODEL`, `REPORUN_TOKEN`); connect RepoRun deploy key and verify `test-access`; scaffold FastAPI + React/Vite + `docker-compose.yml` + `stack.yml`. |
| **14:30 – 15:45** | **2. Core Backbone & Trust Shield** | Per-model FIFO queue (`Semaphore(1)`) + retry wrapper; SQLite schema (`orgs`, `members`, `extensions`, `documents`, `chunks`, `invoices`, `audit_logs`) in `./.stack-data/`; `gliner-ner` PII scrubber + `qwen4-N` chat endpoint; Org/Member UI + Extension Directory states. |
| **15:45 – 17:15** | **3. P0-A (OCR + Anonymiser + RAG)** | `paddleocr-v8` / `dots.mocr` ingestion pipeline; anonymised text diff + export; `qwen3-embedding-0.6b` indexing + cited Q&A UI. |
| **17:15 – 19:00** | **4. P0-B (Business Table)** | Invoice extraction + VAT math/duplicate validator + review table; CSV uploader; `SELECT`-only SQL guard + declarative Dashboard Canvas (KPIs, charts, ledger, OCR inspection, CSV export). |
| **19:00 – 20:00** | **5. P0-C (Website Chat 1-Liner & `/demo-site`)** | Shadow DOM `widget.js` + `/api/widget/chat` endpoint + Extension setup screen + `/demo-site` Macedonian client simulator. |
| **20:00 – 20:45** | **6. Seed Data & P1 Buffer** | Seed demo org using **`Vezilka Tax and Statistics Data`** (synthetic Macedonian invoice photos, VAT returns, help-desk Q&A, `data.gov.mk` tables). Add `whisper` dictation *only* if P0 is stable. |
| **20:45 – 21:30** | **7. QA, Deploy & Freeze** | Run local cross-origin embed test (`:5500` → `:8000`), RepoRun quota dry-run (`2 CPU / 2 GB RAM / < 4 GB disk`), deploy to `https://team<N>--ajhak.reporun.finki.net.mk`, verify live 2-tab E2E demo + record backup demo video. |
| **21:30 – 22:00** | **8. Submission** | Submit solution on Discord **before 22:00**; review runtime logs and stack health. |

---

## 5. Verification & Testing Plan

1. **Cross-Origin Widget Test (Local):** Serve a static external HTML page on `localhost:5500` embedding `<script src="http://localhost:8000/widget.js">` to verify CORS, Shadow DOM CSS isolation, and live sync when new docs are uploaded in the Hub.
2. **RepoRun E2E Test (`/workspace` + `/demo-site`):**
   - Upload synthetic invoices from `Vezilka Tax and Statistics Data` → confirm OCR extraction, VAT mismatch alert, and Business Table chart totals.
   - Ask a question in `/demo-site` widget → confirm cited answer from org archive, `gliner-ner` masking, and logged entry in Audit Trail.
3. **Safety & Concurrency Tests:**
   - Send 3 parallel requests across chat/OCR → confirm FIFO queue serializes calls cleanly without LiteLLM concurrency errors.
   - Attempt mutating SQL (`DROP`/`DELETE`/`UPDATE`) via Business Table prompt → confirm SQL guard rejects it.
   - Verify `docker stats` memory usage and `./.stack-data/` disk stay well within RepoRun limits (`2 CPUs, 2 GB RAM, 4 GB disk`).

---

## 6. Part 2 — Sunday Finale & 3-Month VEZILKA Roadmap

### Sunday Finale Story (13 Dec, 15:00)
- **Lead narrative:** Modular Macedonian AI Workspace for businesses & public institutions—solving Macedonian language fidelity, local hosting, and PII protection in one collaborative Slack-style platform.
- **Consumer / Public Reach Framing:** Frame public reach strictly as **B2B2C embedded citizen/customer portals** (via the 1-line Website Chat extension) and an **optional Phase 3 source-verified public utility tier**—never a generic consumer ChatGPT competitor.

### Post-Hackathon 3-Month Expansion (If Selected for VEZILKA)
- **Month 1 — Production Multi-Tenancy, SDK & Benchmarks**
  - Proper authentication, per-organization data isolation, role-based access control (RBAC), and document-level permissions.
  - Formal Extension SDK / MCP protocol support for custom business tools.
  - Automated Macedonian evaluation suite using **`Macedonian LLM Eval`**, **`COPA-MK`**, **`Vezilka FINKI Exam Questions`**, and **`RAGTruth`**-style citation/hallucination checks.
- **Month 2 — High-Demand Vertical Extensions (from EOI Slide)**
  - **Forecasting & Monitoring Addon (#1 slide demand: 11):** Cashflow, inventory/warehouse demand, and energy/sensor anomaly monitoring (`FINKI Energy Time Series` patterns).
  - **Tender & Bid Agent (Theme 9):** Match TED procurement notices against internal references and format CVs/proposals.
  - **Speech & Domain Dictation Addon (Theme 2 & 6):** `whisper` + Macedonian medical/legal terminology spell-check + verified `omnivoice` TTS once voices are finalized.
  - **External Connectors & Employee Copilot:** ERP/accounting/Moodle/`uslugi.gov.mk` connectors plus a **Browser Extension** side-panel for employees working inside third-party web apps.
- **Month 3 — Enterprise & Public Institution Deployment**
  - **Self-Hosted / On-Premise Packaging:** Containerized local-VPC deployment for ministries, courts, and clinics with strict personal-data and local-hosting mandates.
  - **Commercial Packaging & Pilots:** Free starter/grounded tier + tiered extension subscriptions; onboard pilot organisations from VEZILKA’s 31 solution-development EOI applicants.

---

## 7. Waiting on `DESIGN.md` Before Implementation Starts

To begin scaffolding immediately when `DESIGN.md` arrives, please include:
1. **Final Brand Name & Tagline** (replacing placeholder *Asana for Business*).
2. **Visual System:** Color palette, typography, dark/light mode choice, border/elevation style, and icon style.
3. **Language Direction:** Default UI copy language (Macedonian Cyrillic vs. English vs. bilingual toggle) and sample demo org persona (SME vs. public institution vs. accounting/ops firm).
4. **Layout Adjustments (if any):** Confirming the 3-pane Slack-style shell (Left Org/Extensions Sidebar · Center Chat + PII Shield · Right Dynamic Canvas for Business Table / OCR / Website Chat Setup).
