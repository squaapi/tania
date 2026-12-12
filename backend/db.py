import json
import math
import os
import re
import sqlite3
import time
import uuid
from datetime import datetime
from pathlib import Path
from typing import Any

DATA_DIR = Path(os.environ.get("DATA_DIR", Path(__file__).resolve().parent.parent / ".stack-data"))
UPLOADS_DIR = DATA_DIR / "uploads"
TRANSCRIPTS_DIR = DATA_DIR / "transcripts"
DB_PATH = DATA_DIR / "tania.db"

FORBIDDEN_SQL = re.compile(
    r"\b(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|REPLACE|ATTACH|DETACH|PRAGMA|VACUUM|REINDEX|BEGIN|COMMIT|ROLLBACK|WITH)\b",
    re.IGNORECASE,
)

# Prevent cross-table access to raw unmasked documents, members, or sqlite metadata
FORBIDDEN_TABLES = re.compile(
    r"\b(documents|chunks|members|organizations|audit_logs|chat_messages|recordings|schema_migrations|sqlite_master|sqlite_schema|sqlite_temp_master)\b",
    re.IGNORECASE,
)

DEPT_LABELS = {
    "CLOUD": "ИТ и Облак",
    "LOGIS": "Логистика и Возен парк",
    "LEGAL": "Правни и Советодавни",
    "UTIL": "Енергија и Режии",
    "OTHER": "Останато",
}


def ensure_dirs() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    TRANSCRIPTS_DIR.mkdir(parents=True, exist_ok=True)


def get_conn() -> sqlite3.Connection:
    ensure_dirs()
    conn = sqlite3.connect(DB_PATH, timeout=10.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA busy_timeout=5000;")
    return conn


def init_db() -> None:
    conn = get_conn()
    cur = conn.cursor()

    cur.executescript(
        """
        CREATE TABLE IF NOT EXISTS schema_migrations (
            id TEXT PRIMARY KEY,
            applied_at REAL NOT NULL
        );

        CREATE TABLE IF NOT EXISTS organizations (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            subtitle TEXT NOT NULL,
            region TEXT NOT NULL DEFAULT 'МК-СКП',
            enabled_extensions_json TEXT NOT NULL,
            widget_connected INTEGER NOT NULL DEFAULT 0,
            site_domain TEXT NOT NULL DEFAULT '',
            created_at REAL NOT NULL
        );

        CREATE TABLE IF NOT EXISTS members (
            id TEXT PRIMARY KEY,
            org_id TEXT NOT NULL,
            initials TEXT NOT NULL,
            name TEXT NOT NULL,
            role TEXT NOT NULL,
            region TEXT NOT NULL DEFAULT 'МК-СКП',
            created_at REAL NOT NULL
        );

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
            file_hash TEXT,
            verification_json TEXT,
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
            verification_json TEXT,
            created_at REAL NOT NULL
        );

        CREATE TABLE IF NOT EXISTS audit_threads (
            id TEXT PRIMARY KEY,
            org_id TEXT NOT NULL,
            title TEXT NOT NULL,
            created_at REAL NOT NULL,
            updated_at REAL NOT NULL
        );

        CREATE TABLE IF NOT EXISTS chat_messages (
            id TEXT PRIMARY KEY,
            org_id TEXT NOT NULL,
            thread_id TEXT,
            role TEXT NOT NULL,
            author TEXT NOT NULL,
            time TEXT NOT NULL,
            text TEXT NOT NULL,
            sql_query TEXT,
            sql_result_json TEXT,
            citations_json TEXT NOT NULL,
            masked_count INTEGER DEFAULT 0,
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
            audio_path TEXT,
            audio_gain_db REAL DEFAULT 0,
            created_at REAL NOT NULL
        );

        CREATE TABLE IF NOT EXISTS tasks (
            id TEXT PRIMARY KEY,
            org_id TEXT NOT NULL,
            title TEXT NOT NULL,
            notes TEXT NOT NULL DEFAULT '',
            assignee TEXT NOT NULL DEFAULT 'Администратор',
            priority TEXT NOT NULL DEFAULT 'Среден',
            status TEXT NOT NULL DEFAULT 'Отворена',
            due_date TEXT NOT NULL DEFAULT '',
            source_type TEXT NOT NULL DEFAULT 'Рачно',
            source_ref TEXT NOT NULL DEFAULT '',
            created_at REAL NOT NULL
        );
        """
    )

    migrated = cur.execute(
        "SELECT 1 FROM schema_migrations WHERE id = 'v2_purge_legacy_demo_data'"
    ).fetchone()
    if not migrated:
        legacy_doc_ids = ("inv-0418", "supplier-ledger", "ddv-schedule", "pelister-sla")
        legacy_inv_ids = ("INV-0418", "INV-0417", "INV-0416", "INV-0415")
        legacy_log_ids = ("aud-1", "aud-2", "aud-3")
        cur.execute(
            f"DELETE FROM documents WHERE id IN ({','.join('?' for _ in legacy_doc_ids)})",
            legacy_doc_ids,
        )
        cur.execute(
            f"DELETE FROM chunks WHERE doc_id IN ({','.join('?' for _ in legacy_doc_ids)})",
            legacy_doc_ids,
        )
        cur.execute(
            f"DELETE FROM invoices WHERE id IN ({','.join('?' for _ in legacy_inv_ids)})",
            legacy_inv_ids,
        )
        cur.execute(
            f"DELETE FROM audit_logs WHERE id IN ({','.join('?' for _ in legacy_log_ids)})",
            legacy_log_ids,
        )
        cur.execute("DELETE FROM recordings WHERE id = 'REC-084'")
        legacy_rec_file = TRANSCRIPTS_DIR / "REC-084.txt"
        if legacy_rec_file.exists():
            legacy_rec_file.unlink(missing_ok=True)
        cur.execute(
            "INSERT INTO schema_migrations (id, applied_at) VALUES ('v2_purge_legacy_demo_data', ?)",
            (time.time(),),
        )

    # Safe migration: add thread_id to existing chat_messages table on persistent RepoRun DB
    chat_cols = [r["name"] for r in cur.execute("PRAGMA table_info(chat_messages)").fetchall()]
    if "thread_id" not in chat_cols:
        cur.execute("ALTER TABLE chat_messages ADD COLUMN thread_id TEXT")

    org_count = cur.execute("SELECT COUNT(*) FROM organizations").fetchone()[0]
    if org_count == 0:
        now = time.time()
        cur.execute(
            """
            INSERT INTO organizations (id, name, subtitle, region, enabled_extensions_json, widget_connected, site_domain, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                "glavna-organizacija",
                "Моја Организација",
                "Работен простор · Скопје",
                "МК-СКП",
                json.dumps(["dashboard", "audit", "transcribe", "tasks"]),
                0,
                "",
                now,
            ),
        )
        cur.execute(
            """
            INSERT INTO members (id, org_id, initials, name, role, region, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                "member-1",
                "glavna-organizacija",
                "АД",
                "Администратор",
                "Сопственик на просторот",
                "МК-СКП",
                now,
            ),
        )

    # Safe schema migrations for existing SQLite databases
    doc_cols = {r["name"] for r in cur.execute("PRAGMA table_info(documents)").fetchall()}
    if "file_hash" not in doc_cols:
        cur.execute("ALTER TABLE documents ADD COLUMN file_hash TEXT")
    if "verification_json" not in doc_cols:
        cur.execute("ALTER TABLE documents ADD COLUMN verification_json TEXT")

    inv_cols = {r["name"] for r in cur.execute("PRAGMA table_info(invoices)").fetchall()}
    if "verification_json" not in inv_cols:
        cur.execute("ALTER TABLE invoices ADD COLUMN verification_json TEXT")

    rec_cols = {r["name"] for r in cur.execute("PRAGMA table_info(recordings)").fetchall()}
    if "audio_path" not in rec_cols:
        cur.execute("ALTER TABLE recordings ADD COLUMN audio_path TEXT")
    if "audio_gain_db" not in rec_cols:
        cur.execute("ALTER TABLE recordings ADD COLUMN audio_gain_db REAL DEFAULT 0")

    tasks_migrated = cur.execute(
        "SELECT 1 FROM schema_migrations WHERE id = 'v3_enable_tasks_extension'"
    ).fetchone()
    if not tasks_migrated:
        for orow in cur.execute("SELECT id, enabled_extensions_json FROM organizations").fetchall():
            exts = [e for e in json.loads(orow["enabled_extensions_json"] or "[]") if e != "customer-care"]
            for req_ext in ("dashboard", "audit", "transcribe", "tasks"):
                if req_ext not in exts:
                    exts.append(req_ext)
            cur.execute(
                "UPDATE organizations SET enabled_extensions_json = ? WHERE id = ?",
                (json.dumps(exts), orow["id"]),
            )
        cur.execute(
            "INSERT INTO schema_migrations (id, applied_at) VALUES ('v3_enable_tasks_extension', ?)",
            (time.time(),),
        )

    conn.commit()
    conn.close()


def confirm_document_verification(doc_id: str, org_id: str, actor: str = "Администратор") -> bool:
    conn = get_conn()
    row = conn.execute(
        "SELECT name, verification_json FROM documents WHERE id = ? AND org_id = ?",
        (doc_id, org_id),
    ).fetchone()
    if not row:
        conn.close()
        return False
    doc_name = row["name"]
    ver = json.loads(row["verification_json"] or "{}") if row["verification_json"] else {}
    ver["orgMatchStatus"] = "MATCH"
    ver["orgMatchLabel"] = "Потврдено од корисник"
    ver["legitimacyStatus"] = "VERIFIED"
    ver["legitimacyLabel"] = "Потврдено како легитимно"
    ver["score"] = max(int(ver.get("score") or 0), 95)
    ver["confirmedBy"] = actor
    ver["confirmedAt"] = datetime.now().strftime("%d.%m.%Y %H:%M")
    ver_json = json.dumps(ver, ensure_ascii=False)
    conn.execute("UPDATE documents SET verification_json = ? WHERE id = ? AND org_id = ?", (ver_json, doc_id, org_id))
    conn.execute("UPDATE invoices SET verification_json = ? WHERE file = ? AND org_id = ?", (ver_json, doc_name, org_id))
    conn.commit()
    conn.close()
    add_audit_log(
        org_id=org_id,
        actor=actor,
        extension="Ревизија",
        action=f"Корисникот потврди припадност кон организацијата и легитимност за {doc_name}",
    )
    return True


def list_organizations() -> list[dict[str, Any]]:
    conn = get_conn()
    rows = conn.execute("SELECT * FROM organizations ORDER BY created_at ASC").fetchall()
    conn.close()
    return [
        {
            "id": r["id"],
            "name": r["name"],
            "subtitle": r["subtitle"],
            "region": r["region"],
            "enabledExtensions": json.loads(r["enabled_extensions_json"] or '["dashboard","audit"]'),
            "widgetConnected": bool(r["widget_connected"]),
            "siteDomain": r["site_domain"],
        }
        for r in rows
    ]


def create_organization(name: str, site_domain: str = "") -> dict[str, Any]:
    slug = re.sub(r"[^a-z0-9а-шѓѕјљњќџч]+", "-", name.lower()).strip("-")
    org_id = f"org-{uuid.uuid4().hex[:8]}" if not slug else f"{slug[:24]}-{uuid.uuid4().hex[:5]}"
    now = time.time()
    conn = get_conn()
    conn.execute(
        """
        INSERT INTO organizations (id, name, subtitle, region, enabled_extensions_json, widget_connected, site_domain, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            org_id,
            name.strip(),
            "Работен простор · МК",
            "МК-СКП",
            json.dumps(["dashboard", "audit"]),
            0,
            site_domain.strip(),
            now,
        ),
    )
    conn.execute(
        """
        INSERT INTO members (id, org_id, initials, name, role, region, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        (
            f"mem-{uuid.uuid4().hex[:10]}",
            org_id,
            "АД",
            "Администратор",
            "Сопственик на просторот",
            "МК-СКП",
            now,
        ),
    )
    conn.commit()
    conn.close()
    return next(o for o in list_organizations() if o["id"] == org_id)


def update_org_extensions(org_id: str, enabled_extensions: list[str]) -> list[dict[str, Any]]:
    conn = get_conn()
    conn.execute(
        "UPDATE organizations SET enabled_extensions_json = ? WHERE id = ?",
        (json.dumps(enabled_extensions), org_id),
    )
    conn.commit()
    conn.close()
    return list_organizations()


def _norm_member_name(name: str) -> str:
    return re.sub(r"\s+", " ", str(name or "").strip()).casefold()


def add_member(org_id: str, name: str, role: str, region: str = "МК-СКП") -> dict[str, Any]:
    clean_name = re.sub(r"\s+", " ", name.strip())
    if not clean_name:
        raise ValueError("Внесете име на член.")
    conn = get_conn()
    existing = conn.execute("SELECT name FROM members WHERE org_id = ?", (org_id,)).fetchall()
    target_key = _norm_member_name(clean_name)
    if any(_norm_member_name(r["name"]) == target_key for r in existing):
        conn.close()
        raise ValueError(f"Член со името „{clean_name}“ веќе постои во оваа организација.")
    parts = [p for p in clean_name.split() if p]
    initials = "".join(p[0].upper() for p in parts[:2]) or "ЧЛ"
    mem_id = f"mem-{uuid.uuid4().hex[:10]}"
    clean_role = role.strip() or "Член на тимот"
    clean_region = region.strip() or "МК-СКП"
    conn.execute(
        """
        INSERT INTO members (id, org_id, initials, name, role, region, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        (mem_id, org_id, initials, clean_name, clean_role, clean_region, time.time()),
    )
    conn.commit()
    conn.close()
    return {
        "id": mem_id,
        "orgId": org_id,
        "initials": initials,
        "name": clean_name,
        "role": clean_role,
        "region": clean_region,
    }


def update_member(member_id: str, org_id: str, name: str, role: str, region: str = "МК-СКП") -> dict[str, Any]:
    clean_name = re.sub(r"\s+", " ", name.strip())
    if not clean_name:
        raise ValueError("Внесете име на член.")
    conn = get_conn()
    cur_row = conn.execute(
        "SELECT id FROM members WHERE id = ? AND org_id = ?",
        (member_id, org_id),
    ).fetchone()
    if not cur_row:
        conn.close()
        raise LookupError("Членот не е пронајден.")
    others = conn.execute(
        "SELECT id, name FROM members WHERE org_id = ? AND id != ?",
        (org_id, member_id),
    ).fetchall()
    target_key = _norm_member_name(clean_name)
    if any(_norm_member_name(r["name"]) == target_key for r in others):
        conn.close()
        raise ValueError(f"Член со името „{clean_name}“ веќе постои во оваа организација.")
    parts = [p for p in clean_name.split() if p]
    initials = "".join(p[0].upper() for p in parts[:2]) or "ЧЛ"
    clean_role = role.strip() or "Член на тимот"
    clean_region = region.strip() or "МК-СКП"
    conn.execute(
        """
        UPDATE members SET initials = ?, name = ?, role = ?, region = ?
        WHERE id = ? AND org_id = ?
        """,
        (initials, clean_name, clean_role, clean_region, member_id, org_id),
    )
    conn.commit()
    conn.close()
    return {
        "id": member_id,
        "orgId": org_id,
        "initials": initials,
        "name": clean_name,
        "role": clean_role,
        "region": clean_region,
    }


def create_task(
    org_id: str,
    title: str,
    notes: str = "",
    assignee: str = "Администратор",
    priority: str = "Среден",
    due_date: str = "",
    source_type: str = "Рачно",
    source_ref: str = "",
) -> dict[str, Any]:
    clean_title = title.strip()
    if not clean_title:
        raise ValueError("Внесете наслов на задачата.")
    tid = f"zad-{uuid.uuid4().hex[:8]}"
    now = time.time()
    p_val = priority if priority in ("Висок", "Среден", "Низок") else "Среден"
    conn = get_conn()
    conn.execute(
        """
        INSERT INTO tasks (id, org_id, title, notes, assignee, priority, status, due_date, source_type, source_ref, created_at)
        VALUES (?, ?, ?, ?, ?, ?, 'Отворена', ?, ?, ?, ?)
        """,
        (tid, org_id, clean_title, notes.strip(), assignee.strip() or "Администратор", p_val, due_date.strip(), source_type, source_ref, now),
    )
    conn.commit()
    conn.close()
    return {
        "id": tid,
        "title": clean_title,
        "notes": notes.strip(),
        "assignee": assignee.strip() or "Администратор",
        "priority": p_val,
        "status": "Отворена",
        "dueDate": due_date.strip(),
        "sourceType": source_type,
        "sourceRef": source_ref,
    }


def update_task(
    task_id: str,
    org_id: str,
    status: str | None = None,
    priority: str | None = None,
    assignee: str | None = None,
    due_date: str | None = None,
    title: str | None = None,
) -> bool:
    conn = get_conn()
    row = conn.execute("SELECT * FROM tasks WHERE id = ? AND org_id = ?", (task_id, org_id)).fetchone()
    if not row:
        conn.close()
        return False
    next_status = status if status in ("Отворена", "Во тек", "Завршена") else row["status"]
    next_priority = priority if priority in ("Висок", "Среден", "Низок") else row["priority"]
    next_assignee = assignee.strip() if isinstance(assignee, str) and assignee.strip() else row["assignee"]
    next_due = due_date.strip() if isinstance(due_date, str) else row["due_date"]
    next_title = title.strip() if isinstance(title, str) and title.strip() else row["title"]
    conn.execute(
        """
        UPDATE tasks SET title = ?, status = ?, priority = ?, assignee = ?, due_date = ?
        WHERE id = ? AND org_id = ?
        """,
        (next_title, next_status, next_priority, next_assignee, next_due, task_id, org_id),
    )
    conn.commit()
    conn.close()
    return True


def delete_task(task_id: str, org_id: str) -> str | None:
    conn = get_conn()
    row = conn.execute("SELECT title FROM tasks WHERE id = ? AND org_id = ?", (task_id, org_id)).fetchone()
    if not row:
        conn.close()
        return None
    conn.execute("DELETE FROM tasks WHERE id = ? AND org_id = ?", (task_id, org_id))
    conn.commit()
    conn.close()
    return str(row["title"])


def sync_flagged_invoices_to_tasks(org_id: str, assignee: str = "Администратор") -> int:
    conn = get_conn()
    flagged = conn.execute(
        "SELECT id, vendor, variance, review_note FROM invoices WHERE org_id = ? AND status != 'Потврдено'",
        (org_id,),
    ).fetchall()
    existing_refs = {
        r["source_ref"]
        for r in conn.execute(
            "SELECT source_ref FROM tasks WHERE org_id = ? AND source_type = 'Ревизија'", (org_id,)
        ).fetchall()
    }
    added = 0
    now = time.time()
    for inv in flagged:
        if inv["id"] in existing_refs:
            continue
        tid = f"zad-{uuid.uuid4().hex[:8]}"
        t_title = f"Провери ДДВ за {inv['id']} ({inv['vendor']})"
        conn.execute(
            """
            INSERT INTO tasks (id, org_id, title, notes, assignee, priority, status, due_date, source_type, source_ref, created_at)
            VALUES (?, ?, ?, ?, ?, 'Висок', 'Отворена', '', 'Ревизија', ?, ?)
            """,
            (tid, org_id, t_title, inv["review_note"] or "", assignee, inv["id"], now + added),
        )
        added += 1
    conn.commit()
    conn.close()
    return added


def delete_organization(org_id: str) -> tuple[bool, str]:
    conn = get_conn()
    count = conn.execute("SELECT COUNT(*) FROM organizations").fetchone()[0]
    if count <= 1:
        conn.close()
        return False, "Мора да постои барем една организација."
    row = conn.execute("SELECT name FROM organizations WHERE id = ?", (org_id,)).fetchone()
    if not row:
        conn.close()
        return False, "Организацијата не е пронајдена."
    org_name = str(row["name"])
    for doc in conn.execute("SELECT file_path FROM documents WHERE org_id = ?", (org_id,)).fetchall():
        if doc["file_path"]:
            Path(doc["file_path"]).unlink(missing_ok=True)
    for rec in conn.execute("SELECT file_path FROM recordings WHERE org_id = ?", (org_id,)).fetchall():
        if rec["file_path"]:
            Path(rec["file_path"]).unlink(missing_ok=True)
    for tbl in ("chunks", "documents", "invoices", "chat_messages", "audit_threads", "audit_logs", "recordings", "tasks", "members"):
        conn.execute(f"DELETE FROM {tbl} WHERE org_id = ?", (org_id,))
    conn.execute("DELETE FROM organizations WHERE id = ?", (org_id,))
    conn.commit()
    conn.close()
    return True, org_name


def delete_member(member_id: str, org_id: str) -> tuple[bool, str]:
    conn = get_conn()
    count = conn.execute("SELECT COUNT(*) FROM members WHERE org_id = ?", (org_id,)).fetchone()[0]
    if count <= 1:
        conn.close()
        return False, "Организацијата мора да има барем еден член."
    row = conn.execute(
        "SELECT name FROM members WHERE id = ? AND org_id = ?", (member_id, org_id)
    ).fetchone()
    if not row:
        conn.close()
        return False, "Членот не е пронајден."
    member_name = str(row["name"])
    conn.execute("DELETE FROM members WHERE id = ? AND org_id = ?", (member_id, org_id))
    conn.commit()
    conn.close()
    return True, member_name


def delete_recording(rec_id: str, org_id: str) -> str | None:
    conn = get_conn()
    row = conn.execute(
        "SELECT title, file_path, audio_path FROM recordings WHERE id = ? AND org_id = ?", (rec_id, org_id)
    ).fetchone()
    if not row:
        conn.close()
        return None
    if row["file_path"]:
        Path(row["file_path"]).unlink(missing_ok=True)
    if row["audio_path"]:
        Path(row["audio_path"]).unlink(missing_ok=True)
    conn.execute("DELETE FROM recordings WHERE id = ? AND org_id = ?", (rec_id, org_id))
    conn.commit()
    conn.close()
    return str(row["title"])


def toggle_recording_action(rec_id: str, action_id: str, org_id: str) -> bool:
    conn = get_conn()
    row = conn.execute(
        "SELECT actions_json FROM recordings WHERE id = ? AND org_id = ?", (rec_id, org_id)
    ).fetchone()
    if not row:
        conn.close()
        return False
    actions = json.loads(row["actions_json"] or "[]")
    found = False
    for a in actions:
        if a.get("id") == action_id:
            a["done"] = not bool(a.get("done", False))
            found = True
            break
    if found:
        conn.execute(
            "UPDATE recordings SET actions_json = ? WHERE id = ? AND org_id = ?",
            (json.dumps(actions), rec_id, org_id),
        )
        conn.commit()
    conn.close()
    return found


def delete_document(
    doc_id: str,
    org_id: str,
    delete_invoices: bool = False,
    clear_org_description: bool = False,
) -> tuple[str | None, int]:
    conn = get_conn()
    row = conn.execute(
        "SELECT name, file_path FROM documents WHERE id = ? AND org_id = ?", (doc_id, org_id)
    ).fetchone()
    if not row:
        conn.close()
        return None, 0
    doc_name = str(row["name"])
    if row["file_path"]:
        Path(row["file_path"]).unlink(missing_ok=True)
    conn.execute("DELETE FROM chunks WHERE doc_id = ? AND org_id = ?", (doc_id, org_id))
    conn.execute("DELETE FROM documents WHERE id = ? AND org_id = ?", (doc_id, org_id))

    deleted_inv_count = 0
    if delete_invoices:
        cur = conn.execute("DELETE FROM invoices WHERE org_id = ? AND file = ?", (org_id, doc_name))
        deleted_inv_count = cur.rowcount

    if clear_org_description:
        conn.execute("UPDATE organizations SET subtitle = '', site_domain = '' WHERE id = ?", (org_id,))

    conn.commit()
    conn.close()
    return doc_name, deleted_inv_count


def delete_invoice(
    invoice_id: str,
    org_id: str,
    delete_document: bool = False,
    clear_org_description: bool = False,
) -> tuple[str | None, int]:
    conn = get_conn()
    row = conn.execute(
        "SELECT vendor, file FROM invoices WHERE id = ? AND org_id = ?", (invoice_id, org_id)
    ).fetchone()
    if not row:
        conn.close()
        return None, 0
    vendor = str(row["vendor"])
    file_name = str(row["file"] or "")
    conn.execute("DELETE FROM invoices WHERE id = ? AND org_id = ?", (invoice_id, org_id))

    deleted_doc_count = 0
    if delete_document and file_name:
        doc_rows = conn.execute(
            "SELECT id, file_path FROM documents WHERE org_id = ? AND name = ?", (org_id, file_name)
        ).fetchall()
        for dr in doc_rows:
            if dr["file_path"]:
                Path(dr["file_path"]).unlink(missing_ok=True)
            conn.execute("DELETE FROM chunks WHERE doc_id = ? AND org_id = ?", (dr["id"], org_id))
            conn.execute("DELETE FROM documents WHERE id = ? AND org_id = ?", (dr["id"], org_id))
            deleted_doc_count += 1

    if clear_org_description:
        conn.execute("UPDATE organizations SET subtitle = '', site_domain = '' WHERE id = ?", (org_id,))

    conn.commit()
    conn.close()
    return vendor, deleted_doc_count


def ensure_default_thread(org_id: str) -> str:
    conn = get_conn()
    row = conn.execute(
        "SELECT id FROM audit_threads WHERE org_id = ? ORDER BY updated_at DESC LIMIT 1",
        (org_id,),
    ).fetchone()
    if row:
        tid = str(row["id"])
        conn.execute(
            "UPDATE chat_messages SET thread_id = ? WHERE org_id = ? AND (thread_id IS NULL OR thread_id = '')",
            (tid, org_id),
        )
        conn.commit()
        conn.close()
        return tid
    tid = f"thr-{uuid.uuid4().hex[:10]}"
    now = time.time()
    conn.execute(
        "INSERT INTO audit_threads (id, org_id, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
        (tid, org_id, "Нова ставка", now, now),
    )
    conn.execute(
        "UPDATE chat_messages SET thread_id = ? WHERE org_id = ? AND (thread_id IS NULL OR thread_id = '')",
        (tid, org_id),
    )
    conn.commit()
    conn.close()
    return tid


def create_audit_thread(org_id: str, title: str = "Нова ставка") -> dict[str, Any]:
    tid = f"thr-{uuid.uuid4().hex[:10]}"
    now = time.time()
    clean_title = (title or "Нова ставка").strip()[:48] or "Нова ставка"
    conn = get_conn()
    conn.execute(
        "INSERT INTO audit_threads (id, org_id, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
        (tid, org_id, clean_title, now, now),
    )
    conn.commit()
    conn.close()
    return {"id": tid, "orgId": org_id, "title": clean_title, "messageCount": 0}


def delete_audit_thread(thread_id: str, org_id: str) -> bool:
    conn = get_conn()
    row = conn.execute(
        "SELECT id FROM audit_threads WHERE id = ? AND org_id = ?", (thread_id, org_id)
    ).fetchone()
    if not row:
        conn.close()
        return False
    conn.execute("DELETE FROM chat_messages WHERE thread_id = ? AND org_id = ?", (thread_id, org_id))
    conn.execute("DELETE FROM audit_threads WHERE id = ? AND org_id = ?", (thread_id, org_id))
    conn.commit()
    conn.close()
    ensure_default_thread(org_id)
    return True


def clear_chat_messages(org_id: str, thread_id: str | None = None) -> None:
    conn = get_conn()
    if thread_id:
        conn.execute("DELETE FROM chat_messages WHERE org_id = ? AND thread_id = ?", (org_id, thread_id))
        conn.execute("UPDATE audit_threads SET title = 'Нова ставка', updated_at = ? WHERE id = ?", (time.time(), thread_id))
    else:
        conn.execute("DELETE FROM chat_messages WHERE org_id = ?", (org_id,))
    conn.commit()
    conn.close()


def add_chat_message(
    org_id: str,
    role: str,
    author: str,
    text: str,
    thread_id: str | None = None,
    sql_query: str | None = None,
    sql_result: dict[str, Any] | None = None,
    citations: list[str] | None = None,
    masked_count: int = 0,
) -> dict[str, Any]:
    tid = thread_id or ensure_default_thread(org_id)
    now_dt = datetime.now()
    now_ts = time.time()
    msg_id = f"msg-{int(now_ts * 1000)}-{role[0]}"
    entry = {
        "id": msg_id,
        "threadId": tid,
        "role": role,
        "author": author,
        "time": now_dt.strftime("%H:%M"),
        "text": text,
        "sql": sql_query,
        "sqlResult": sql_result,
        "citations": citations or [],
        "maskedCount": masked_count,
    }
    conn = get_conn()
    # Ensure thread exists
    thr = conn.execute("SELECT title FROM audit_threads WHERE id = ? AND org_id = ?", (tid, org_id)).fetchone()
    if not thr:
        conn.execute(
            "INSERT INTO audit_threads (id, org_id, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
            (tid, org_id, "Нова ставка", now_ts, now_ts),
        )
        thr_title = "Нова ставка"
    else:
        thr_title = str(thr["title"])

    # Auto-title thread from the first user prompt
    if role == "user" and thr_title in ("Нова ставка", "Нова ревизија"):
        auto_title = text.strip().replace("\n", " ")[:40]
        if len(text.strip()) > 40:
            auto_title = auto_title.rstrip() + "…"
        conn.execute("UPDATE audit_threads SET title = ?, updated_at = ? WHERE id = ?", (auto_title, now_ts, tid))
    else:
        conn.execute("UPDATE audit_threads SET updated_at = ? WHERE id = ?", (now_ts, tid))

    conn.execute(
        """
        INSERT INTO chat_messages
        (id, org_id, thread_id, role, author, time, text, sql_query, sql_result_json, citations_json, masked_count, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            msg_id,
            org_id,
            tid,
            role,
            author,
            entry["time"],
            text,
            sql_query,
            json.dumps(sql_result) if sql_result is not None else None,
            json.dumps(citations or []),
            masked_count,
            now_ts,
        ),
    )
    conn.commit()
    conn.close()
    return entry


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
        "id": f"aud-{uuid.uuid4().hex[:10]}",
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


def run_readonly_sql(sql: str, org_id: str | None = None) -> dict[str, Any]:
    """Strictly allow single SELECT queries scoped exclusively to the active org's invoices."""
    cleaned = sql.strip().rstrip(";").strip()
    if not cleaned.lower().startswith("select"):
        raise ValueError("Дозволени се само SELECT прашања.")
    if ";" in cleaned or "--" in cleaned or "/*" in cleaned or FORBIDDEN_SQL.search(cleaned):
        raise ValueError("Небезбедна SQL команда блокирана од заштитата.")
    if FORBIDDEN_TABLES.search(cleaned):
        raise ValueError("Пристапот до табели надвор од invoices е забранет.")

    ro_uri = f"file:{DB_PATH}?mode=ro"
    conn = sqlite3.connect(ro_uri, uri=True, timeout=3.0)
    conn.row_factory = sqlite3.Row
    try:
        if org_id:
            scoped_sql = (
                "WITH invoices AS ("
                "SELECT id, org_id, vendor, dept, dept_full, date, net, vat_rate, expected_vat_rate, "
                "vat, expected_vat, amount, revised_amount, variance, status, file "
                "FROM main.invoices WHERE org_id = ?"
                ") "
                + cleaned
            )
            cur = conn.execute(scoped_sql, (org_id,))
        else:
            cur = conn.execute(cleaned)
        rows = [dict(r) for r in cur.fetchmany(50)]
        cols = [d[0] for d in cur.description] if cur.description else []
        return {"columns": cols, "rows": rows, "row_count": len(rows)}
    finally:
        conn.close()


def _parse_date_sort_key(date_str: str) -> tuple[int, int, int, str]:
    s = (date_str or "").strip()
    m1 = re.match(r"^(\d{1,2})[./\-](\d{1,2})[./\-](\d{4})$", s)
    if m1:
        return (int(m1.group(3)), int(m1.group(2)), int(m1.group(1)), s)
    m2 = re.match(r"^(\d{4})[./\-](\d{1,2})[./\-](\d{1,2})$", s)
    if m2:
        return (int(m2.group(1)), int(m2.group(2)), int(m2.group(3)), s)
    return (9999, 12, 31, s)


def serialize_workspace_state(org_id: str) -> dict[str, Any]:
    orgs = list_organizations()
    if not any(o["id"] == org_id for o in orgs) and orgs:
        org_id = orgs[0]["id"]

    default_tid = ensure_default_thread(org_id)

    conn = get_conn()
    thread_rows = [
        dict(r)
        for r in conn.execute(
            "SELECT * FROM audit_threads WHERE org_id = ? ORDER BY updated_at DESC", (org_id,)
        ).fetchall()
    ]
    member_rows = [
        dict(r)
        for r in conn.execute(
            "SELECT * FROM members WHERE org_id = ? ORDER BY created_at ASC", (org_id,)
        ).fetchall()
    ]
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
    msg_rows = [
        dict(r)
        for r in conn.execute(
            "SELECT * FROM chat_messages WHERE org_id = ? ORDER BY created_at ASC LIMIT 200", (org_id,)
        ).fetchall()
    ]
    log_rows = [
        dict(r)
        for r in conn.execute(
            "SELECT * FROM audit_logs WHERE org_id = ? ORDER BY created_at DESC LIMIT 50", (org_id,)
        ).fetchall()
    ]
    rec_rows = [
        dict(r)
        for r in conn.execute(
            "SELECT * FROM recordings WHERE org_id = ? ORDER BY created_at DESC", (org_id,)
        ).fetchall()
    ]
    task_rows = [
        dict(r)
        for r in conn.execute(
            "SELECT * FROM tasks WHERE org_id = ? ORDER BY CASE status WHEN 'Отворена' THEN 0 WHEN 'Во тек' THEN 1 ELSE 2 END, created_at DESC",
            (org_id,),
        ).fetchall()
    ]
    conn.close()

    members = [
        {
            "id": m["id"],
            "initials": m["initials"],
            "name": m["name"],
            "role": m["role"],
            "region": m["region"],
        }
        for m in member_rows
    ]

    documents = []
    for d in doc_rows:
        masked_lines = [
            {
                "line": f"{idx + 1:02d}",
                "text": line,
                "status": "masked" if "[" in line and "]" in line else "ok",
            }
            for idx, line in enumerate(d["masked_text"].splitlines()[:40])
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
                "verification": json.loads(d["verification_json"]) if d.get("verification_json") else None,
            }
        )

    invoices = []
    total_payables = 0.0
    total_net = 0.0
    total_vat = 0.0
    pending_audit = 0.0
    open_flags = 0
    verified_count = 0
    categories = {"CLOUD": 0.0, "LOGIS": 0.0, "LEGAL": 0.0, "UTIL": 0.0, "OTHER": 0.0}
    category_counts = {"CLOUD": 0, "LOGIS": 0, "LEGAL": 0, "UTIL": 0, "OTHER": 0}
    dept_stats: dict[str, dict[str, Any]] = {}
    date_totals: dict[str, float] = {}
    date_counts: dict[str, int] = {}
    date_by_dept: dict[str, dict[str, float]] = {}
    cat_date_totals: dict[str, dict[str, float]] = {k: {} for k in categories}
    cat_date_counts: dict[str, dict[str, int]] = {k: {} for k in categories}

    for inv in inv_rows:
        is_verified = inv["status"] in ("Потврдено", "Verified")
        status_mk = "Потврдено" if is_verified else "ДДВ проверка"
        eff_amount = float(inv["revised_amount"] if is_verified else inv["amount"])
        eff_vat = float(inv["expected_vat"] if is_verified else inv["vat"])
        net_val = float(inv["net"])

        total_payables += eff_amount
        total_net += net_val
        total_vat += eff_vat

        if is_verified:
            verified_count += 1
        else:
            open_flags += 1
            pending_audit += float(inv["amount"])

        dept_key = inv["dept"] if inv["dept"] in categories else "OTHER"
        categories[dept_key] += eff_amount
        category_counts[dept_key] += 1
        if dept_key not in dept_stats:
            dept_stats[dept_key] = {
                "dept": dept_key,
                "name": DEPT_LABELS.get(dept_key, inv["dept_full"]),
                "count": 0,
                "net": 0.0,
                "vat": 0.0,
                "total": 0.0,
                "flagged": False,
            }
        dept_stats[dept_key]["count"] += 1
        dept_stats[dept_key]["net"] += net_val
        dept_stats[dept_key]["vat"] += eff_vat
        dept_stats[dept_key]["total"] += eff_amount
        if not is_verified:
            dept_stats[dept_key]["flagged"] = True

        d_label = inv["date"] or "Непознато"
        date_totals[d_label] = date_totals.get(d_label, 0.0) + eff_amount
        date_counts[d_label] = date_counts.get(d_label, 0) + 1
        if d_label not in date_by_dept:
            date_by_dept[d_label] = {k: 0.0 for k in categories}
        date_by_dept[d_label][dept_key] += eff_amount
        cat_date_totals[dept_key][d_label] = cat_date_totals[dept_key].get(d_label, 0.0) + eff_amount
        cat_date_counts[dept_key][d_label] = cat_date_counts[dept_key].get(d_label, 0) + 1

        invoices.append(
            {
                "id": inv["id"],
                "vendor": inv["vendor"],
                "dept": dept_key,
                "deptFull": DEPT_LABELS.get(dept_key, inv["dept_full"]),
                "date": inv["date"],
                "net": round(net_val),
                "vatRate": inv["vat_rate"],
                "expectedVatRate": inv["expected_vat_rate"],
                "vat": round(eff_vat),
                "expectedVat": round(float(inv["expected_vat"])),
                "amount": round(float(inv["amount"])),
                "revisedAmount": round(float(inv["revised_amount"])),
                "variance": round(0 if is_verified else float(inv["variance"])),
                "status": status_mk,
                "file": inv["file"],
                "ocrConf": inv["ocr_conf"],
                "reviewNote": inv["review_note"],
                "verification": json.loads(inv["verification_json"]) if inv.get("verification_json") else None,
            }
        )

    sorted_dates = sorted(date_totals.items(), key=lambda kv: _parse_date_sort_key(kv[0]))
    timeline = [
        {
            "label": k,
            "spend": round(v),
            "count": date_counts.get(k, 0),
            "byDept": {dk: round(dv) for dk, dv in date_by_dept.get(k, {}).items()},
        }
        for k, v in sorted_dates[-30:]
    ]
    category_timelines = {}
    for dk in categories:
        cat_sorted = sorted(cat_date_totals[dk].items(), key=lambda kv: _parse_date_sort_key(kv[0]))
        category_timelines[dk] = [
            {"label": d_k, "spend": round(d_v), "count": cat_date_counts[dk].get(d_k, 0)}
            for d_k, d_v in cat_sorted[-16:]
        ]

    chat_by_thread: dict[str, list[dict[str, Any]]] = {str(t["id"]): [] for t in thread_rows}
    for m in msg_rows:
        tid = str(m.get("thread_id") or default_tid)
        if tid not in chat_by_thread:
            chat_by_thread[tid] = []
        chat_by_thread[tid].append(
            {
                "id": m["id"],
                "threadId": tid,
                "role": m["role"],
                "author": m["author"],
                "time": m["time"],
                "text": m["text"],
                "sql": m["sql_query"],
                "sqlResult": json.loads(m["sql_result_json"]) if m["sql_result_json"] else None,
                "citations": json.loads(m["citations_json"] or "[]"),
                "maskedCount": m["masked_count"],
            }
        )

    audit_threads = [
        {
            "id": t["id"],
            "title": t["title"],
            "messageCount": len(chat_by_thread.get(str(t["id"]), [])),
        }
        for t in thread_rows
    ]
    active_default_msgs = chat_by_thread.get(str(thread_rows[0]["id"]), []) if thread_rows else []

    recordings = []
    synced_tasks = []
    for r in rec_rows:
        acts = json.loads(r["actions_json"] or "[]")
        recordings.append(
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
                "actions": acts,
                "turns": json.loads(r["turns_json"] or "[]"),
                "savedFile": Path(r["file_path"]).name if r["file_path"] else None,
                "hasAudio": bool(r.get("audio_path") and Path(r["audio_path"]).exists()),
                "audioUrl": f"/api/transcribe/{r['id']}/audio" if r.get("audio_path") else None,
                "audioGainDb": round(float(r.get("audio_gain_db") or 0.0), 1),
            }
        )
        for a in acts:
            synced_tasks.append(
                {
                    "id": a.get("id"),
                    "recId": r["id"],
                    "recTitle": r["title"],
                    "label": a.get("label", ""),
                    "done": bool(a.get("done", False)),
                    "dateLabel": r["date_label"],
                }
            )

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
        "organizations": orgs,
        "members": members,
        "documents": documents,
        "invoices": invoices,
        "auditThreads": audit_threads,
        "chatMessagesByThread": chat_by_thread,
        "chatMessages": active_default_msgs,
        "auditLogs": audit_logs,
        "recordings": recordings,
        "syncedTasks": synced_tasks,
        "tasks": [
            {
                "id": t["id"],
                "title": t["title"],
                "notes": t["notes"],
                "assignee": t["assignee"],
                "priority": t["priority"],
                "status": t["status"],
                "dueDate": t["due_date"],
                "sourceType": t["source_type"],
                "sourceRef": t["source_ref"],
            }
            for t in task_rows
        ],
        "metrics": {
            "totalPayables": round(total_payables),
            "totalNet": round(total_net),
            "reconciledVat": round(total_vat),
            "pendingAudit": round(pending_audit),
            "openFlags": open_flags,
            "verifiedCount": verified_count,
            "totalInvoicesCount": len(invoices),
            "totalDocumentsCount": len(documents),
            "categories": {k: round(v) for k, v in categories.items()},
            "categoryCounts": category_counts,
            "categoryTimelines": category_timelines,
            "departmentStats": list(dept_stats.values()),
            "timeline": timeline,
        },
    }
