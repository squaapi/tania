import csv
import io
import json
import time
from datetime import datetime
from pathlib import Path
from typing import Any

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, PlainTextResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from pypdf import PdfReader

from backend import db, litellm_client

app = FastAPI(title="Tania — Sovereign Macedonian AI Workspace", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def _startup() -> None:
    db.init_db()


class ChatRequest(BaseModel):
    org_id: str = "makedonija-holding"
    actor: str = "Elena Kitanovska"
    message: str
    history: list[dict[str, str]] = []


class ApproveRequest(BaseModel):
    org_id: str = "makedonija-holding"
    actor: str = "Elena Kitanovska"


@app.get("/api/health")
def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "brand": "Tania",
        "model": litellm_client.QWEN_MODEL,
        "litellm_configured": litellm_client.is_configured(),
    }


@app.get("/api/state")
def get_state(org_id: str = "makedonija-holding") -> dict[str, Any]:
    return db.serialize_workspace_state(org_id)


def _chunk_text(text: str, max_chars: int = 900) -> list[str]:
    cleaned = text.strip()
    if not cleaned:
        return []
    chunks = []
    start = 0
    while start < len(cleaned):
        chunks.append(cleaned[start : start + max_chars])
        start += max_chars - 120
    return chunks[:12]


@app.post("/api/documents/upload")
async def upload_document(
    file: UploadFile = File(...),
    org_id: str = Form("makedonija-holding"),
    actor: str = Form("Elena Kitanovska"),
    extract_invoice: bool = Form(True),
) -> dict[str, Any]:
    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(raw_bytes) > 12 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File exceeds 12 MB limit.")

    filename = Path(file.filename or "upload.bin").name
    ext = Path(filename).suffix.lower()
    saved_path = db.UPLOADS_DIR / f"{int(time.time())}_{filename}"
    saved_path.write_bytes(raw_bytes)

    extracted_text = ""
    ocr_engine = "text"
    doc_type = "pdf"
    pages = 1

    if ext in (".png", ".jpg", ".jpeg", ".webp"):
        mime = file.content_type or ("image/jpeg" if ext in (".jpg", ".jpeg") else f"image/{ext.lstrip('.')}")
        extracted_text, ocr_engine = await litellm_client.ocr_image_bytes(raw_bytes, mime)
        doc_type = "ocr-pdf"
    elif ext == ".pdf":
        try:
            reader = PdfReader(io.BytesIO(raw_bytes))
            pages = len(reader.pages)
            extracted_text = "\n\n".join((p.extract_text() or "") for p in reader.pages).strip()
            ocr_engine = "pypdf"
        except Exception:
            extracted_text = ""
        if not extracted_text:
            extracted_text, ocr_engine = await litellm_client.ocr_image_bytes(raw_bytes, "application/pdf")
        doc_type = "ocr-pdf"
    elif ext in (".csv", ".txt", ".md", ".json"):
        extracted_text = raw_bytes.decode("utf-8", errors="replace")
        doc_type = "csv" if ext == ".csv" else "pdf"
        ocr_engine = "parser"
    else:
        raise HTTPException(
            status_code=400,
            detail="Unsupported file type. Upload PNG, JPG, PDF, CSV, or TXT.",
        )

    if not extracted_text.strip():
        raise HTTPException(status_code=422, detail="Could not extract readable text from file.")

    # 1. PII Shield via gliner-ner + MK regex
    masked_text, masked_entities = await litellm_client.detect_and_mask_pii(extracted_text)
    masked_tokens = [e["token"] for e in masked_entities]

    # 2. Chunk & Embed with qwen3-embedding-0.6b
    text_chunks = _chunk_text(masked_text)
    embeddings: list[list[float] | None] = [None] * len(text_chunks)
    if text_chunks and litellm_client.is_configured():
        try:
            vecs = await litellm_client.embed_texts(text_chunks)
            if len(vecs) == len(text_chunks):
                embeddings = vecs
        except Exception:
            pass

    doc_id = f"doc-{int(time.time() * 1000)}"
    size_kb = max(1, round(len(raw_bytes) / 1024))
    meta = f"{size_kb} KB · {ocr_engine}"
    summary = (
        f"Processed via {ocr_engine}. PII Shield masked {len(masked_tokens)} sensitive token(s) "
        f"and indexed {len(text_chunks)} chunk(s) into workspace RAG."
    )

    conn = db.get_conn()
    conn.execute(
        """
        INSERT INTO documents
        (id, org_id, name, meta, doc_type, pages, confidence, summary, raw_text, masked_text, masked_entities_json, file_path, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            doc_id,
            org_id,
            filename,
            meta,
            doc_type,
            pages,
            "99.1%" if ocr_engine in ("paddleocr-v8", "dots.mocr") else "100%",
            summary,
            extracted_text,
            masked_text,
            json.dumps(masked_tokens),
            str(saved_path),
            time.time(),
        ),
    )

    for idx, (chunk_txt, emb) in enumerate(zip(text_chunks, embeddings)):
        conn.execute(
            """
            INSERT INTO chunks (id, doc_id, org_id, doc_name, chunk_index, content, embedding_json)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                f"{doc_id}-c{idx}",
                doc_id,
                org_id,
                filename,
                idx,
                chunk_txt,
                json.dumps(emb) if emb is not None else None,
            ),
        )
    conn.commit()
    conn.close()

    created_invoice = None
    if extract_invoice and litellm_client.is_configured():
        try:
            extraction_prompt = [
                {
                    "role": "system",
                    "content": (
                        "You extract structured invoice fields from PII-masked Macedonian/English text. "
                        "Return ONLY valid JSON with keys: is_invoice (bool), invoice_id (string), "
                        "vendor (string), dept (one of CLOUD, LOGIS, LEGAL, UTIL), date (string), "
                        "net_mkd (number), vat_rate (number, e.g. 18 or 5 or 0), expected_vat_rate (number), "
                        "vat_mkd (number), total_mkd (number), review_note (string). "
                        "All VAT flags are internal review flags only, not legal/tax advice."
                    ),
                },
                {"role": "user", "content": masked_text[:4500]},
            ]
            raw_json = await litellm_client.chat_qwen(extraction_prompt, temperature=0.1)
            parsed = litellm_client.extract_json_object(raw_json)
            if parsed and parsed.get("is_invoice"):
                inv_id = str(parsed.get("invoice_id") or f"INV-{int(time.time()) % 10000:04d}")
                net = float(parsed.get("net_mkd") or 0)
                vat_rate = float(parsed.get("vat_rate") or 18)
                exp_rate = float(parsed.get("expected_vat_rate") or vat_rate)
                vat = float(parsed.get("vat_mkd") or round(net * vat_rate / 100.0))
                total = float(parsed.get("total_mkd") or round(net + vat))
                if net == 0 and total > 0:
                    net = round(total / (1.0 + vat_rate / 100.0))
                    vat = round(total - net)
                exp_vat = round(net * exp_rate / 100.0)
                revised_total = round(net + exp_vat)
                math_mismatch = abs((net + vat) - total) > 5
                rate_mismatch = abs(vat_rate - exp_rate) > 0.1
                status = "VAT Mismatch" if (math_mismatch or rate_mismatch) else "Verified"
                variance = round(abs(total - revised_total))
                dept = str(parsed.get("dept") or "CLOUD").upper()
                dept_map = {
                    "CLOUD": "Cloud & Infrastructure",
                    "LOGIS": "Logistics & Fleet",
                    "LEGAL": "Legal & Advisory",
                    "UTIL": "Energy & Facilities",
                }
                if dept not in dept_map:
                    dept = "CLOUD"

                conn = db.get_conn()
                # Avoid duplicate PK collision
                existing = conn.execute("SELECT id FROM invoices WHERE id = ?", (inv_id,)).fetchone()
                if existing:
                    inv_id = f"{inv_id}-{int(time.time()) % 100}"
                conn.execute(
                    """
                    INSERT INTO invoices
                    (id, org_id, vendor, dept, dept_full, date, net, vat_rate, expected_vat_rate, vat, expected_vat, amount, revised_amount, variance, status, file, ocr_conf, review_note, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        inv_id,
                        org_id,
                        str(parsed.get("vendor") or "Uploaded Supplier"),
                        dept,
                        dept_map[dept],
                        str(parsed.get("date") or datetime.now().strftime("%d %b %Y")),
                        net,
                        vat_rate,
                        exp_rate,
                        vat,
                        exp_vat,
                        total,
                        revised_total,
                        variance,
                        status,
                        filename,
                        "99.1%",
                        str(
                            parsed.get("review_note")
                            or "Extracted via VEZILKA OCR + Qwen4-13. Review flag only; confirm with accountant."
                        ),
                        time.time(),
                    ),
                )
                conn.commit()
                conn.close()
                created_invoice = inv_id
        except Exception:
            pass

    db.add_audit_log(
        org_id=org_id,
        actor=actor,
        extension="Audit",
        action=f"Uploaded {filename} ({ocr_engine}); gliner-ner masked {len(masked_tokens)} token(s)"
        + (f"; added invoice {created_invoice}" if created_invoice else ""),
        masked_count=len(masked_tokens),
    )

    state = db.serialize_workspace_state(org_id)
    return {
        "ok": True,
        "documentId": doc_id,
        "ocrEngine": ocr_engine,
        "maskedCount": len(masked_tokens),
        "createdInvoiceId": created_invoice,
        "state": state,
    }


@app.get("/api/documents/{doc_id}/anonymised")
def download_anonymised(doc_id: str) -> PlainTextResponse:
    conn = db.get_conn()
    row = conn.execute("SELECT name, masked_text FROM documents WHERE id = ?", (doc_id,)).fetchone()
    conn.close()
    if not row:
        raise HTTPException(status_code=404, detail="Document not found.")
    stem = Path(row["name"]).stem
    return PlainTextResponse(
        content=row["masked_text"],
        headers={"Content-Disposition": f'attachment; filename="{stem}_anonymised.txt"'},
    )


@app.post("/api/invoices/{invoice_id}/approve")
def approve_invoice(invoice_id: str, body: ApproveRequest) -> dict[str, Any]:
    conn = db.get_conn()
    row = conn.execute("SELECT * FROM invoices WHERE id = ? AND org_id = ?", (invoice_id, body.org_id)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Invoice not found.")

    conn.execute(
        """
        UPDATE invoices
        SET status = 'Verified', vat_rate = expected_vat_rate, vat = expected_vat, variance = 0
        WHERE id = ? AND org_id = ?
        """,
        (invoice_id, body.org_id),
    )
    conn.commit()
    conn.close()

    sql_ref = f"SELECT id, vendor, revised_amount, expected_vat FROM invoices WHERE id = '{invoice_id}';"
    db.add_audit_log(
        org_id=body.org_id,
        actor=body.actor,
        extension="Audit",
        action=f"Approved review revision for {invoice_id} ({row['vendor']})",
        sql_query=sql_ref,
        masked_count=0,
    )
    return {"ok": True, "state": db.serialize_workspace_state(body.org_id)}


@app.get("/api/invoices/export.csv")
def export_invoices_csv(org_id: str = "makedonija-holding") -> StreamingResponse:
    state = db.serialize_workspace_state(org_id)
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["invoice_id", "vendor", "dept", "date", "net_mkd", "vat_rate", "vat_mkd", "amount_mkd", "status"])
    for inv in state["invoices"]:
        amt = inv["revisedAmount"] if inv["status"] == "Verified" else inv["amount"]
        writer.writerow(
            [
                inv["id"],
                inv["vendor"],
                inv["dept"],
                inv["date"],
                inv["net"],
                f"{inv['vatRate']}%",
                inv["vat"],
                amt,
                inv["status"],
            ]
        )
    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="tania_business_table_q4_2026.csv"'},
    )


@app.post("/api/audit/chat")
async def audit_chat(req: ChatRequest) -> dict[str, Any]:
    # 1. Mask PII in the incoming prompt BEFORE qwen4-13 sees it
    masked_prompt, masked_entities = await litellm_client.detect_and_mask_pii(req.message)

    # 2. Retrieve relevant workspace chunks via qwen3-embedding-0.6b
    conn = db.get_conn()
    chunk_rows = [
        dict(r)
        for r in conn.execute(
            "SELECT id, doc_name, content, embedding_json FROM chunks WHERE org_id = ?", (req.org_id,)
        ).fetchall()
    ]
    conn.close()

    # Lazily embed any unembedded seed chunks in one batch
    unembedded = [c for c in chunk_rows if not c["embedding_json"]]
    if unembedded and litellm_client.is_configured():
        try:
            vecs = await litellm_client.embed_texts([c["content"][:1500] for c in unembedded])
            conn = db.get_conn()
            for c, vec in zip(unembedded, vecs):
                c["embedding_json"] = json.dumps(vec)
                conn.execute("UPDATE chunks SET embedding_json = ? WHERE id = ?", (c["embedding_json"], c["id"]))
            conn.commit()
            conn.close()
        except Exception:
            pass

    top_chunks: list[dict[str, Any]] = []
    if chunk_rows and litellm_client.is_configured():
        try:
            q_vec = (await litellm_client.embed_texts([masked_prompt]))[0]
            scored = []
            for c in chunk_rows:
                emb = json.loads(c["embedding_json"]) if c["embedding_json"] else []
                score = db.cosine_similarity(q_vec, emb)
                scored.append((score, c))
            scored.sort(key=lambda x: x[0], reverse=True)
            top_chunks = [c for _, c in scored[:4]]
        except Exception:
            top_chunks = chunk_rows[:4]
    else:
        top_chunks = chunk_rows[:4]

    state_snapshot = db.serialize_workspace_state(req.org_id)
    metrics = state_snapshot["metrics"]
    context_text = "\n\n".join(f"[{c['doc_name']}]\n{c['content'][:900]}" for c in top_chunks)

    system_prompt = (
        "You are Tania, a sovereign Macedonian B2B financial operations and document audit assistant running on VEZILKA. "
        "Reply in the same language the user writes in (Macedonian Cyrillic or English). "
        "Be concise, analytical, and cite exact source filenames from the context. "
        "Never claim legal or tax advice—frame any VAT/DDV discrepancy as an internal review flag to verify with a licensed accountant. "
        "You have read-only access to a local SQLite table `invoices` with columns: "
        "(id, org_id, vendor, dept, dept_full, date, net, vat_rate, expected_vat_rate, vat, expected_vat, amount, revised_amount, variance, status, file). "
        "Return ONLY valid JSON with keys: "
        "`answer` (string), `citations` (array of filenames from context), "
        "`sql_query` (optional single SELECT query string against `invoices`, or null), "
        "`filter_dept` (optional one of CLOUD, LOGIS, LEGAL, UTIL, or null), "
        "`filter_status` (optional ALL, VERIFIED, or FLAGGED)."
    )

    user_context = (
        f"Workspace metrics: Gross Revenue {metrics['grossRevenue']} MKD, Operating Spend {metrics['operatingSpend']} MKD, "
        f"Net Profit {metrics['netProfit']} MKD, Reconciled VAT {metrics['reconciledVat']} MKD, Open Flags {metrics['openFlags']}.\n\n"
        f"Retrieved Workspace Documents (PII Masked):\n{context_text}\n\n"
        f"User Query (PII Masked): {masked_prompt}"
    )

    messages = [{"role": "system", "content": system_prompt}]
    for h in req.history[-4:]:
        if h.get("role") in ("user", "assistant") and h.get("content"):
            messages.append({"role": h["role"], "content": h["content"][:1200]})
    messages.append({"role": "user", "content": user_context})

    raw_reply = await litellm_client.chat_qwen(messages, temperature=0.2)
    parsed = litellm_client.extract_json_object(raw_reply)

    answer = (parsed.get("answer") if parsed else None) or raw_reply
    citations = (parsed.get("citations") if parsed and isinstance(parsed.get("citations"), list) else None) or [
        c["doc_name"] for c in top_chunks[:2]
    ]
    sql_query = parsed.get("sql_query") if parsed else None
    filter_dept = parsed.get("filter_dept") if parsed else None
    filter_status = parsed.get("filter_status") if parsed else None

    sql_result = None
    safe_sql_logged = None
    if isinstance(sql_query, str) and sql_query.strip():
        try:
            sql_result = db.run_readonly_sql(sql_query)
            safe_sql_logged = sql_query.strip()
        except Exception:
            safe_sql_logged = None

    db.add_audit_log(
        org_id=req.org_id,
        actor=req.actor,
        extension="Audit",
        action=f"Audit query answered via {litellm_client.QWEN_MODEL} ({len(masked_entities)} PII masked)",
        sql_query=safe_sql_logged,
        masked_count=len(masked_entities),
    )

    return {
        "ok": True,
        "answer": answer,
        "citations": citations[:4],
        "sql": safe_sql_logged,
        "sqlResult": sql_result,
        "maskedEntities": masked_entities,
        "filterDept": filter_dept,
        "filterStatus": filter_status,
        "state": db.serialize_workspace_state(req.org_id),
    }


@app.post("/api/transcribe/upload")
async def upload_transcription(
    file: UploadFile = File(...),
    org_id: str = Form("makedonija-holding"),
    actor: str = Form("Elena Kitanovska"),
    title: str = Form(""),
) -> dict[str, Any]:
    """Optional P1 Addon: Whisper ASR + gliner-ner PII Shield + qwen4-13 role attribution + file saving."""
    audio_bytes = await file.read()
    if not audio_bytes:
        raise HTTPException(status_code=400, detail="Audio file is empty.")
    if len(audio_bytes) > 20 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Audio exceeds 20 MB limit.")

    filename = Path(file.filename or "recording.wav").name
    asr = await litellm_client.transcribe_audio(audio_bytes, filename, file.content_type or "audio/wav")
    raw_text = (asr.get("text") or "").strip()
    lang = str(asr.get("language") or "mk").upper()
    if not raw_text:
        raise HTTPException(status_code=422, detail="Whisper returned an empty transcript.")

    masked_text, masked_entities = await litellm_client.detect_and_mask_pii(raw_text)

    # LLM-assisted role recognition & action extraction
    role_prompt = [
        {
            "role": "system",
            "content": (
                "Split the following PII-masked meeting/dictation transcript into logical speaker turns with inferred roles "
                "(e.g., Controller, Supplier, Analyst, Client, Speaker 1). Also extract 1-2 concise action items. "
                "Return ONLY valid JSON: {\"title\": string, \"speakers_count\": number, "
                "\"turns\": [{\"speaker\": string, \"role\": string, \"time\": \"00:00\", \"keyDecision\": bool, \"text\": string}], "
                "\"actions\": [{\"label\": string, \"targetLabel\": \"Audit\", \"targetExt\": \"audit\"}]}."
            ),
        },
        {"role": "user", "content": masked_text[:6000]},
    ]
    raw_structured = await litellm_client.chat_qwen(role_prompt, temperature=0.1)
    parsed = litellm_client.extract_json_object(raw_structured) or {}

    turns = parsed.get("turns") or [
        {
            "id": "t1",
            "speaker": actor,
            "role": "Speaker · Whisper ASR",
            "time": "00:00",
            "sec": 0,
            "keyDecision": True,
            "text": masked_text,
        }
    ]
    for idx, t in enumerate(turns):
        t.setdefault("id", f"t-{idx + 1}")
        t.setdefault("sec", idx * 25)
        t.setdefault("time", f"00:{min(59, idx * 25):02d}")
        t.setdefault("keyDecision", False)

    actions = parsed.get("actions") or [
        {"id": "act-1", "label": "Review transcript notes in Audit", "targetLabel": "Audit", "targetExt": "audit"}
    ]
    for idx, a in enumerate(actions):
        a.setdefault("id", f"act-{idx + 1}")
        a.setdefault("targetLabel", "Audit")
        a.setdefault("targetExt", "audit")

    rec_id = f"REC-{int(time.time()) % 1000:03d}"
    rec_title = title.strip() or parsed.get("title") or Path(filename).stem
    speakers_count = int(parsed.get("speakers_count") or len({t.get("speaker") for t in turns}) or 1)

    saved_txt_path = db.TRANSCRIPTS_DIR / f"{rec_id}_{Path(filename).stem}.txt"
    saved_txt_path.write_text(
        f"{rec_id} — {rec_title} ({lang})\n"
        f"PII Shield Masked: {len(masked_entities)} entities\n"
        f"------------------------------------------------------------\n"
        + "\n".join(f"[{t['time']}] {t['speaker']} ({t.get('role', '')}): {t['text']}" for t in turns),
        encoding="utf-8",
    )

    conn = db.get_conn()
    conn.execute(
        """
        INSERT INTO recordings
        (id, org_id, langs, status, title, duration, duration_sec, speakers, date_label, masked_count, actions_json, turns_json, file_path, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            rec_id,
            org_id,
            lang,
            "Transcribed",
            rec_title,
            "01:30",
            90,
            f"{speakers_count} speaker{'s' if speakers_count != 1 else ''}",
            "Just now",
            len(masked_entities),
            json.dumps(actions),
            json.dumps(turns),
            str(saved_txt_path),
            time.time(),
        ),
    )
    conn.commit()
    conn.close()

    db.add_audit_log(
        org_id=org_id,
        actor=actor,
        extension="Transcribe",
        action=f"Whisper transcribed {filename} → saved {saved_txt_path.name} ({speakers_count} role(s), {len(masked_entities)} PII masked)",
        masked_count=len(masked_entities),
    )

    return {
        "ok": True,
        "recordingId": rec_id,
        "savedFile": saved_txt_path.name,
        "state": db.serialize_workspace_state(org_id),
    }


@app.get("/api/transcribe/{rec_id}/download")
def download_transcript(rec_id: str) -> FileResponse:
    conn = db.get_conn()
    row = conn.execute("SELECT file_path FROM recordings WHERE id = ?", (rec_id,)).fetchone()
    conn.close()
    if not row or not row["file_path"] or not Path(row["file_path"]).exists():
        raise HTTPException(status_code=404, detail="Saved transcript file not found.")
    path = Path(row["file_path"])
    return FileResponse(path, media_type="text/plain; charset=utf-8", filename=path.name)


# Serve built Vite React frontend if present
DIST_DIR = Path(__file__).resolve().parent.parent / "dist"
if (DIST_DIR / "assets").exists():
    app.mount("/assets", StaticFiles(directory=DIST_DIR / "assets"), name="assets")


@app.get("/{full_path:path}")
def serve_spa(full_path: str):
    if full_path.startswith("api/"):
        raise HTTPException(status_code=404, detail="API endpoint not found.")
    index_file = DIST_DIR / "index.html"
    if index_file.exists():
        return FileResponse(index_file)
    return PlainTextResponse("Tania backend running. Build frontend with `npm run build`.", status_code=200)
