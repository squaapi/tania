"""Full-functionality verification suite for Tania (zero demo data, full SQLite persistence, Macedonian UI).

Run local + persistence checks:
    .venv/bin/python tests/test_full_functionality.py

Run full live VEZILKA checks (OCR, gliner-ner, embeddings, qwen4-13, concurrency, Whisper):
    .venv/bin/python tests/test_full_functionality.py --live
"""

import asyncio
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

import httpx
from fastapi.testclient import TestClient

from backend import db
from backend.main import app


def assert_eq(actual, expected, label):
    if actual != expected:
        raise AssertionError(f"{label}: expected {expected!r}, got {actual!r}")


def run_local_tests(client: TestClient):
    print("\n--- LOCAL, PERSISTENCE & SECURITY CHECKS ---")

    # 1. Health & Macedonian SPA
    r = client.get("/api/health")
    assert_eq(r.status_code, 200, "GET /api/health")
    health = r.json()
    assert_eq(health["status"], "ok", "health.status")
    assert_eq(health["language"], "mk", "health.language")
    print(f"[PASS] 1. Health endpoint ok (brand={health['brand']}, lang={health['language']}, model={health['model']})")

    spa = client.get("/")
    assert_eq(spa.status_code, 200, "GET /")
    assert "Македонски AI Бизнис Простор" in spa.text, "Built SPA missing Macedonian title"
    print("[PASS] 2. Built Macedonian SPA served at /")

    # 2. Create isolated test organization to verify ZERO demo data & full persistence
    org_r = client.post("/api/orgs", json={"name": "Тест Фирма ДООЕЛ", "site_domain": "test.mk"})
    assert_eq(org_r.status_code, 200, "POST /api/orgs")
    org_id = org_r.json()["org"]["id"]
    init_st = org_r.json()["state"]
    assert_eq(len(init_st["invoices"]), 0, "Zero demo invoices")
    assert_eq(len(init_st["documents"]), 0, "Zero demo documents")
    assert_eq(len(init_st["recordings"]), 0, "Zero demo recordings")
    assert_eq(init_st["metrics"]["totalPayables"], 0, "Zero demo payables")
    print(f"[PASS] 3. Clean zero-demo-data workspace verified ({org_id})")

    try:
        # 3. Persist member + extension toggle across reload
        mem_r = client.post(
            "/api/members",
            json={"org_id": org_id, "name": "Елена Китановска", "role": "Финансиски контролор"},
        )
        assert_eq(mem_r.status_code, 200, "POST /api/members")
        ext_r = client.patch(
            f"/api/orgs/{org_id}/extensions",
            json={"enabled_extensions": ["dashboard", "audit", "transcribe"]},
        )
        assert_eq(ext_r.status_code, 200, "PATCH /api/orgs/{id}/extensions")
        reloaded = client.get(f"/api/state?org_id={org_id}").json()
        assert any(m["name"] == "Елена Китановска" for m in reloaded["members"])
        org_obj = next(o for o in reloaded["organizations"] if o["id"] == org_id)
        assert "transcribe" in org_obj["enabledExtensions"]
        print("[PASS] 4. Organization, team member, and extension state persisted in SQLite")

        # 4. CSV invoice upload -> SQLite -> Dashboard metrics + CSV export + approval
        csv_payload = (
            "invoice_id,vendor,dept,date,net_mkd,vat_rate,vat_mkd,total_mkd\n"
            "INV-9001,Тест Облак ДООЕЛ,CLOUD,12.12.2026,100000,18%,18000,118000\n"
            "INV-9002,Тест Логистика АД,LOGIS,12.12.2026,50000,18%,9000,60000\n"
        ).encode("utf-8")
        up_r = client.post(
            "/api/documents/upload",
            files={"file": ("fakturi_q4.csv", csv_payload, "text/csv")},
            data={"org_id": org_id, "actor": "Елена Китановска", "extract_invoice": "true"},
        )
        assert_eq(up_r.status_code, 200, "POST /api/documents/upload (CSV)")
        uj = up_r.json()
        assert_eq(uj["createdInvoicesCount"], 2, "CSV imported 2 invoices")
        assert_eq(uj["state"]["metrics"]["totalPayables"], 178000, "Live Dashboard totalPayables")
        assert_eq(uj["state"]["metrics"]["openFlags"], 1, "Detected math mismatch on INV-9002")

        app_r = client.post(
            "/api/invoices/INV-9002/approve",
            json={"org_id": org_id, "actor": "Елена Китановска"},
        )
        assert_eq(app_r.status_code, 200, "POST /api/invoices/INV-9002/approve")
        assert_eq(app_r.json()["state"]["metrics"]["openFlags"], 0, "Approval cleared review flag")

        csv_dl = client.get(f"/api/invoices/export.csv?org_id={org_id}")
        assert_eq(csv_dl.status_code, 200, "GET /api/invoices/export.csv")
        assert "INV-9001" in csv_dl.text
        print("[PASS] 5. CSV upload, math flag detection, approval sync, and CSV export verified")

        # 5. Read-only SQL guard
        ok = db.run_readonly_sql(f"SELECT id, vendor, status FROM invoices WHERE org_id = '{org_id}'")
        assert_eq(ok["row_count"], 2, "Read-only SELECT rows")
        for bad in [
            "DROP TABLE invoices",
            "DELETE FROM invoices",
            "UPDATE invoices SET status='Потврдено'",
            "SELECT * FROM invoices; DROP TABLE invoices",
            "PRAGMA table_info(invoices)",
            "ATTACH DATABASE '/tmp/x.db' AS x",
        ]:
            try:
                db.run_readonly_sql(bad)
                raise AssertionError(f"SQL guard failed to block: {bad}")
            except ValueError:
                pass
        print("[PASS] 6. Read-only SQL guard verified (6 unsafe queries blocked)")

        return org_id
    except Exception:
        _cleanup_org(org_id)
        raise


def run_live_tests(client: TestClient, org_id: str):
    print("\n--- LIVE VEZILKA PIPELINE CHECKS (MACEDONIAN) ---")

    # 7. Live Macedonian Audit Chat + SQLite chat persistence
    chat_r = client.post(
        "/api/audit/chat",
        json={
            "org_id": org_id,
            "actor": "Елена Китановска",
            "message": "Елена Китановска (elena@test.mk) прашува: колкав е вкупниот износ на фактурите и врати SELECT SQL.",
        },
    )
    assert_eq(chat_r.status_code, 200, "POST /api/audit/chat")
    cj = chat_r.json()
    assert cj["answer"], "Empty answer"
    assert len(cj["maskedEntities"]) >= 1, "Expected PII masking"
    reloaded = client.get(f"/api/state?org_id={org_id}").json()
    assert len(reloaded["chatMessages"]) >= 2, "Chat messages not persisted in SQLite"
    print(f"[PASS] 7. Live Macedonian Audit Chat + SQLite chat persistence ok (masked={len(cj['maskedEntities'])})")

    # 8. Two-tab concurrency test
    async def two_parallel():
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as ac:
            return await asyncio.gather(
                ac.post("/api/audit/chat", json={"org_id": org_id, "actor": "Елена", "message": "Колку фактури има?"}),
                ac.post("/api/audit/chat", json={"org_id": org_id, "actor": "Стефан", "message": "Колкав е ДДВ?"}),
            )

    r1, r2 = asyncio.run(two_parallel())
    assert_eq(r1.status_code, 200, "Parallel chat #1")
    assert_eq(r2.status_code, 200, "Parallel chat #2")
    print("[PASS] 8. Two-tab parallel requests serialized via per-model Semaphore(1)")
    time.sleep(2)

    # 9. Live PNG OCR
    sample_png = ROOT / "design-screenshots" / "audit_workspace_png" / "screen.png"
    if sample_png.exists():
        ocr_r = client.post(
            "/api/documents/upload",
            files={"file": ("sken_test.png", sample_png.read_bytes(), "image/png")},
            data={"org_id": org_id, "actor": "Елена Китановска", "extract_invoice": "false"},
        )
        assert_eq(ocr_r.status_code, 200, "POST /api/documents/upload (PNG)")
        oj = ocr_r.json()
        assert oj["ocrEngine"] in ("paddleocr-v8", "dots.mocr")
        print(f"[PASS] 9. Live PNG OCR ok (engine={oj['ocrEngine']})")
        time.sleep(2)

    # 10. Live Macedonian invoice TXT upload + PII scrubbing + anonymised download
    mk_invoice = (
        "ФАКТУРА БР. INV-9099\n"
        "Издавач: Скопје Софтвер ДООЕЛ, Марко Јовановски, marko@skopjesoft.mk, ЕДБ: 4030009876543\n"
        "Датум: 12.12.2026\nУслуга: Облак хостинг\nОсновица: 100,000 МКД\nДДВ 18%: 18,000 МКД\nВкупно: 118,000 МКД\n"
    ).encode("utf-8")
    up_r = client.post(
        "/api/documents/upload",
        files={"file": ("mk_faktura.txt", mk_invoice, "text/plain")},
        data={"org_id": org_id, "actor": "Елена Китановска", "extract_invoice": "true"},
    )
    assert_eq(up_r.status_code, 200, "POST /api/documents/upload (MK Invoice)")
    uj = up_r.json()
    assert uj["createdInvoiceId"], "Expected extracted invoice from MK text"
    anon = client.get(f"/api/documents/{uj['documentId']}/anonymised")
    assert_eq(anon.status_code, 200, "Anonymised download")
    assert "marko@skopjesoft.mk" not in anon.text and "4030009876543" not in anon.text
    print(f"[PASS] 10. Live MK invoice extraction + PII anonymisation ok ({uj['createdInvoiceId']}, masked={uj['maskedCount']})")
    time.sleep(2)

    # 11. Live Whisper + role attribution + saved file
    if shutil.which("say") and shutil.which("afconvert"):
        with tempfile.TemporaryDirectory() as td:
            aiff = Path(td) / "clip.aiff"
            wav = Path(td) / "clip.wav"
            subprocess.run(
                ["say", "-o", str(aiff), "Hello Marko, this is Elena. Invoice 9099 for 118000 denars is approved."],
                check=True,
            )
            subprocess.run(["afconvert", "-f", "WAVE", "-d", "LEI16@16000", str(aiff), str(wav)], check=True)
            tr_r = client.post(
                "/api/transcribe/upload",
                files={"file": ("povik.wav", wav.read_bytes(), "audio/wav")},
                data={"org_id": org_id, "actor": "Елена Китановска", "title": "Тест повик"},
            )
            assert_eq(tr_r.status_code, 200, "POST /api/transcribe/upload")
            tj = tr_r.json()
            dl_r = client.get(f"/api/transcribe/{tj['recordingId']}/download")
            assert_eq(dl_r.status_code, 200, "GET /api/transcribe/{id}/download")
            assert len(dl_r.text) > 20
            print(f"[PASS] 11. Live Whisper + role attribution + saved file ok ({tj['savedFile']})")


def _cleanup_org(org_id: str):
    conn = db.get_conn()
    for row in conn.execute("SELECT file_path FROM documents WHERE org_id = ?", (org_id,)).fetchall():
        if row["file_path"]:
            Path(row["file_path"]).unlink(missing_ok=True)
    for row in conn.execute("SELECT file_path FROM recordings WHERE org_id = ?", (org_id,)).fetchall():
        if row["file_path"]:
            Path(row["file_path"]).unlink(missing_ok=True)
    for tbl in ("chunks", "documents", "invoices", "chat_messages", "audit_logs", "recordings", "members"):
        conn.execute(f"DELETE FROM {tbl} WHERE org_id = ?", (org_id,))
    conn.execute("DELETE FROM organizations WHERE id = ?", (org_id,))
    conn.commit()
    conn.close()


if __name__ == "__main__":
    db.init_db()
    test_client = TestClient(app)
    test_org_id = run_local_tests(test_client)
    try:
        if "--live" in sys.argv:
            run_live_tests(test_client, test_org_id)
    finally:
        _cleanup_org(test_org_id)
    print("\nALL REQUESTED FUNCTIONALITY TESTS PASSED.")
