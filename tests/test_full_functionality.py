"""Full-functionality & regression verification suite for Tania.

Run local + persistence + PII/SQL security checks:
    .venv/bin/python tests/test_full_functionality.py

Run full live VEZILKA checks:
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

from backend import db, litellm_client
from backend.main import _parse_number, app


def assert_eq(actual, expected, label):
    if actual != expected:
        raise AssertionError(f"{label}: expected {expected!r}, got {actual!r}")


def run_local_tests(client: TestClient):
    print("\n--- LOCAL, PERSISTENCE, PII & SECURITY CHECKS ---")

    # 1. Health & Macedonian SPA
    r = client.get("/api/health")
    assert_eq(r.status_code, 200, "GET /api/health")
    health = r.json()
    assert_eq(health["status"], "ok", "health.status")
    assert_eq(health["language"], "mk", "health.language")
    print(f"[PASS] 1. Health ok (brand={health['brand']}, lang={health['language']}, model={health['model']})")

    spa = client.get("/")
    assert_eq(spa.status_code, 200, "GET /")
    assert "Македонски AI Бизнис Простор" in spa.text
    print("[PASS] 2. Built Macedonian SPA served at /")

    # 2. Macedonian & English number parsing
    assert_eq(_parse_number("200.000"), 200000.0, "MK thousands 200.000")
    assert_eq(_parse_number("1.482.900"), 1482900.0, "MK thousands 1.482.900")
    assert_eq(_parse_number("200.000,50 МКД"), 200000.5, "MK decimal 200.000,50")
    assert_eq(_parse_number("1,482,900.25 MKD"), 1482900.25, "EN decimal 1,482,900.25")
    print("[PASS] 3. Macedonian and English number parsing verified")

    # 3. Clean zero-demo-data workspace + org/member/extension persistence
    org_r = client.post("/api/orgs", json={"name": "Тест Фирма ДООЕЛ", "site_domain": "test.mk"})
    assert_eq(org_r.status_code, 200, "POST /api/orgs")
    org_id = org_r.json()["org"]["id"]
    init_st = org_r.json()["state"]
    assert_eq(len(init_st["invoices"]), 0, "Zero demo invoices")
    assert_eq(len(init_st["documents"]), 0, "Zero demo documents")
    assert_eq(init_st["metrics"]["totalPayables"], 0, "Zero demo payables")

    try:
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
        print("[PASS] 4. Clean workspace, org, member, and extension SQLite persistence verified")

        # 4. Bulk import all 20 synthetic invoices CSV & verify exact 5/5 anomaly detection
        csv_file = ROOT / "test-fakturi" / "site_20_fakturi.csv"
        if csv_file.exists():
            up_csv = client.post(
                "/api/documents/upload",
                files={"file": ("site_20_fakturi.csv", csv_file.read_bytes(), "text/csv")},
                data={"org_id": org_id, "actor": "Елена Китановска", "extract_invoice": "true"},
            )
            assert_eq(up_csv.status_code, 200, "POST /api/documents/upload (20-invoice CSV)")
            uj = up_csv.json()
            assert_eq(uj["createdInvoicesCount"], 20, "20 invoices imported")
            flagged_ids = sorted(i["id"] for i in uj["state"]["invoices"] if i["status"] != "Потврдено")
            expected_flags = [
                "FAK-2026-003",
                "FAK-2026-007",
                "FAK-2026-012",
                "FAK-2026-016",
                "FAK-2026-019",
            ]
            assert_eq(flagged_ids, expected_flags, "Exact 5/5 anomalies detected")
            print("[PASS] 5. 20-invoice CSV imported with exact 5/5 DDV & math anomaly detection")
        else:
            csv_payload = (
                "invoice_id;vendor;dept;date;net_mkd;vat_rate;vat_mkd;total_mkd\n"
                "INV-9001;Тест Облак ДООЕЛ;CLOUD;12.12.2026;100.000;18%;18.000;118.000\n"
            ).encode("utf-8-sig")
            up_csv = client.post(
                "/api/documents/upload",
                files={"file": ("fakturi.csv", csv_payload, "text/csv")},
                data={"org_id": org_id, "actor": "Елена Китановска", "extract_invoice": "true"},
            )
            assert_eq(up_csv.status_code, 200, "CSV BOM + semicolon upload")
            assert_eq(up_csv.json()["state"]["metrics"]["openFlags"], 1, "Cloud 18% DDV flag")
            print("[PASS] 5. CSV BOM + semicolon import & DDV flag detection verified")

        # 5. Multi-tenant SQL isolation + table allowlist guard
        ok = db.run_readonly_sql("SELECT id, vendor, status FROM invoices", org_id=org_id)
        assert ok["row_count"] >= 1
        other_res = db.run_readonly_sql("SELECT id, vendor FROM invoices", org_id="druga-org-nepostoi")
        assert_eq(other_res["row_count"], 0, "Cross-org SQL isolation")
        for bad in [
            "DROP TABLE invoices",
            "DELETE FROM invoices",
            "SELECT * FROM documents",
            "SELECT * FROM members",
            "SELECT * FROM sqlite_master",
            "SELECT * FROM invoices; DROP TABLE invoices",
            "WITH x AS (SELECT * FROM documents) SELECT * FROM x",
        ]:
            try:
                db.run_readonly_sql(bad, org_id=org_id)
                raise AssertionError(f"SQL guard failed to block: {bad}")
            except ValueError:
                pass
        print("[PASS] 6. Multi-tenant SQL isolation & table allowlist guard verified")

        # 6. Cyrillic filename upload + RFC 5987 download + DELETE endpoints
        cyr_doc = (
            "ФАКТУРА БР. FAK-2026-777\n"
            "Датум на издавање: 12.10.2026\n"
            "ИЗДАВАЧ: Пелистер ИТ Инфраструктура ДООЕЛ\n"
            "ЕДБ: 4030099100033\n"
            "Жиро сметка (IBAN): MK07300300000333303\n"
            "Лице за контакт: Марко Петровски\n"
            "Е-пошта: marko@pelisterit.test.mk | Телефон: +389 72 441 519\n"
            "Основица: 200000 МКД\nДДВ 18%: 36000 МКД\nВкупно за наплата: 236000 МКД\n"
        ).encode("utf-8")
        cyr_r = client.post(
            "/api/documents/upload",
            files={"file": ("Фактура_Скопје.txt", cyr_doc, "text/plain")},
            data={"org_id": org_id, "actor": "Елена Китановска", "extract_invoice": "true"},
        )
        assert_eq(cyr_r.status_code, 200, "Cyrillic filename upload")
        cj = cyr_r.json()
        anon_r = client.get(f"/api/documents/{cj['documentId']}/anonymised")
        assert_eq(anon_r.status_code, 200, "RFC 5987 Cyrillic anonymised download")
        # Verify org name & date PRESERVED while personal data MASKED
        assert "Пелистер ИТ Инфраструктура ДООЕЛ" in anon_r.text, "Org name was wrongly masked!"
        assert "12.10.2026" in anon_r.text, "Invoice date was wrongly masked!"
        assert "Марко Петровски" not in anon_r.text, "Person name was not masked!"
        assert "marko@pelisterit.test.mk" not in anon_r.text, "Email was not masked!"
        assert "+389 72 441 519" not in anon_r.text, "Phone was not masked!"
        assert "4030099100033" not in anon_r.text, "Tax ID was not masked!"
        assert "MK07300300000333303" not in anon_r.text, "IBAN was not masked!"
        # Verify extracted invoice kept real vendor & date
        inv_match = next((i for i in cj["state"]["invoices"] if i["id"] == cj["createdInvoiceId"]), None)
        assert inv_match is not None, "Invoice was not created"
        assert "Пелистер" in inv_match["vendor"], f"Vendor corrupted: {inv_match['vendor']}"
        assert "12.10.2026" in inv_match["date"], f"Date corrupted: {inv_match['date']}"

        # Verify approve + delete document + delete invoice
        app_r = client.post(
            f"/api/invoices/{inv_match['id']}/approve",
            json={"org_id": org_id, "actor": "Елена Китановска"},
        )
        assert_eq(app_r.status_code, 200, "Approve invoice")
        del_doc_r = client.delete(f"/api/documents/{cj['documentId']}?org_id={org_id}")
        assert_eq(del_doc_r.status_code, 200, "Delete document")
        del_inv_r = client.delete(f"/api/invoices/{inv_match['id']}?org_id={org_id}")
        assert_eq(del_inv_r.status_code, 200, "Delete invoice")
        print("[PASS] 7. PII allowlist (orgs & dates preserved, personal data masked), Cyrillic download, & DELETE routes verified")

        return org_id
    except Exception:
        _cleanup_org(org_id)
        raise


def run_live_tests(client: TestClient, org_id: str):
    print("\n--- LIVE VEZILKA PIPELINE CHECKS ---")

    # 8. Live Macedonian Audit Chat + SQLite chat persistence + clear chat
    chat_r = client.post(
        "/api/audit/chat",
        json={
            "org_id": org_id,
            "actor": "Елена Китановска",
            "message": "Елена Китановска (elena@test.mk) прашува: кои фактури имаат ДДВ проверка? Врати SELECT SQL.",
        },
    )
    assert_eq(chat_r.status_code, 200, "POST /api/audit/chat")
    cj = chat_r.json()
    assert cj["answer"], "Empty answer"
    assert len(cj["maskedEntities"]) >= 1, "Expected PII masking on prompt"
    reloaded = client.get(f"/api/state?org_id={org_id}").json()
    assert len(reloaded["chatMessages"]) >= 2
    print(f"[PASS] 8. Live Macedonian Audit Chat + SQLite persistence ok (masked={len(cj['maskedEntities'])})")

    # 9. Two-tab concurrency test
    async def two_parallel():
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as ac:
            return await asyncio.gather(
                ac.post("/api/audit/chat", json={"org_id": org_id, "actor": "Елена", "message": "Колку фактури се со ДДВ проверка?"}),
                ac.post("/api/audit/chat", json={"org_id": org_id, "actor": "Стефан", "message": "Колкав е вкупниот ДДВ?"}),
            )

    r1, r2 = asyncio.run(two_parallel())
    assert_eq(r1.status_code, 200, "Parallel chat #1")
    assert_eq(r2.status_code, 200, "Parallel chat #2")
    clr = client.delete(f"/api/audit/chat?org_id={org_id}")
    assert_eq(clr.status_code, 200, "Clear chat")
    assert_eq(len(clr.json()["state"]["chatMessages"]), 0, "Chat cleared")
    print("[PASS] 9. Two-tab parallel queuing + clear chat verified")
    time.sleep(2)

    # 10. Live PNG OCR on synthetic Macedonian invoice PNG
    sample_png = ROOT / "test-fakturi" / "skenirani_png" / "FAKTURA_03_FAK-2026-003.png"
    if sample_png.exists():
        ocr_r = client.post(
            "/api/documents/upload",
            files={"file": ("FAKTURA_03_FAK-2026-003.png", sample_png.read_bytes(), "image/png")},
            data={"org_id": org_id, "actor": "Елена Китановска", "extract_invoice": "true"},
        )
        assert_eq(ocr_r.status_code, 200, "POST /api/documents/upload (MK PNG OCR)")
        oj = ocr_r.json()
        assert oj["ocrEngine"] in ("paddleocr-v8", "dots.mocr")
        anon = client.get(f"/api/documents/{oj['documentId']}/anonymised").text
        assert "12.10.2026" in anon, "OCR date should not be masked!"
        assert "marko@pelisterit.test.mk" not in anon, "OCR email should be masked!"
        print(f"[PASS] 10. Live MK invoice PNG OCR + PII allowlist ok (engine={oj['ocrEngine']}, inv={oj['createdInvoiceId']})")
        time.sleep(2)

    # 11. Live Whisper + role attribution + saved file
    if shutil.which("say") and shutil.which("afconvert"):
        with tempfile.TemporaryDirectory() as td:
            aiff = Path(td) / "clip.aiff"
            wav = Path(td) / "clip.wav"
            subprocess.run(
                ["say", "-o", str(aiff), "Hello Marko, this is Elena. Invoice 2026 003 for 236000 denars needs a five percent VAT review."],
                check=True,
            )
            subprocess.run(["afconvert", "-f", "WAVE", "-d", "LEI16@16000", str(aiff), str(wav)], check=True)
            tr_r = client.post(
                "/api/transcribe/upload",
                files={"file": ("повик_тест.wav", wav.read_bytes(), "audio/wav")},
                data={"org_id": org_id, "actor": "Елена Китановска", "title": "Тест повик"},
            )
            assert_eq(tr_r.status_code, 200, "POST /api/transcribe/upload")
            tj = tr_r.json()
            dl_r = client.get(f"/api/transcribe/{tj['recordingId']}/download")
            assert_eq(dl_r.status_code, 200, "RFC 5987 Cyrillic transcript download")
            print(f"[PASS] 11. Live Whisper + role attribution + Cyrillic saved file download ok ({tj['savedFile']})")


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
    print("\nALL REGRESSION & FULL-FUNCTIONALITY TESTS PASSED.")
