import json
import math
import os
import re
import sqlite3
import time
from datetime import datetime
from pathlib import Path
from typing import Any

DATA_DIR = Path(os.environ.get("DATA_DIR", Path(__file__).resolve().parent.parent / ".stack-data"))
UPLOADS_DIR = DATA_DIR / "uploads"
TRANSCRIPTS_DIR = DATA_DIR / "transcripts"
DB_PATH = DATA_DIR / "tania.db"

FORBIDDEN_SQL = re.compile(
    r"\b(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|REPLACE|ATTACH|DETACH|PRAGMA|VACUUM|REINDEX|BEGIN|COMMIT|ROLLBACK)\b",
    re.IGNORECASE,
)


def ensure_dirs() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    TRANSCRIPTS_DIR.mkdir(parents=True, exist_ok=True)


def get_conn() -> sqlite3.Connection:
    ensure_dirs()
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    conn = get_conn()
    cur = conn.cursor()

    cur.executescript(
        """
        CREATE TABLE IF NOT EXISTS documents (
            id TEXT PRIMARY KEY,
            org_id TEXT NOT NULL,
            name TEXT NOT NULL,
            meta TEXT NOT NULL,
            doc_type TEXT NOT NULL,
            pages INTEGER DEFAULT 1,
            confidence TEXT DEFAULT '99.4%',
            summary TEXT NOT NULL,
            raw_text TEXT NOT NULL,
            masked_text TEXT NOT NULL,
            masked_entities_json TEXT NOT NULL,
            file_path TEXT,
            created_at REAL NOT NULL
        );

        CREATE TABLE IF NOT EXISTS chunks (
            id TEXT PRIMARY KEY,
            doc_id TEXT NOT NULL,
            org_id TEXT NOT NULL,
            doc_name TEXT NOT NULL,
            chunk_index INTEGER NOT NULL,
            content TEXT NOT NULL,
            embedding_json TEXT
        );

        CREATE TABLE IF NOT EXISTS invoices (
            id TEXT PRIMARY KEY,
            org_id TEXT NOT NULL,
            vendor TEXT NOT NULL,
            dept TEXT NOT NULL,
            dept_full TEXT NOT NULL,
            date TEXT NOT NULL,
            net REAL NOT NULL,
            vat_rate REAL NOT NULL,
            expected_vat_rate REAL NOT NULL,
            vat REAL NOT NULL,
            expected_vat REAL NOT NULL,
            amount REAL NOT NULL,
            revised_amount REAL NOT NULL,
            variance REAL NOT NULL,
            status TEXT NOT NULL,
            file TEXT NOT NULL,
            ocr_conf TEXT NOT NULL,
            review_note TEXT NOT NULL,
            created_at REAL NOT NULL
        );

        CREATE TABLE IF NOT EXISTS audit_logs (
            id TEXT PRIMARY KEY,
            org_id TEXT NOT NULL,
            time TEXT NOT NULL,
            actor TEXT NOT NULL,
            extension TEXT NOT NULL,
            action TEXT NOT NULL,
            sql_query TEXT,
            masked_count INTEGER DEFAULT 0,
            created_at REAL NOT NULL
        );

        CREATE TABLE IF NOT EXISTS recordings (
            id TEXT PRIMARY KEY,
            org_id TEXT NOT NULL,
            langs TEXT NOT NULL,
            status TEXT NOT NULL,
            title TEXT NOT NULL,
            duration TEXT NOT NULL,
            duration_sec INTEGER NOT NULL,
            speakers TEXT NOT NULL,
            date_label TEXT NOT NULL,
            masked_count INTEGER DEFAULT 0,
            actions_json TEXT NOT NULL,
            turns_json TEXT NOT NULL,
            file_path TEXT,
            created_at REAL NOT NULL
        );
        """
    )

    # Seed realistic Macedonian demo workspace if empty
    count = cur.execute("SELECT COUNT(*) FROM invoices").fetchone()[0]
    if count == 0:
        _seed_initial_data(cur)

    conn.commit()
    conn.close()


def _seed_initial_data(cur: sqlite3.Cursor) -> None:
    now = time.time()
    org = "makedonija-holding"

    seed_docs = [
        (
            "inv-0418",
            org,
            "INV-2026-0418.pdf",
            "1.8 MB · OCR",
            "ocr-pdf",
            2,
            "99.4%",
            "Pelister Cloud DOOEL invoice for dedicated compute & PostgreSQL HA cluster. AI Review Flag: Line 4 billed at 18% VAT (37,891 MKD) vs 5% preferential rate (10,525 MKD) under DDV-Art.30.",
            "ИЗДАВАЧ: Пелистер Клауд ДООЕЛ Скопје · ЕДБ: [TAX_ID_01]\nСМЕТКА: [IBAN_04] · Фактура бр. INV-0418 · 10.12.2026\nОсновица (Наменски кластер + PostgreSQL HA): 210,509 MKD\nДДВ 18% (стандардна стапка): 37,891 MKD\nВКУПНО ЗА НАПЛАТА: 248,400 MKD",
            "ИЗДАВАЧ: [ORG_01] [LOC_01] · ЕДБ: [TAX_ID_01]\nСМЕТКА: [IBAN_04] · Фактура бр. INV-0418 · 10.12.2026\nОсновица (Наменски кластер + PostgreSQL HA): 210,509 MKD\nДДВ 18% (стандардна стапка): 37,891 MKD\nВКУПНО ЗА НАПЛАТА: 248,400 MKD",
            json.dumps(["[TAX_ID_01]", "[IBAN_04]"]),
            None,
            now - 3600,
        ),
        (
            "supplier-ledger",
            org,
            "Supplier_Ledger_2026.csv",
            "142 rows · MKD",
            "csv",
            1,
            "100%",
            "Q4 2026 Skopje supplier payables ledger across 4 departments (Cloud & Infrastructure, Logistics & Fleet, Legal & Advisory, Energy & Facilities).",
            "invoice_id,vendor,dept,date,net_mkd,vat_rate,vat_mkd,total_mkd,status\nINV-0418,Pelister Cloud DOOEL,CLOUD,2026-12-10,210509,18%,37891,248400,Review Flag\nINV-0417,Vardar Logistics AD,LOGIS,2026-12-08,97627,18%,17573,115200,Verified\nINV-0416,Ohrid Legal Partners,LEGAL,2026-12-05,77966,18%,14034,92000,Verified\nINV-0415,Bitola Energy DOO,UTIL,2026-12-02,54958,18%,9892,64850,Verified",
            "invoice_id,vendor,dept,date,net_mkd,vat_rate,vat_mkd,total_mkd,status\nINV-0418,Pelister Cloud DOOEL,CLOUD,2026-12-10,210509,18%,37891,248400,Review Flag\nINV-0417,Vardar Logistics AD,LOGIS,2026-12-08,97627,18%,17573,115200,Verified\nINV-0416,Ohrid Legal Partners,LEGAL,2026-12-05,77966,18%,14034,92000,Verified\nINV-0415,Bitola Energy DOO,UTIL,2026-12-02,54958,18%,9892,64850,Verified",
            json.dumps(["[TAX_ID_01]", "[IBAN_04]"]),
            None,
            now - 3500,
        ),
        (
            "ddv-schedule",
            org,
            "DDV_Tax_Schedule_MK.xlsx",
            "18% / 5% rules",
            "xlsx",
            1,
            "100%",
            "Reference Macedonian VAT (ДДВ) schedule for internal review checks (verify final filings with a licensed accountant).",
            "R12 | DDV-Art.28 | General commercial consulting & legal services | 18%\nR13 | DDV-Art.29 | Domestic freight & fleet logistics | 18%\nR14 | DDV-Art.30 | Dedicated IT infrastructure & qualifying software services | 5%\nR15 | DDV-Art.31 | Commercial electricity & municipal facilities | 18%",
            "R12 | DDV-Art.28 | General commercial consulting & legal services | 18%\nR13 | DDV-Art.29 | Domestic freight & fleet logistics | 18%\nR14 | DDV-Art.30 | Dedicated IT infrastructure & qualifying software services | 5%\nR15 | DDV-Art.31 | Commercial electricity & municipal facilities | 18%",
            json.dumps([]),
            None,
            now - 3400,
        ),
        (
            "pelister-sla",
            org,
            "Pelister_Cloud_SLA.pdf",
            "Indexed · 12p",
            "pdf",
            12,
            "99.8%",
            "Master SLA governing Pelister Cloud DOOEL dedicated compute and PostgreSQL HA cluster (§4.1–4.4).",
            "§4.1 Dedicated bare-metal compute nodes hosted in Skopje Tier-III DC.\n§4.2 Managed PostgreSQL HA cluster with synchronous local replication.\n§4.4 Billing classification: Qualifying IT Infrastructure Services (reference DDV-Art.30).",
            "§4.1 Dedicated bare-metal compute nodes hosted in Skopje Tier-III DC.\n§4.2 Managed PostgreSQL HA cluster with synchronous local replication.\n§4.4 Billing classification: Qualifying IT Infrastructure Services (reference DDV-Art.30).",
            json.dumps(["[EMAIL_01]"]),
            None,
            now - 3300,
        ),
    ]
    cur.executemany(
        """
        INSERT INTO documents
        (id, org_id, name, meta, doc_type, pages, confidence, summary, raw_text, masked_text, masked_entities_json, file_path, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        seed_docs,
    )

    for doc in seed_docs:
        doc_id, org_id, name, _, _, _, _, summary, _, masked_text, _, _, _ = doc
        cur.execute(
            """
            INSERT INTO chunks (id, doc_id, org_id, doc_name, chunk_index, content, embedding_json)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (f"{doc_id}-c0", doc_id, org_id, name, 0, f"{summary}\n{masked_text}", None),
        )

    seed_invoices = [
        (
            "INV-0418",
            org,
            "Pelister Cloud DOOEL",
            "CLOUD",
            "Cloud & Infrastructure",
            "10 Dec 2026",
            210509,
            18,
            5,
            37891,
            10525,
            248400,
            221034,
            27366,
            "VAT Mismatch",
            "INV-2026-0418.pdf",
            "99.4%",
            "AI Review Flag: Line 4 extracted 18% VAT (37,891 MKD) vs 5% reference (10,525 MKD) under DDV-Art.30. Confirm with accountant.",
            now - 3000,
        ),
        (
            "INV-0417",
            org,
            "Vardar Logistics AD",
            "LOGIS",
            "Logistics & Fleet",
            "08 Dec 2026",
            97627,
            18,
            18,
            17573,
            17573,
            115200,
            115200,
            0,
            "Verified",
            "Supplier_Ledger_2026.csv",
            "99.7%",
            "18% standard rate matches reference schedule.",
            now - 2900,
        ),
        (
            "INV-0416",
            org,
            "Ohrid Legal Partners",
            "LEGAL",
            "Legal & Advisory",
            "05 Dec 2026",
            77966,
            18,
            18,
            14034,
            14034,
            92000,
            92000,
            0,
            "Verified",
            "Supplier_Ledger_2026.csv",
            "99.2%",
            "18% standard rate matches reference schedule.",
            now - 2800,
        ),
        (
            "INV-0415",
            org,
            "Bitola Energy DOO",
            "UTIL",
            "Energy & Facilities",
            "02 Dec 2026",
            54958,
            18,
            18,
            9892,
            9892,
            64850,
            64850,
            0,
            "Verified",
            "Supplier_Ledger_2026.csv",
            "99.5%",
            "18% standard rate matches reference schedule.",
            now - 2700,
        ),
    ]
    cur.executemany(
        """
        INSERT INTO invoices
        (id, org_id, vendor, dept, dept_full, date, net, vat_rate, expected_vat_rate, vat, expected_vat, amount, revised_amount, variance, status, file, ocr_conf, review_note, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        seed_invoices,
    )

    cur.executemany(
        """
        INSERT INTO audit_logs (id, org_id, time, actor, extension, action, sql_query, masked_count, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        [
            (
                "aud-2",
                org,
                "12:28",
                "Elena Kitanovska",
                "Audit",
                "Indexed 142 Q4 supplier records; gliner-ner masked [TAX_ID_01], [IBAN_04] before inference",
                "SELECT id, vendor, amount, vat_rate, expected_vat_rate, variance FROM invoices WHERE status != 'Verified';",
                4,
                now - 2400,
            ),
            (
                "aud-3",
                org,
                "12:12",
                "Elena Kitanovska",
                "Transcribe",
                "Saved REC-084 transcript with LLM role attribution and 3 PII tokens masked",
                None,
                3,
                now - 2500,
            ),
        ],
    )

    rec_turns = [
        {
            "id": "t1",
            "speaker": "Elena Kitanovska",
            "role": "Controller · Makedonija Holding AD",
            "time": "00:12",
            "sec": 12,
            "keyDecision": False,
            "text": "Thanks for joining, Marko. We ran our Q4 supplier reconciliation for INV-0418 totaling 248,400 MKD. Our schedule flagged the 18% VAT line against DDV-Art.30.",
        },
        {
            "id": "t2",
            "speaker": "Marko Petrovski",
            "role": "Supplier · Pelister Cloud DOOEL",
            "time": "01:48",
            "sec": 108,
            "keyDecision": False,
            "text": "Confirmed on our end—dedicated compute and PostgreSQL HA under SLA §4.1–4.4 qualify for the 5% rate. Please use our masked registry [TAX_ID_01] and [IBAN_04] on the revised credit memo.",
        },
        {
            "id": "t3",
            "speaker": "Elena Kitanovska",
            "role": "Controller",
            "time": "06:14",
            "sec": 374,
            "keyDecision": True,
            "text": "Agreed. I will review Revision v2 in Audit for 221,034 MKD—a 27,366 MKD reduction—with our licensed accountant.",
        },
    ]
    rec_actions = [
        {
            "id": "act-1",
            "label": "Review INV-0418 Revision v2 (-27,366 MKD)",
            "targetLabel": "Audit",
            "targetExt": "audit",
        }
    ]
    seed_txt = TRANSCRIPTS_DIR / "REC-084.txt"
    seed_txt.write_text(
        "\n".join(f"[{t['time']}] {t['speaker']} ({t['role']}): {t['text']}" for t in rec_turns),
        encoding="utf-8",
    )
    cur.execute(
        """
        INSERT INTO recordings
        (id, org_id, langs, status, title, duration, duration_sec, speakers, date_label, masked_count, actions_json, turns_json, file_path, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            "REC-084",
            org,
            "MK / EN",
            "Transcribed",
            "Q4 VAT Reconciliation Call — Pelister Cloud",
            "14:22",
            862,
            "2 speakers",
            "Today, 12:10",
            3,
            json.dumps(rec_actions),
            json.dumps(rec_turns),
            str(seed_txt),
            now - 2600,
        ),
    )


def add_audit_log(
    org_id: str,
    actor: str,
    extension: str,
    action: str,
    sql_query: str | None = None,
    masked_count: int = 0,
) -> dict[str, Any]:
    now = datetime.now()
    entry = {
        "id": f"aud-{int(time.time() * 1000)}",
        "org_id": org_id,
        "time": now.strftime("%H:%M"),
        "actor": actor,
        "extension": extension,
        "action": action,
        "sql": sql_query,
        "masked_count": masked_count,
    }
    conn = get_conn()
    conn.execute(
        """
        INSERT INTO audit_logs (id, org_id, time, actor, extension, action, sql_query, masked_count, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            entry["id"],
            org_id,
            entry["time"],
            actor,
            extension,
            action,
            sql_query,
            masked_count,
            time.time(),
        ),
    )
    conn.commit()
    conn.close()
    return entry


def cosine_similarity(a: list[float], b: list[float]) -> float:
    if not a or not b or len(a) != len(b):
        return 0.0
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    if na == 0.0 or nb == 0.0:
        return 0.0
    return dot / (na * nb)


def run_readonly_sql(sql: str) -> dict[str, Any]:
    """Strictly allow single SELECT queries on a read-only SQLite connection."""
    cleaned = sql.strip().rstrip(";").strip()
    if not cleaned.lower().startswith("select"):
        raise ValueError("Only SELECT queries are permitted.")
    if ";" in cleaned or "--" in cleaned or "/*" in cleaned or FORBIDDEN_SQL.search(cleaned):
        raise ValueError("Unsafe SQL construct blocked by read-only guard.")

    ro_uri = f"file:{DB_PATH}?mode=ro"
    conn = sqlite3.connect(ro_uri, uri=True, timeout=3.0)
    conn.row_factory = sqlite3.Row
    try:
        cur = conn.execute(cleaned)
        rows = [dict(r) for r in cur.fetchmany(50)]
        cols = [d[0] for d in cur.description] if cur.description else []
        return {"columns": cols, "rows": rows, "row_count": len(rows)}
    finally:
        conn.close()


def serialize_workspace_state(org_id: str) -> dict[str, Any]:
    conn = get_conn()
    inv_rows = [
        dict(r)
        for r in conn.execute(
            "SELECT * FROM invoices WHERE org_id = ? ORDER BY created_at DESC", (org_id,)
        ).fetchall()
    ]
    doc_rows = [
        dict(r)
        for r in conn.execute(
            "SELECT * FROM documents WHERE org_id = ? ORDER BY created_at DESC", (org_id,)
        ).fetchall()
    ]
    log_rows = [
        dict(r)
        for r in conn.execute(
            "SELECT * FROM audit_logs WHERE org_id = ? ORDER BY created_at DESC LIMIT 40", (org_id,)
        ).fetchall()
    ]
    rec_rows = [
        dict(r)
        for r in conn.execute(
            "SELECT * FROM recordings WHERE org_id = ? ORDER BY created_at DESC", (org_id,)
        ).fetchall()
    ]
    conn.close()

    # Format documents for frontend
    documents = []
    for d in doc_rows:
        masked_lines = [
            {
                "line": f"{idx + 1:02d}",
                "text": line,
                "status": "flag"
                if ("18%" in line and "INV-0418" in d["raw_text"]) or "MISMATCH" in line.upper()
                else "masked"
                if "[" in line and "]" in line
                else "ok",
            }
            for idx, line in enumerate(d["masked_text"].splitlines()[:30])
            if line.strip()
        ]
        documents.append(
            {
                "id": d["id"],
                "name": d["name"],
                "meta": d["meta"],
                "type": d["doc_type"],
                "pages": d["pages"],
                "confidence": d["confidence"],
                "summary": d["summary"],
                "maskedEntities": json.loads(d["masked_entities_json"] or "[]"),
                "rawLines": masked_lines,
                "hasDownload": True,
            }
        )

    # Format invoices & compute live aggregated KPIs
    invoices = []
    extra_spend_delta = 0.0
    inv0418_revised = False
    open_flags = 0
    pending_audit_total = 0.0
    extra_dept_spend = {"CLOUD": 0.0, "LOGIS": 0.0, "LEGAL": 0.0, "UTIL": 0.0}
    seed_ids = {"INV-0418", "INV-0417", "INV-0416", "INV-0415"}

    for inv in inv_rows:
        is_flag = inv["status"] != "Verified"
        eff_amount = inv["amount"] if is_flag else inv["revised_amount"]
        if inv["id"] == "INV-0418" and not is_flag:
            inv0418_revised = True
        if is_flag:
            open_flags += 1
            pending_audit_total += inv["amount"]
        if inv["id"] not in seed_ids:
            extra_spend_delta += eff_amount
            dept_key = inv["dept"] if inv["dept"] in extra_dept_spend else "CLOUD"
            extra_dept_spend[dept_key] += eff_amount

        invoices.append(
            {
                "id": inv["id"],
                "vendor": inv["vendor"],
                "dept": inv["dept"],
                "deptFull": inv["dept_full"],
                "date": inv["date"],
                "net": inv["net"],
                "vatRate": inv["vat_rate"],
                "expectedVatRate": inv["expected_vat_rate"],
                "vat": inv["vat"],
                "expectedVat": inv["expected_vat"],
                "amount": inv["amount"],
                "revisedAmount": inv["revised_amount"],
                "variance": inv["variance"],
                "status": inv["status"],
                "file": inv["file"],
                "ocrConf": inv["ocr_conf"],
                "reviewNote": inv["review_note"],
            }
        )

    # Compute executive metrics dynamically from baseline Q4 + SQLite updates
    base_spend = (1482900 - 27366) if inv0418_revised else 1482900
    operating_spend = round(base_spend + extra_spend_delta)
    gross_revenue = 4820000
    base_profit = (1940500 + 27366) if inv0418_revised else 1940500
    net_profit = round(base_profit - extra_spend_delta)
    reconciled_vat = round(((214320 - 27366) if inv0418_revised else 214320) + extra_spend_delta * 0.15)
    total_docs_count = 138 + len(invoices)

    cloud_spend = round(((612400 - 27366) if inv0418_revised else 612400) + extra_dept_spend["CLOUD"])
    logis_spend = round(418200 + extra_dept_spend["LOGIS"])
    legal_spend = round(268000 + extra_dept_spend["LEGAL"])
    util_spend = round(184300 + extra_dept_spend["UTIL"])

    recordings = [
        {
            "id": r["id"],
            "langs": r["langs"],
            "status": r["status"],
            "title": r["title"],
            "duration": r["duration"],
            "durationSec": r["duration_sec"],
            "initialSec": 0,
            "speakers": r["speakers"],
            "dateLabel": r["date_label"],
            "maskedCount": r["masked_count"],
            "actions": json.loads(r["actions_json"] or "[]"),
            "turns": json.loads(r["turns_json"] or "[]"),
            "savedFile": Path(r["file_path"]).name if r["file_path"] else None,
        }
        for r in rec_rows
    ]

    audit_logs = [
        {
            "id": l["id"],
            "time": l["time"],
            "actor": l["actor"],
            "extension": l["extension"],
            "action": l["action"],
            "sql": l["sql_query"],
            "maskedCount": l["masked_count"],
        }
        for l in log_rows
    ]

    return {
        "orgId": org_id,
        "documents": documents,
        "invoices": invoices,
        "auditLogs": audit_logs,
        "recordings": recordings,
        "metrics": {
            "grossRevenue": gross_revenue,
            "operatingSpend": operating_spend,
            "netProfit": net_profit,
            "operatingMargin": round((net_profit / gross_revenue) * 100, 1),
            "reconciledVat": reconciled_vat,
            "openFlags": open_flags,
            "pendingAudit": round(pending_audit_total),
            "totalInvoicesCount": total_docs_count,
            "inv0418Revised": inv0418_revised,
            "categories": {
                "CLOUD": cloud_spend,
                "LOGIS": logis_spend,
                "LEGAL": legal_spend,
                "UTIL": util_spend,
            },
        },
    }
