import array
import csv
import hashlib
import io
import json
import math
import mimetypes
import re
import time
import uuid
import wave
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any
from urllib.parse import quote

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, PlainTextResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from pypdf import PdfReader

from backend import db, litellm_client

app = FastAPI(title="Tania — Македонски AI Бизнис Простор", version="2.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def _startup() -> None:
    db.init_db()


class CreateOrgRequest(BaseModel):
    name: str
    site_domain: str = ""


class ExtensionsUpdateRequest(BaseModel):
    enabled_extensions: list[str]


class CreateMemberRequest(BaseModel):
    org_id: str
    name: str
    role: str = "Член на тимот"


class CreateThreadRequest(BaseModel):
    org_id: str = "glavna-organizacija"
    title: str = "Нова ставка"


class ChatRequest(BaseModel):
    org_id: str = "glavna-organizacija"
    thread_id: str | None = None
    actor: str = "Администратор"
    message: str


class ApproveRequest(BaseModel):
    org_id: str = "glavna-organizacija"
    actor: str = "Администратор"


def _content_disposition(filename: str) -> str:
    """RFC 5987 safe header so Macedonian Cyrillic filenames never fail latin-1 encoding."""
    ascii_fallback = re.sub(r"[^A-Za-z0-9._\-]", "_", filename) or "download.txt"
    return f'attachment; filename="{ascii_fallback}"; filename*=UTF-8\'\'{quote(filename)}'


@app.get("/api/health")
def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "brand": "Tania",
        "language": "mk",
        "model": litellm_client.QWEN_MODEL,
        "litellm_configured": litellm_client.is_configured(),
    }


@app.get("/api/state")
def get_state(org_id: str = "glavna-organizacija") -> dict[str, Any]:
    return db.serialize_workspace_state(org_id)


@app.post("/api/orgs")
def create_org(req: CreateOrgRequest) -> dict[str, Any]:
    if not req.name.strip():
        raise HTTPException(status_code=400, detail="Внесете име на организација.")
    org = db.create_organization(req.name, req.site_domain)
    return {"ok": True, "org": org, "state": db.serialize_workspace_state(org["id"])}


@app.delete("/api/orgs/{org_id}")
def delete_org(org_id: str) -> dict[str, Any]:
    ok, msg = db.delete_organization(org_id)
    if not ok:
        raise HTTPException(status_code=400, detail=msg)
    remaining = db.list_organizations()
    next_org_id = remaining[0]["id"] if remaining else "glavna-organizacija"
    return {"ok": True, "deletedName": msg, "state": db.serialize_workspace_state(next_org_id)}


@app.patch("/api/orgs/{org_id}/extensions")
def patch_extensions(org_id: str, req: ExtensionsUpdateRequest) -> dict[str, Any]:
    db.update_org_extensions(org_id, req.enabled_extensions)
    return {"ok": True, "state": db.serialize_workspace_state(org_id)}


class UpdateMemberRequest(BaseModel):
    org_id: str = "glavna-organizacija"
    name: str
    role: str = "Член на тимот"
    region: str = "МК-СКП"


@app.post("/api/members")
def create_member(req: CreateMemberRequest) -> dict[str, Any]:
    if not req.name.strip():
        raise HTTPException(status_code=400, detail="Внесете име на член.")
    try:
        member = db.add_member(req.org_id, req.name, req.role)
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc))
    return {"ok": True, "member": member, "state": db.serialize_workspace_state(req.org_id)}


@app.patch("/api/members/{member_id}")
def update_member_route(member_id: str, req: UpdateMemberRequest) -> dict[str, Any]:
    if not req.name.strip():
        raise HTTPException(status_code=400, detail="Внесете име на член.")
    try:
        member = db.update_member(member_id, req.org_id, req.name, req.role, req.region)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc))
    db.add_audit_log(
        org_id=req.org_id,
        actor=member["name"],
        extension="Поставки",
        action=f"Ажуриран профил на корисник: {member['name']} ({member['role']}, {member['region']})",
    )
    return {"ok": True, "member": member, "state": db.serialize_workspace_state(req.org_id)}


@app.delete("/api/members/{member_id}")
def delete_member_route(member_id: str, org_id: str = "glavna-organizacija") -> dict[str, Any]:
    ok, msg = db.delete_member(member_id, org_id)
    if not ok:
        raise HTTPException(status_code=400, detail=msg)
    return {"ok": True, "deletedName": msg, "state": db.serialize_workspace_state(org_id)}


@app.delete("/api/documents/{doc_id}")
def delete_doc(
    doc_id: str,
    org_id: str = "glavna-organizacija",
    actor: str = "Администратор",
    delete_invoices: bool = False,
    clear_org_description: bool = False,
) -> dict[str, Any]:
    deleted_name, deleted_invs = db.delete_document(
        doc_id,
        org_id,
        delete_invoices=delete_invoices,
        clear_org_description=clear_org_description,
    )
    if not deleted_name:
        raise HTTPException(status_code=404, detail="Документот не е пронајден.")
    extras = []
    if deleted_invs > 0:
        extras.append(f"избришани {deleted_invs} поврзани фактури")
    if clear_org_description:
        extras.append("исчистен опис на организацијата")
    suffix = f" ({', '.join(extras)})" if extras else ""
    db.add_audit_log(org_id=org_id, actor=actor, extension="Ревизија", action=f"Избришан документ {deleted_name}{suffix}")
    return {"ok": True, "deletedInvoicesCount": deleted_invs, "state": db.serialize_workspace_state(org_id)}


@app.delete("/api/invoices/{invoice_id}")
def delete_inv(
    invoice_id: str,
    org_id: str = "glavna-organizacija",
    actor: str = "Администратор",
    delete_document: bool = False,
    clear_org_description: bool = False,
) -> dict[str, Any]:
    vendor, deleted_docs = db.delete_invoice(
        invoice_id,
        org_id,
        delete_document=delete_document,
        clear_org_description=clear_org_description,
    )
    if not vendor:
        raise HTTPException(status_code=404, detail="Фактурата не е пронајдена.")
    extras = []
    if deleted_docs > 0:
        extras.append("избришана изворна датотека")
    if clear_org_description:
        extras.append("исчистен опис на организацијата")
    suffix = f" ({', '.join(extras)})" if extras else ""
    db.add_audit_log(org_id=org_id, actor=actor, extension="Ревизија", action=f"Избришана фактура {invoice_id} ({vendor}){suffix}")
    return {"ok": True, "deletedDocumentsCount": deleted_docs, "state": db.serialize_workspace_state(org_id)}


@app.post("/api/audit/threads")
def create_thread(req: CreateThreadRequest) -> dict[str, Any]:
    thread = db.create_audit_thread(req.org_id, req.title)
    return {"ok": True, "thread": thread, "state": db.serialize_workspace_state(req.org_id)}


@app.delete("/api/audit/threads/{thread_id}")
def delete_thread(thread_id: str, org_id: str = "glavna-organizacija") -> dict[str, Any]:
    ok = db.delete_audit_thread(thread_id, org_id)
    if not ok:
        raise HTTPException(status_code=404, detail="Ставката не е пронајдена.")
    return {"ok": True, "state": db.serialize_workspace_state(org_id)}


@app.delete("/api/audit/chat")
def clear_chat(org_id: str = "glavna-organizacija", thread_id: str | None = None) -> dict[str, Any]:
    db.clear_chat_messages(org_id, thread_id=thread_id)
    return {"ok": True, "state": db.serialize_workspace_state(org_id)}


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


def _parse_number(val: Any) -> float:
    """Parse Macedonian (1.482.900 / 200.000,50) and English (1,482,900 / 200,000.50) numbers."""
    if isinstance(val, (int, float)):
        return float(val)
    s = str(val or "").replace("МКД", "").replace("MKD", "").replace("%", "").strip()
    s = re.sub(r"[^0-9.,\-]", "", s)
    if not s:
        return 0.0
    if "." in s and "," in s:
        # Whichever appears last is the decimal separator
        if s.rfind(",") > s.rfind("."):
            s = s.replace(".", "").replace(",", ".")
        else:
            s = s.replace(",", "")
    elif "." in s:
        parts = s.split(".")
        if all(len(p) == 3 for p in parts[1:]) and len(parts[0]) >= 1:
            s = "".join(parts)
    elif "," in s:
        parts = s.split(",")
        if all(len(p) == 3 for p in parts[1:]) and len(parts[0]) >= 1:
            s = "".join(parts)
        else:
            s = s.replace(",", ".")
    try:
        return float(s)
    except Exception:
        return 0.0


def _infer_dept(text: str, explicit_dept: str = "") -> str:
    d = (explicit_dept or "").strip().upper()
    if d in db.DEPT_LABELS:
        return d
    if re.search(r"(cloud|облак|софтвер|хостинг|сервер|дата\s*центар|postgresql|erp|сајбер|ит\b)", text, re.IGNORECASE):
        return "CLOUD"
    if re.search(r"(логистик|шпедиц|транспорт|карго|флота|возила|царин|магацин)", text, re.IGNORECASE):
        return "LOGIS"
    if re.search(r"(адвокат|правн|нотар|ревизиј|консалтинг|солемнизац|договор|тендер)", text, re.IGNORECASE):
        return "LEGAL"
    if re.search(r"(енерг|електрич|греењ|комунал|водоснаб|фотоволтаич|броило|одржувањ)", text, re.IGNORECASE):
        return "UTIL"
    return "OTHER"


def _evaluate_invoice_audit(
    net: float,
    vat_rate: float,
    vat: float,
    total: float,
    dept: str,
    explicit_exp_rate: float | None = None,
    ai_note: str = "",
) -> dict[str, Any]:
    """Unified deterministic 3-rule VAT & arithmetic auditor for both CSV and single-file uploads."""
    if net <= 0 and total > 0:
        net = round(total / (1.0 + vat_rate / 100.0))
    if vat <= 0 and net > 0 and vat_rate > 0:
        vat = round(net * vat_rate / 100.0)
    if total <= 0:
        total = round(net + vat)

    # Rule 3: DDV-Art.30 reference check for IT / Cloud infrastructure billed at 18%
    if explicit_exp_rate is not None and explicit_exp_rate > 0:
        exp_rate = explicit_exp_rate
    else:
        exp_rate = 5.0 if (dept == "CLOUD" and abs(vat_rate - 18.0) < 0.1) else vat_rate

    expected_vat_for_stated_rate = round(net * vat_rate / 100.0)
    expected_vat = round(net * exp_rate / 100.0)
    revised_total = round(net + expected_vat)

    sum_mismatch = abs((net + vat) - total) > 5
    vat_math_mismatch = abs(expected_vat_for_stated_rate - vat) > 5
    rate_mismatch = abs(vat_rate - exp_rate) > 0.1

    reasons: list[str] = []
    if rate_mismatch:
        reasons.append(
            f"AI ознака (Член 30): ИТ/облак услуга со {vat_rate:g}% наместо референтни {exp_rate:g}% ДДВ."
        )
    if vat_math_mismatch:
        reasons.append(
            f"Математичка разлика во ДДВ: наведено {round(vat)} МКД наместо {expected_vat_for_stated_rate} МКД ({vat_rate:g}%)."
        )
    if sum_mismatch:
        reasons.append(
            f"Несовпаѓање во збир: Основица + ДДВ ({round(net + vat)} МКД) ≠ Вкупно ({round(total)} МКД)."
        )

    is_flagged = bool(reasons)
    status = "ДДВ проверка" if is_flagged else "Потврдено"
    variance = round(abs(total - revised_total)) if is_flagged else 0
    if is_flagged:
        note = " ".join(reasons) + " Потврдете со овластен сметководител."
    else:
        note = ai_note or "Износите и ДДВ пресметката се усогласени. Потврдете со сметководител."

    return {
        "net": round(net),
        "vat_rate": vat_rate,
        "expected_vat_rate": exp_rate,
        "vat": round(vat),
        "expected_vat": expected_vat,
        "total": round(total),
        "revised_total": revised_total,
        "variance": variance,
        "status": status,
        "review_note": note,
    }


def _unique_invoice_id(conn, base_id: str) -> str:
    candidate = base_id.strip() or f"INV-{int(time.time()) % 10000:04d}"
    suffix = 2
    while conn.execute("SELECT 1 FROM invoices WHERE id = ?", (candidate,)).fetchone():
        candidate = f"{base_id}-{suffix}"
        suffix += 1
    return candidate


def _fallback_regex_invoice(text: str, filename: str) -> dict[str, Any] | None:
    """Deterministic Macedonian/English invoice parser when LLM is busy or rate-limited."""
    if not re.search(r"(фактура|invoice|ддв|vat|основица|вкупно)", text, re.IGNORECASE):
        return None
    inv_m = re.search(r"\b(?:FAK|INV|ФАК)[-\s#]*([A-Z0-9\-]{3,20})\b", text, re.IGNORECASE)
    inv_id = inv_m.group(0).replace(" ", "").upper() if inv_m else f"FAK-{int(time.time()) % 10000:04d}"

    vendor_m = re.search(r"(?:ИЗДАВАЧ|ДОБАВУВАЧ|VENDOR|SUPPLIER)\s*[:\-]\s*([^\n|]{3,90})", text, re.IGNORECASE)
    vendor = vendor_m.group(1).strip() if vendor_m else Path(filename).stem

    date_m = re.search(r"(?:Датум[^\n:]{0,20}[:\-]\s*)?(\d{1,2}[./\-]\d{1,2}[./\-]\d{4})", text, re.IGNORECASE)
    date_s = date_m.group(1) if date_m else datetime.now().strftime("%d.%m.%Y")

    dept_m = re.search(r"(?:Категорија|Department|Dept)\s*[:\-]\s*([A-Za-z]+)", text, re.IGNORECASE)
    dept = _infer_dept(text, dept_m.group(1) if dept_m else "")

    net_m = re.search(r"(?:основица|net)[^\d]{0,18}([\d.,]+)", text, re.IGNORECASE)
    vat_m = re.search(r"(?:ддв|vat)[^\d]{0,8}(\d{1,2})%\s*[:\-]?\s*([\d.,]+)?", text, re.IGNORECASE)
    tot_m = re.search(r"(?:вкупно(?:\s+за\s+наплата)?|total)[^\d]{0,18}([\d.,]+)", text, re.IGNORECASE)

    net = _parse_number(net_m.group(1)) if net_m else 0.0
    vat_rate = _parse_number(vat_m.group(1)) if vat_m else 18.0
    vat = _parse_number(vat_m.group(2)) if (vat_m and vat_m.group(2)) else round(net * vat_rate / 100.0)
    total = _parse_number(tot_m.group(1)) if tot_m else round(net + vat)
    if total <= 0 and net <= 0:
        return None

    return {
        "is_invoice": True,
        "invoice_id": inv_id,
        "vendor": vendor,
        "recipient": _extract_recipient_from_text(text),
        "dept": dept,
        "date": date_s,
        "net_mkd": net,
        "vat_rate": vat_rate,
        "vat_mkd": vat,
        "total_mkd": total,
    }


_MK_TO_LATIN = str.maketrans(
    {
        "а": "a", "б": "b", "в": "v", "г": "g", "д": "d", "ѓ": "gj", "е": "e",
        "ж": "zh", "з": "z", "ѕ": "dz", "и": "i", "ј": "j", "к": "k", "л": "l",
        "љ": "lj", "м": "m", "н": "n", "њ": "nj", "о": "o", "п": "p", "р": "r",
        "с": "s", "т": "t", "ќ": "kj", "у": "u", "ф": "f", "х": "h", "ц": "c",
        "ч": "ch", "џ": "dzh", "ш": "sh",
    }
)
_CORP_SUFFIX_RE = re.compile(
    r"\b(dooel|doo|ad|jp|sp|d\.o\.o\.e\.l\.?|d\.o\.o\.?|a\.d\.?|ltd|llc|inc|gmbh|skopje|bitola|tetovo|ohrid|veles|kumanovo|strumica|gostivar)\b",
    re.IGNORECASE,
)


def _normalize_org_name(name: str) -> str:
    s = str(name or "").lower().translate(_MK_TO_LATIN)
    s = _CORP_SUFFIX_RE.sub(" ", s)
    s = re.sub(r"[^a-z0-9]+", " ", s).strip()
    return s


def _org_tokens(name: str) -> set[str]:
    return {t for t in _normalize_org_name(name).split() if len(t) >= 3}


def _extract_recipient_from_text(text: str) -> str:
    if not text:
        return ""
    patterns = [
        r"(?:ПРИМАЧ|КУПУВАЧ|КОМИТЕНТ|НАРАЧАТЕЛ|КЛИЕНТ|ДО КОМПАНИЈА|BILL\s*TO|RECIPIENT|BUYER|CLIENT)\s*[:\-]\s*([^\n|]{3,95})",
        r"(?:^|\n)\s*ДО\s*[:\-]\s*([^\n|]{3,95})",
    ]
    for pat in patterns:
        m = re.search(pat, text, re.IGNORECASE)
        if m:
            val = re.sub(r"\s+", " ", m.group(1)).strip(" .,-;")
            if val and not val.startswith("["):
                return val
    return ""


def _parse_calendar_date(date_str: str) -> datetime | None:
    s = str(date_str or "").strip()
    for fmt in ("%d.%m.%Y", "%d/%m/%Y", "%d-%m-%Y", "%Y-%m-%d", "%Y.%m.%d"):
        try:
            return datetime.strptime(s, fmt)
        except ValueError:
            continue
    return None


def _verify_document_legitimacy(
    org_id: str,
    raw_text: str,
    masked_text: str,
    filename: str,
    file_hash: str,
    parsed_invoice: dict[str, Any] | None = None,
    audit: dict[str, Any] | None = None,
    is_csv: bool = False,
) -> dict[str, Any]:
    """Deterministic + AI-assisted check confirming recipient org ownership & fiscal legitimacy."""
    conn = db.get_conn()
    org_row = conn.execute(
        "SELECT name, subtitle, site_domain FROM organizations WHERE id = ?",
        (org_id,),
    ).fetchone()
    dup_doc = conn.execute(
        "SELECT name FROM documents WHERE org_id = ? AND file_hash = ? LIMIT 1",
        (org_id, file_hash),
    ).fetchone()

    dup_inv_row = None
    if parsed_invoice and parsed_invoice.get("is_invoice"):
        v_name = str(parsed_invoice.get("vendor") or "").strip()
        v_date = str(parsed_invoice.get("date") or "").strip()
        v_total = round(_parse_number(parsed_invoice.get("total_mkd")))
        if v_name and v_total > 0:
            dup_inv_row = conn.execute(
                """
                SELECT id FROM invoices
                WHERE org_id = ? AND LOWER(vendor) = LOWER(?) AND date = ? AND ABS(amount - ?) <= 5
                LIMIT 1
                """,
                (org_id, v_name, v_date, v_total),
            ).fetchone()
    conn.close()

    org_name = org_row["name"] if org_row else "Моја Организација"
    org_domain = (org_row["site_domain"] if org_row else "") or ""
    org_norm = _normalize_org_name(org_name)
    org_toks = _org_tokens(org_name)
    domain_stem = re.sub(r"^https?://(www\.)?", "", org_domain.lower()).split("/")[0].split(".")[0]

    # 1. Recipient Organization Match
    ai_recipient = str((parsed_invoice or {}).get("recipient") or "").strip()
    regex_recipient = _extract_recipient_from_text(raw_text) or _extract_recipient_from_text(masked_text)
    detected_recipient = ai_recipient if (ai_recipient and not ai_recipient.startswith("[")) else regex_recipient

    doc_norm_full = _normalize_org_name(raw_text)
    rec_norm = _normalize_org_name(detected_recipient)
    rec_toks = _org_tokens(detected_recipient)

    org_mentioned_in_body = bool(
        (org_norm and len(org_norm) >= 4 and org_norm in doc_norm_full)
        or (len(org_toks) >= 1 and sum(1 for t in org_toks if t in doc_norm_full) >= max(1, len(org_toks) - 1) and org_norm != "moja organizacija")
        or (domain_stem and len(domain_stem) >= 4 and domain_stem in raw_text.lower())
    )

    if detected_recipient:
        token_overlap = len(org_toks & rec_toks)
        is_rec_match = bool(
            (org_norm and rec_norm and (org_norm in rec_norm or rec_norm in org_norm))
            or (len(org_toks) > 0 and token_overlap >= max(1, min(len(org_toks), len(rec_toks))))
            or (domain_stem and len(domain_stem) >= 4 and domain_stem in detected_recipient.lower())
        )
        if is_rec_match:
            org_match_status = "MATCH"
            org_match_label = f"Усогласено со {org_name}"
            org_check_status = "pass"
            org_check_detail = f"Примачот „{detected_recipient}“ се совпаѓа со активната организација."
        else:
            org_match_status = "MISMATCH"
            org_match_label = f"Друг примач: {detected_recipient}"
            org_check_status = "fail"
            org_check_detail = (
                f"Документот е адресиран до „{detected_recipient}“, а вие работите во „{org_name}“."
            )
    elif org_mentioned_in_body:
        org_match_status = "MATCH"
        org_match_label = f"Пронајдено во текстот ({org_name})"
        org_check_status = "pass"
        org_check_detail = f"Името/доменот на „{org_name}“ е пронајдено во содржината на документот."
    else:
        org_match_status = "UNSPECIFIED"
        org_match_label = "Ненаведен примач"
        org_check_status = "warn"
        org_check_detail = (
            f"Не е јасно наведен примач во датотеката. Потврдете дека документот припаѓа на „{org_name}“."
        )

    checks: list[dict[str, str]] = [
        {
            "id": "org_recipient",
            "label": "Примач / Организација",
            "status": org_check_status,
            "detail": org_check_detail,
        }
    ]

    # 2. Duplicate check
    is_duplicate = bool(dup_doc or dup_inv_row)
    if dup_doc:
        checks.append(
            {
                "id": "duplicate",
                "label": "Проверка за дупликат",
                "status": "fail",
                "detail": f"Идентична датотека (SHA-256) веќе е прикачена како „{dup_doc['name']}“.",
            }
        )
    elif dup_inv_row:
        checks.append(
            {
                "id": "duplicate",
                "label": "Проверка за дупликат",
                "status": "warn",
                "detail": f"Веќе постои фактура ({dup_inv_row['id']}) со ист добавувач, датум и износ.",
            }
        )
    else:
        checks.append(
            {
                "id": "duplicate",
                "label": "Проверка за дупликат",
                "status": "pass",
                "detail": "Нема претходно прикачен дупликат во оваа организација.",
            }
        )

    # 3. Issuer / Vendor & Document Identifier
    vendor_val = str((parsed_invoice or {}).get("vendor") or "").strip()
    inv_id_val = str((parsed_invoice or {}).get("invoice_id") or "").strip()
    has_id_in_text = bool(inv_id_val or re.search(r"\b(?:FAK|INV|ФАК|БР\.?)[-\s#]*[A-Z0-9\-]{3,20}\b", raw_text, re.IGNORECASE))
    if is_csv:
        checks.append(
            {
                "id": "issuer",
                "label": "Структура и издавач",
                "status": "pass",
                "detail": "Табеларен CSV запис со структурирани колони за добавувачи и броеви.",
            }
        )
    elif vendor_val and vendor_val != Path(filename).stem and has_id_in_text:
        checks.append(
            {
                "id": "issuer",
                "label": "Издавач и број",
                "status": "pass",
                "detail": f"Препознаен издавач „{vendor_val}“ и број на документ ({inv_id_val or 'присутен'}).",
            }
        )
    elif vendor_val or has_id_in_text:
        checks.append(
            {
                "id": "issuer",
                "label": "Издавач и број",
                "status": "warn",
                "detail": "Недостасува целосно име на издавач или стандарден број на фактура.",
            }
        )
    else:
        checks.append(
            {
                "id": "issuer",
                "label": "Издавач и број",
                "status": "fail",
                "detail": "Не може да се потврди легитимен издавач или идентификациски број.",
            }
        )

    # 4. Date validity
    date_candidate = str((parsed_invoice or {}).get("date") or "").strip()
    if not date_candidate:
        dm = re.search(r"\b(\d{1,2}[./\-]\d{1,2}[./\-]\d{4})\b", raw_text)
        date_candidate = dm.group(1) if dm else ""
    parsed_dt = _parse_calendar_date(date_candidate)
    now_dt = datetime.now()
    if is_csv and not parsed_dt:
        checks.append(
            {
                "id": "date",
                "label": "Валидност на датум",
                "status": "pass",
                "detail": "Датумите се валидираат поединечно по редови во CSV.",
            }
        )
    elif parsed_dt and datetime(2015, 1, 1) <= parsed_dt <= (now_dt + timedelta(days=45)):
        checks.append(
            {
                "id": "date",
                "label": "Валидност на датум",
                "status": "pass",
                "detail": f"Валиден датум на документ ({date_candidate}).",
            }
        )
    elif parsed_dt:
        checks.append(
            {
                "id": "date",
                "label": "Валидност на датум",
                "status": "warn",
                "detail": f"Невообичаен датум ({date_candidate}) — проверете дали е оригинален.",
            }
        )
    else:
        checks.append(
            {
                "id": "date",
                "label": "Валидност на датум",
                "status": "warn",
                "detail": "Не е препознаен јасен датум на издавање во документот.",
            }
        )

    # 5. Macedonian Fiscal / Tax ID (ЕДБ) or Bank Account (IBAN / Жиро)
    has_tax_or_bank = bool(
        re.search(
            r"(?:ЕДБ|EDB|Даночен\s+број|MK\d{11,13}|MK07\d{15}|IBAN|Жиро\s+сметка|Трансакциска|Сметка\s*[:\-]\s*\d{3}|\[IBAN_|\[TAX_ID_)",
            raw_text + "\n" + masked_text,
            re.IGNORECASE,
        )
    )
    if has_tax_or_bank:
        checks.append(
            {
                "id": "fiscal_id",
                "label": "Даночен број (ЕДБ) / Жиро сметка",
                "status": "pass",
                "detail": "Пронајден фискален/даночен или банкарски идентификатор (ЕДБ/IBAN/жиро).",
            }
        )
    elif is_csv:
        checks.append(
            {
                "id": "fiscal_id",
                "label": "Даночен број (ЕДБ) / Жиро сметка",
                "status": "warn",
                "detail": "CSV прегледот не содржи ЕДБ/жиро колони — потврдете со оригинални PDF/слики.",
            }
        )
    else:
        checks.append(
            {
                "id": "fiscal_id",
                "label": "Даночен број (ЕДБ) / Жиро сметка",
                "status": "warn",
                "detail": "Недостасува ЕДБ (даночен број) или банкарска сметка — задолжителни за легитимна МК фактура.",
            }
        )

    # 6. VAT & Arithmetic Integrity
    if audit:
        legal_rates = {0.0, 5.0, 10.0, 18.0}
        stated_rate = round(float(audit.get("vat_rate") or 0), 1)
        if audit.get("status") == "Потврдено" and stated_rate in legal_rates:
            checks.append(
                {
                    "id": "math_vat",
                    "label": "Математика и ДДВ интегритет",
                    "status": "pass",
                    "detail": f"Основица + ДДВ ({stated_rate:g}%) точно се совпаѓа со вкупниот износ.",
                }
            )
        else:
            checks.append(
                {
                    "id": "math_vat",
                    "label": "Математика и ДДВ интегритет",
                    "status": "warn",
                    "detail": str(audit.get("review_note") or "Пронајдена разлика во ДДВ или збир."),
                }
            )
    else:
        checks.append(
            {
                "id": "math_vat",
                "label": "Математика и ДДВ интегритет",
                "status": "pass" if is_csv else "warn",
                "detail": "Проверено по редови во Бизнис Табла." if is_csv else "Документот не содржи табеларна ДДВ пресметка.",
            }
        )

    # Compute transparent legitimacy score (0-100)
    score = 100
    fail_count = 0
    for c in checks:
        if c["status"] == "fail":
            fail_count += 1
            score -= 35 if c["id"] == "org_recipient" else 25
        elif c["status"] == "warn":
            score -= 15 if c["id"] == "org_recipient" else 10
    score = max(10, min(100, score))

    if org_match_status == "MISMATCH" or fail_count >= 2 or score < 55:
        legitimacy_status = "SUSPICIOUS"
        legitimacy_label = (
            "Погрешна организација" if org_match_status == "MISMATCH" else "Потребна итна проверка"
        )
    elif score < 82 or any(c["status"] in ("warn", "fail") for c in checks):
        legitimacy_status = "WARNING"
        legitimacy_label = "Потребна потврда"
    else:
        legitimacy_status = "VERIFIED"
        legitimacy_label = "Легитимен документ"

    return {
        "score": score,
        "orgMatchStatus": org_match_status,
        "orgMatchLabel": org_match_label,
        "detectedRecipient": detected_recipient,
        "expectedOrg": org_name,
        "legitimacyStatus": legitimacy_status,
        "legitimacyLabel": legitimacy_label,
        "isDuplicate": is_duplicate,
        "checks": checks,
    }


def _import_csv_invoices(csv_text: str, org_id: str, filename: str) -> list[str]:
    """Import structured CSV rows (supporting UTF-8 BOM and both `,` and `;` delimiters)."""
    created: list[str] = []
    try:
        clean_text = csv_text.lstrip("\ufeff")
        first_line = clean_text.splitlines()[0] if clean_text.splitlines() else ""
        delimiter = ";" if first_line.count(";") > first_line.count(",") else ","
        reader = csv.DictReader(io.StringIO(clean_text), delimiter=delimiter)
        if not reader.fieldnames:
            return []
        norm_fields = {f.lstrip("\ufeff").lower().strip(): f for f in reader.fieldnames if f}
        if not any(k in norm_fields for k in ("amount", "amount_mkd", "total", "total_mkd", "вкупно", "износ")):
            return []

        conn = db.get_conn()
        for idx, row in enumerate(reader):
            if idx >= 100:
                break
            get = lambda *keys: next(
                (row[norm_fields[k]] for k in keys if k in norm_fields and row.get(norm_fields[k])),
                "",
            )
            raw_id = str(get("invoice_id", "id", "фактура") or f"CSV-{int(time.time()) % 10000}-{idx + 1}")
            vendor = str(get("vendor", "supplier", "добавувач") or "Добавувач (CSV)").strip()
            dept = _infer_dept(vendor, str(get("dept", "department", "категорија")))
            date_s = str(get("date", "датум") or datetime.now().strftime("%d.%m.%Y")).strip()
            net = _parse_number(get("net", "net_mkd", "основица"))
            vat_rate = _parse_number(get("vat_rate", "ддв_стапка")) or 18.0
            vat = _parse_number(get("vat", "vat_mkd", "ддв"))
            total = _parse_number(get("amount", "amount_mkd", "total", "total_mkd", "вкупно", "износ"))

            audit = _evaluate_invoice_audit(net=net, vat_rate=vat_rate, vat=vat, total=total, dept=dept)
            inv_id = _unique_invoice_id(conn, raw_id)
            conn.execute(
                """
                INSERT INTO invoices
                (id, org_id, vendor, dept, dept_full, date, net, vat_rate, expected_vat_rate, vat, expected_vat, amount, revised_amount, variance, status, file, ocr_conf, review_note, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    inv_id,
                    org_id,
                    vendor,
                    dept,
                    db.DEPT_LABELS[dept],
                    date_s,
                    audit["net"],
                    audit["vat_rate"],
                    audit["expected_vat_rate"],
                    audit["vat"],
                    audit["expected_vat"],
                    audit["total"],
                    audit["revised_total"],
                    audit["variance"],
                    audit["status"],
                    filename,
                    "100%",
                    audit["review_note"],
                    time.time(),
                ),
            )
            created.append(inv_id)
        conn.commit()
        conn.close()
    except Exception:
        return created
    return created


@app.post("/api/documents/upload")
async def upload_document(
    file: UploadFile = File(...),
    org_id: str = Form("glavna-organizacija"),
    actor: str = Form("Администратор"),
    extract_invoice: bool = Form(True),
) -> dict[str, Any]:
    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Прикачената датотека е празна.")
    if len(raw_bytes) > 12 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Датотеката надминува 12 MB.")

    filename = Path(file.filename or "upload.bin").name
    ext = Path(filename).suffix.lower()
    db.ensure_dirs()
    saved_path = db.UPLOADS_DIR / f"{int(time.time() * 1000)}_{filename}"
    saved_path.write_bytes(raw_bytes)

    extracted_text = ""
    ocr_engine = "текст"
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
        extracted_text = raw_bytes.decode("utf-8-sig", errors="replace")
        doc_type = "csv" if ext == ".csv" else "pdf"
        ocr_engine = "парсер"
    else:
        raise HTTPException(
            status_code=400,
            detail="Неподдржан формат. Прикачете PNG, JPG, PDF, CSV или TXT.",
        )

    if not extracted_text.strip():
        raise HTTPException(status_code=422, detail="Не можеше да се извлече читлив текст од датотеката.")

    # Strict PII masking: preserves organization/vendor names & dates, masks ONLY personal data
    masked_text, masked_entities = await litellm_client.detect_and_mask_pii(extracted_text)
    masked_tokens = [e["token"] for e in masked_entities]

    text_chunks = _chunk_text(masked_text)
    embeddings: list[list[float] | None] = [None] * len(text_chunks)
    if text_chunks and litellm_client.is_configured():
        try:
            vecs = await litellm_client.embed_texts(text_chunks)
            if len(vecs) == len(text_chunks):
                embeddings = vecs
        except Exception:
            pass

    doc_id = f"doc-{uuid.uuid4().hex[:10]}"
    file_hash = hashlib.sha256(raw_bytes).hexdigest()
    size_kb = max(1, round(len(raw_bytes) / 1024))
    meta = f"{size_kb} KB · {ocr_engine}"
    summary = (
        f"Обработено преку {ocr_engine}. PII Заштитата маскираше {len(masked_tokens)} лични податоци "
        f"(имињата на фирмите и датумите се зачувани) и индексираше {len(text_chunks)} сегменти."
    )

    # Pre-check duplicates & extract structured invoice before saving so verification is attached cleanly
    parsed: dict[str, Any] | None = None
    audit: dict[str, Any] | None = None
    if ext != ".csv" and extract_invoice:
        if litellm_client.is_configured():
            try:
                extraction_prompt = [
                    {
                        "role": "system",
                        "content": (
                            "Извлечи структурирани податоци за фактура од текстот (личните податоци се маскирани, "
                            "а имињата на фирмите и датумите се точни). Врати САМО валиден JSON со клучеви: "
                            "is_invoice (bool), invoice_id (string), vendor (точно име на компанијата/издавачот), "
                            "recipient (точно име на примачот/купувачот до кого е адресирана фактурата, или празен string), "
                            "dept (едно од CLOUD, LOGIS, LEGAL, UTIL, OTHER), date (датум од фактурата, пр. 12.10.2026), "
                            "net_mkd (number), vat_rate (number, пр. 18, 5, 0), expected_vat_rate (number или null), "
                            "vat_mkd (number), total_mkd (number), review_note (максимум 1 кратка реченица до 15 зборови на македонски)."
                        ),
                    },
                    {"role": "user", "content": masked_text[:4500]},
                ]
                raw_json = await litellm_client.chat_qwen(extraction_prompt, temperature=0.1)
                parsed = litellm_client.extract_json_object(raw_json)
            except Exception:
                parsed = None

        fallback = _fallback_regex_invoice(masked_text, filename)
        if not parsed:
            parsed = fallback
        elif parsed.get("is_invoice") and fallback:
            if not parsed.get("vendor") or "[" in str(parsed.get("vendor")):
                parsed["vendor"] = fallback["vendor"]
            if not parsed.get("date") or "[" in str(parsed.get("date")):
                parsed["date"] = fallback["date"]
            if not parsed.get("recipient") and fallback.get("recipient"):
                parsed["recipient"] = fallback["recipient"]

        if parsed and parsed.get("is_invoice"):
            vendor_tmp = str(parsed.get("vendor") or "Прикачен добавувач").strip()
            dept_tmp = _infer_dept(masked_text + " " + vendor_tmp, str(parsed.get("dept") or ""))
            net_tmp = _parse_number(parsed.get("net_mkd"))
            vat_rate_tmp = _parse_number(parsed.get("vat_rate")) or 18.0
            raw_exp = parsed.get("expected_vat_rate")
            exp_rate_val = _parse_number(raw_exp) if raw_exp is not None else None
            vat_tmp = _parse_number(parsed.get("vat_mkd"))
            total_tmp = _parse_number(parsed.get("total_mkd"))
            audit = _evaluate_invoice_audit(
                net=net_tmp,
                vat_rate=vat_rate_tmp,
                vat=vat_tmp,
                total=total_tmp,
                dept=dept_tmp,
                explicit_exp_rate=exp_rate_val if (exp_rate_val and exp_rate_val > 0) else None,
                ai_note=str(parsed.get("review_note") or ""),
            )

    verification = _verify_document_legitimacy(
        org_id=org_id,
        raw_text=extracted_text,
        masked_text=masked_text,
        filename=filename,
        file_hash=file_hash,
        parsed_invoice=parsed,
        audit=audit,
        is_csv=(ext == ".csv"),
    )
    ver_json = json.dumps(verification, ensure_ascii=False)

    conn = db.get_conn()
    conn.execute(
        """
        INSERT INTO documents
        (id, org_id, name, meta, doc_type, pages, confidence, summary, raw_text, masked_text, masked_entities_json, file_path, file_hash, verification_json, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
            file_hash,
            ver_json,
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

    created_invoices: list[str] = []
    if ext == ".csv":
        created_invoices = _import_csv_invoices(extracted_text, org_id, filename)
        if created_invoices:
            conn = db.get_conn()
            conn.execute(
                "UPDATE invoices SET verification_json = ? WHERE org_id = ? AND file = ?",
                (ver_json, org_id, filename),
            )
            conn.commit()
            conn.close()
    elif extract_invoice and parsed and parsed.get("is_invoice") and audit:
        raw_inv_id = str(parsed.get("invoice_id") or f"FAK-{int(time.time()) % 10000:04d}")
        vendor = str(parsed.get("vendor") or "Прикачен добавувач").strip()
        dept = _infer_dept(masked_text + " " + vendor, str(parsed.get("dept") or ""))
        date_s = str(parsed.get("date") or datetime.now().strftime("%d.%m.%Y")).strip()
        final_status = audit["status"]
        final_note = audit["review_note"]
        if verification["orgMatchStatus"] == "MISMATCH":
            final_status = "ДДВ проверка"
            final_note = (
                f"Внимание: {verification['orgMatchLabel']} (активна: {verification['expectedOrg']}). "
                + final_note
            )

        conn = db.get_conn()
        inv_id = _unique_invoice_id(conn, raw_inv_id)
        conn.execute(
            """
            INSERT INTO invoices
            (id, org_id, vendor, dept, dept_full, date, net, vat_rate, expected_vat_rate, vat, expected_vat, amount, revised_amount, variance, status, file, ocr_conf, review_note, verification_json, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                inv_id,
                org_id,
                vendor,
                dept,
                db.DEPT_LABELS[dept],
                date_s,
                audit["net"],
                audit["vat_rate"],
                audit["expected_vat_rate"],
                audit["vat"],
                audit["expected_vat"],
                audit["total"],
                audit["revised_total"],
                audit["variance"],
                final_status,
                filename,
                "99.1%",
                final_note,
                ver_json,
                time.time(),
            ),
        )
        conn.commit()
        conn.close()
        created_invoices.append(inv_id)

    extra_msg = f"; додадени {len(created_invoices)} фактури во Бизнис Табла" if created_invoices else ""
    ver_log = f"; Верификација: {verification['orgMatchLabel']} ({verification['score']}/100)"
    db.add_audit_log(
        org_id=org_id,
        actor=actor,
        extension="Ревизија",
        action=f"Прикачен документ {filename} ({ocr_engine}); маскирани {len(masked_tokens)} PII податоци{extra_msg}{ver_log}",
        masked_count=len(masked_tokens),
    )

    state = db.serialize_workspace_state(org_id)
    return {
        "ok": True,
        "documentId": doc_id,
        "ocrEngine": ocr_engine,
        "maskedCount": len(masked_tokens),
        "createdInvoiceId": created_invoices[0] if created_invoices else None,
        "createdInvoicesCount": len(created_invoices),
        "verification": verification,
        "state": state,
    }


@app.post("/api/documents/{doc_id}/confirm-verification")
def confirm_document_verification_route(doc_id: str, body: ApproveRequest) -> dict[str, Any]:
    ok = db.confirm_document_verification(doc_id, body.org_id, body.actor)
    if not ok:
        raise HTTPException(status_code=404, detail="Документот не е пронајден.")
    return {"ok": True, "state": db.serialize_workspace_state(body.org_id)}


@app.get("/api/documents/{doc_id}/anonymised")
def download_anonymised(doc_id: str) -> PlainTextResponse:
    conn = db.get_conn()
    row = conn.execute("SELECT name, masked_text FROM documents WHERE id = ?", (doc_id,)).fetchone()
    conn.close()
    if not row:
        raise HTTPException(status_code=404, detail="Документот не е пронајден.")
    stem = Path(row["name"]).stem
    return PlainTextResponse(
        content=row["masked_text"],
        headers={"Content-Disposition": _content_disposition(f"{stem}_anonimizirano.txt")},
    )


@app.post("/api/invoices/{invoice_id}/approve")
def approve_invoice(invoice_id: str, body: ApproveRequest) -> dict[str, Any]:
    conn = db.get_conn()
    row = conn.execute("SELECT * FROM invoices WHERE id = ? AND org_id = ?", (invoice_id, body.org_id)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Фактурата не е пронајдена.")

    conn.execute(
        """
        UPDATE invoices
        SET status = 'Потврдено', vat_rate = expected_vat_rate, vat = expected_vat, variance = 0
        WHERE id = ? AND org_id = ?
        """,
        (invoice_id, body.org_id),
    )
    conn.commit()
    conn.close()

    safe_id = invoice_id.replace("'", "")
    sql_ref = f"SELECT id, vendor, revised_amount, expected_vat FROM invoices WHERE id = '{safe_id}';"
    db.add_audit_log(
        org_id=body.org_id,
        actor=body.actor,
        extension="Ревизија",
        action=f"Потврден преглед за фактура {invoice_id} ({row['vendor']})",
        sql_query=sql_ref,
        masked_count=0,
    )
    return {"ok": True, "state": db.serialize_workspace_state(body.org_id)}


@app.get("/api/invoices/export.csv")
def export_invoices_csv(org_id: str = "glavna-organizacija") -> StreamingResponse:
    state = db.serialize_workspace_state(org_id)
    buf = io.StringIO()
    buf.write("\ufeff")  # UTF-8 BOM so Excel opens Macedonian Cyrillic cleanly
    writer = csv.writer(buf)
    writer.writerow(["фактура", "добавувач", "категорија", "датум", "основица_мкд", "ддв_стапка", "ддв_мкд", "износ_мкд", "статус"])
    for inv in state["invoices"]:
        amt = inv["revisedAmount"] if inv["status"] == "Потврдено" else inv["amount"]
        writer.writerow(
            [
                inv["id"],
                inv["vendor"],
                inv["deptFull"],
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
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": _content_disposition("tania_biznis_tabla.csv")},
    )


@app.post("/api/audit/chat")
async def audit_chat(req: ChatRequest) -> dict[str, Any]:
    masked_prompt, masked_entities = await litellm_client.detect_and_mask_pii(req.message)
    thread_id = req.thread_id or db.ensure_default_thread(req.org_id)

    db.add_chat_message(
        org_id=req.org_id,
        thread_id=thread_id,
        role="user",
        author=req.actor,
        text=req.message,
        masked_count=len(masked_entities),
    )

    conn = db.get_conn()
    chunk_rows = [
        dict(r)
        for r in conn.execute(
            "SELECT id, doc_name, content, embedding_json FROM chunks WHERE org_id = ?", (req.org_id,)
        ).fetchall()
    ]
    recent_msgs = [
        dict(r)
        for r in conn.execute(
            "SELECT role, text FROM chat_messages WHERE org_id = ? AND thread_id = ? ORDER BY created_at DESC LIMIT 6",
            (req.org_id, thread_id),
        ).fetchall()
    ]
    conn.close()
    recent_msgs.reverse()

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
    context_text = (
        "\n\n".join(f"[{c['doc_name']}]\n{c['content'][:900]}" for c in top_chunks)
        if top_chunks
        else "(Сè уште нема прикачени документи во организацијата.)"
    )

    system_prompt = (
        "Ти си Tania, суверен македонски AI асистент за финансиски операции и ревизија на VEZILKA. "
        "ОДГОВАРАЈ СЕКОГАШ НА ЧИСТ МАКЕДОНСКИ ЈАЗИК (КИРИЛИЦА). "
        "СТРОГО ПРАВИЛО ЗА ДОЛЖИНА: Биди максимално концизна — одговорот во `answer` мора да биде 2 до 4 кратки реченици "
        "или најмногу 4 кратки точки (вкупно под 65 зборови), освен ако корисникот експлицитно не побара детална анализа. "
        "Без воведи, без повторување на прашањето и без празни фрази. "
        "Кога враќаш `sql_query`, НЕ ги набројувај сите редови во `answer` — дај само 1–2 реченици заклучок, бидејќи табелата се прикажува под одговорот. "
        "Никогаш не измислувај бројки; ДДВ разликите означи ги кратко како AI ознака за потврда со сметководител. "
        "Имаш read-only пристап до табелата `invoices` (изолирана за тековната организација) со колони: "
        "(id, vendor, dept, dept_full, date, net, vat_rate, expected_vat_rate, vat, expected_vat, amount, revised_amount, variance, status, file). "
        "Врати САМО валиден JSON со клучеви: "
        "`answer` (краток и чист Markdown на македонски — користи **болдирано** и кратки `- ` точки, под 65 зборови, БЕЗ SQL код во текстот), "
        "`citations` (листа имиња на датотеки), "
        "`sql_query` (опционален SELECT SQL за `invoices`, или null), "
        "`filter_dept` (опционално CLOUD, LOGIS, LEGAL, UTIL, OTHER или null), "
        "`filter_status` (опционално ALL, VERIFIED, FLAGGED)."
    )

    user_context = (
        f"Тековни SQLite метрики: Вкупни обврски {metrics['totalPayables']} МКД, "
        f"Вкупна основица {metrics['totalNet']} МКД, Вкупен ДДВ {metrics['reconciledVat']} МКД, "
        f"Фактури {metrics['totalInvoicesCount']}, Ознаки за проверка {metrics['openFlags']}, "
        f"Прикачени документи {metrics['totalDocumentsCount']}.\n\n"
        f"Пронајдени документи (PII маскирани):\n{context_text}\n\n"
        f"Прашање од корисник (PII маскирано): {masked_prompt}"
    )

    messages = [{"role": "system", "content": system_prompt}]
    for h in recent_msgs[:-1]:
        messages.append({"role": h["role"], "content": h["text"][:1000]})
    messages.append({"role": "user", "content": user_context})

    try:
        raw_reply = await litellm_client.chat_qwen(messages, temperature=0.2)
    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail=f"VEZILKA {litellm_client.QWEN_MODEL} е привремено зафатен ({exc}). Обидете се повторно за неколку секунди.",
        )

    parsed = litellm_client.extract_json_object(raw_reply)
    raw_answer = (parsed.get("answer") if parsed else None) or raw_reply
    answer = re.sub(r"<think>[\s\S]*?</think>", "", str(raw_answer), flags=re.IGNORECASE)
    answer = re.sub(r"```sql[\s\S]*?```", "", answer, flags=re.IGNORECASE)
    answer = re.sub(r"\n{3,}", "\n\n", answer).strip()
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
            sql_result = db.run_readonly_sql(sql_query, org_id=req.org_id)
            safe_sql_logged = sql_query.strip()
        except Exception:
            safe_sql_logged = None

    db.add_chat_message(
        org_id=req.org_id,
        thread_id=thread_id,
        role="assistant",
        author="Tania",
        text=answer,
        sql_query=safe_sql_logged,
        sql_result=sql_result,
        citations=citations[:4],
        masked_count=len(masked_entities),
    )

    db.add_audit_log(
        org_id=req.org_id,
        actor=req.actor,
        extension="Ревизија",
        action=f"Одговорено прашање преку {litellm_client.QWEN_MODEL} ({len(masked_entities)} PII маскирани)",
        sql_query=safe_sql_logged,
        masked_count=len(masked_entities),
    )

    return {
        "ok": True,
        "threadId": thread_id,
        "answer": answer,
        "citations": citations[:4],
        "sql": safe_sql_logged,
        "sqlResult": sql_result,
        "maskedEntities": masked_entities,
        "filterDept": filter_dept,
        "filterStatus": filter_status,
        "state": db.serialize_workspace_state(req.org_id),
    }


def _normalize_wav_peak(audio_bytes: bytes, target_peak_ratio: float = 0.94, max_gain: float = 16.0) -> tuple[bytes, float]:
    """Peak-normalize 16-bit PCM WAV up to -0.5 dBFS without clipping peaks."""
    try:
        with wave.open(io.BytesIO(audio_bytes), "rb") as wf:
            params = wf.getparams()
            if params.sampwidth != 2 or params.nframes == 0:
                return audio_bytes, 0.0
            raw_frames = wf.readframes(params.nframes)
        samples = array.array("h")
        samples.frombytes(raw_frames)
        if not samples:
            return audio_bytes, 0.0
        peak = max(abs(min(samples)), abs(max(samples)))
        if peak < 12:
            return audio_bytes, 0.0
        target_peak = 32767.0 * target_peak_ratio
        gain = min(max_gain, target_peak / float(peak))
        if abs(gain - 1.0) < 0.05:
            return audio_bytes, 0.0
        gain_db = round(20.0 * math.log10(gain), 1)
        out_samples = array.array("h", (max(-32767, min(32767, int(round(s * gain)))) for s in samples))
        buf = io.BytesIO()
        with wave.open(buf, "wb") as out_wf:
            out_wf.setparams(params)
            out_wf.writeframes(out_samples.tobytes())
        return buf.getvalue(), gain_db
    except Exception:
        return audio_bytes, 0.0


@app.post("/api/transcribe/upload")
async def upload_transcription(
    file: UploadFile = File(...),
    org_id: str = Form("glavna-organizacija"),
    actor: str = Form("Администратор"),
    title: str = Form(""),
) -> dict[str, Any]:
    """Whisper ASR + gliner-ner PII Shield + qwen4-13 role recognition + peak-normalized audio saving."""
    audio_bytes = await file.read()
    if not audio_bytes:
        raise HTTPException(status_code=400, detail="Аудио датотеката е празна.")
    if len(audio_bytes) > 20 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Аудио датотеката надминува 20 MB.")

    filename = Path(file.filename or "snimka.wav").name
    ext = Path(filename).suffix.lower() or ".wav"
    audio_gain_db = 0.0
    if ext == ".wav" or (file.content_type and "wav" in file.content_type.lower()):
        audio_bytes, audio_gain_db = _normalize_wav_peak(audio_bytes)

    asr = await litellm_client.transcribe_audio(audio_bytes, filename, file.content_type or "audio/wav")
    raw_text = (asr.get("text") or "").strip()
    lang = str(asr.get("language") or "mk").upper()
    if not raw_text:
        raise HTTPException(status_code=422, detail="Whisper врати празен транскрипт.")

    raw_segments = asr.get("segments") or []
    real_duration = float(asr.get("duration") or 0)
    if real_duration <= 0 and raw_segments:
        real_duration = float(raw_segments[-1].get("end") or 0)
    duration_sec = max(5, round(real_duration)) if real_duration > 0 else max(15, round(len(raw_text.split()) * 0.45))
    duration_str = f"{duration_sec // 60:02d}:{duration_sec % 60:02d}"

    # Build timestamped segment transcript so qwen4-13 sees real pauses & turn boundaries
    if raw_segments:
        seg_lines = []
        prev_end = 0.0
        for s in raw_segments:
            st = float(s.get("start") or 0.0)
            en = float(s.get("end") or st)
            st_fmt = f"{int(st) // 60:02d}:{int(st) % 60:02d}"
            gap = st - prev_end
            gap_note = f" (пауза {gap:.1f}s)" if gap >= 0.7 else ""
            seg_txt = str(s.get("text") or "").strip()
            if seg_txt:
                seg_lines.append(f"[{st_fmt}]{gap_note} {seg_txt}")
            prev_end = en
        structured_source = "\n".join(seg_lines)
    else:
        structured_source = raw_text

    masked_text, masked_entities = await litellm_client.detect_and_mask_pii(structured_source)

    role_prompt = [
        {
            "role": "system",
            "content": (
                "Ти си експерт за дијаризација и анализа на деловни состаноци на македонски јазик. "
                "Внимателно анализирај го PII-маскираниот транскрипт (со временски ознаки и паузи) и РАЗДВОЈ ГИ СИТЕ РАЗЛИЧНИ ГОВОРНИЦИ.\n"
                "КРИТИЧНИ ПРАВИЛА ЗА ПРЕПОЗНАВАЊЕ ГОВОРНИЦИ:\n"
                "1. Секогаш кога еден говорник му се обраќа или го прозива друго лице (пр. '[PERSON_01], ќе те замолам да не известиш...', 'Повели [PERSON_02]', 'Што мислиш ти?'), СЛЕДНАТА реплика што одговара на тоа прашање МОРА да биде од ДРУГ говорник (пр. 'Говорник 2 ([PERSON_01])'), НИКОГАШ истиот 'Говорник 1'!\n"
                "2. Следи промена на тема, поздрав, одговор на прашање, промена на заменки ('јас', 'нашиот тим') и паузи меѓу сегментите за да препознаеш кога зборува Говорник 1, Говорник 2, Говорник 3 итн.\n"
                "3. Додели соодветна реална деловна улога на секој говорник (пр. 'Водител / Менаџер', 'Финансиски аналитичар', 'Сметководител', 'Оперативен директор', 'Добавувач').\n"
                "4. Насловот (`title`), улогите и задачите МОРА да бидат напишани СТРОГО НА МАКЕДОНСКА КИРИЛИЦА (без латиница).\n"
                "5. Зачувај ги точните временски ознаки (`time` во формат MM:SS и `sec` како број секунди) од влезните сегменти.\n"
                "Врати САМО валиден JSON:\n"
                "{\"title\": string, \"turns\": [{\"speaker\": string, \"role\": string, \"time\": \"MM:SS\", \"sec\": number, \"keyDecision\": bool, \"text\": string}], "
                "\"actions\": [{\"label\": string, \"targetLabel\": \"Ревизија\", \"targetExt\": \"audit\"}]}"
            ),
        },
        {"role": "user", "content": masked_text[:7000]},
    ]
    parsed: dict[str, Any] = {}
    try:
        raw_structured = await litellm_client.chat_qwen(role_prompt, temperature=0.15)
        parsed = litellm_client.extract_json_object(raw_structured) or {}
    except Exception:
        parsed = {}

    turns = parsed.get("turns") or [
        {
            "id": "t1",
            "speaker": "Говорник 1",
            "role": "Говорник · Whisper ASR",
            "time": "00:00",
            "sec": 0,
            "keyDecision": True,
            "text": masked_text,
        }
    ]
    for idx, t in enumerate(turns):
        t.setdefault("id", f"t-{idx + 1}")
        sec_val = t.get("sec")
        if sec_val is None and isinstance(t.get("time"), str) and ":" in t["time"]:
            try:
                mm, ss = t["time"].split(":", 1)
                sec_val = int(mm) * 60 + int(ss)
            except Exception:
                sec_val = idx * max(5, duration_sec // max(1, len(turns)))
        sec_int = max(0, int(sec_val or 0))
        t["sec"] = sec_int
        t["time"] = f"{sec_int // 60:02d}:{sec_int % 60:02d}"
        t.setdefault("keyDecision", False)

    actions = parsed.get("actions") or [
        {"id": "act-1", "label": "Провери ги белешките во Ревизија", "targetLabel": "Ревизија", "targetExt": "audit"}
    ]
    for idx, a in enumerate(actions):
        a["id"] = f"act-{int(time.time() * 1000) % 100000}-{idx + 1}"
        a.setdefault("targetLabel", "Ревизија")
        a.setdefault("targetExt", "audit")
        a.setdefault("done", False)

    rec_id = f"СНИМ-{int(time.time()) % 1000:03d}"
    rec_title = title.strip() or parsed.get("title") or Path(filename).stem
    distinct_speakers = {str(t.get("speaker") or "").strip().lower() for t in turns if t.get("speaker")}
    speakers_count = max(1, len(distinct_speakers))

    db.ensure_dirs()
    saved_txt_path = db.TRANSCRIPTS_DIR / f"{rec_id}_{Path(filename).stem}.txt"
    saved_audio_path = db.TRANSCRIPTS_DIR / f"{rec_id}_audio{ext}"
    saved_audio_path.write_bytes(audio_bytes)
    saved_txt_path.write_text(
        f"{rec_id} — {rec_title} ({lang})\n"
        f"Времетраење: {duration_str} | Говорници: {speakers_count} | Маскирани PII: {len(masked_entities)}\n"
        f"------------------------------------------------------------\n"
        + "\n".join(f"[{t['time']}] {t['speaker']} ({t.get('role', '')}): {t['text']}" for t in turns),
        encoding="utf-8",
    )

    conn = db.get_conn()
    conn.execute(
        """
        INSERT INTO recordings
        (id, org_id, langs, status, title, duration, duration_sec, speakers, date_label, masked_count, actions_json, turns_json, file_path, audio_path, audio_gain_db, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            rec_id,
            org_id,
            lang,
            "Транскрибирано",
            rec_title,
            duration_str,
            duration_sec,
            f"{speakers_count} {'говорник' if speakers_count == 1 else 'говорници'}",
            datetime.now().strftime("%d.%m.%Y %H:%M"),
            len(masked_entities),
            json.dumps(actions),
            json.dumps(turns),
            str(saved_txt_path),
            str(saved_audio_path),
            audio_gain_db,
            time.time(),
        ),
    )
    conn.commit()
    conn.close()

    db.add_audit_log(
        org_id=org_id,
        actor=actor,
        extension="Транскрипција",
        action=f"Whisper транскрипција на {filename} → зачувано {saved_txt_path.name} ({speakers_count} говорници, {len(masked_entities)} PII маскирани)",
        masked_count=len(masked_entities),
    )

    return {
        "ok": True,
        "recordingId": rec_id,
        "speakersCount": speakers_count,
        "savedFile": saved_txt_path.name,
        "state": db.serialize_workspace_state(org_id),
    }


@app.delete("/api/transcribe/{rec_id}")
def delete_recording_route(rec_id: str, org_id: str = "glavna-organizacija", actor: str = "Администратор") -> dict[str, Any]:
    deleted_title = db.delete_recording(rec_id, org_id)
    if not deleted_title:
        raise HTTPException(status_code=404, detail="Снимката не е пронајдена.")
    db.add_audit_log(org_id=org_id, actor=actor, extension="Транскрипција", action=f"Избришан транскрипт {rec_id} ({deleted_title})")
    return {"ok": True, "state": db.serialize_workspace_state(org_id)}


class CreateTaskRequest(BaseModel):
    org_id: str = "glavna-organizacija"
    title: str
    notes: str = ""
    assignee: str = "Администратор"
    priority: str = "Среден"
    due_date: str = ""
    source_type: str = "Рачно"
    source_ref: str = ""


class UpdateTaskRequest(BaseModel):
    org_id: str = "glavna-organizacija"
    title: str | None = None
    status: str | None = None
    priority: str | None = None
    assignee: str | None = None
    due_date: str | None = None


@app.post("/api/tasks")
def create_task_route(req: CreateTaskRequest) -> dict[str, Any]:
    try:
        task = db.create_task(
            org_id=req.org_id,
            title=req.title,
            notes=req.notes,
            assignee=req.assignee,
            priority=req.priority,
            due_date=req.due_date,
            source_type=req.source_type,
            source_ref=req.source_ref,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    db.add_audit_log(
        org_id=req.org_id,
        actor=req.assignee,
        extension="Задачи",
        action=f"Креирана задача: {task['title']} ({task['priority']})",
    )
    return {"ok": True, "task": task, "state": db.serialize_workspace_state(req.org_id)}


@app.patch("/api/tasks/{task_id}")
def update_task_route(task_id: str, req: UpdateTaskRequest) -> dict[str, Any]:
    ok = db.update_task(
        task_id=task_id,
        org_id=req.org_id,
        status=req.status,
        priority=req.priority,
        assignee=req.assignee,
        due_date=req.due_date,
        title=req.title,
    )
    if not ok:
        raise HTTPException(status_code=404, detail="Задачата не е пронајдена.")
    return {"ok": True, "state": db.serialize_workspace_state(req.org_id)}


@app.delete("/api/tasks/{task_id}")
def delete_task_route(task_id: str, org_id: str = "glavna-organizacija", actor: str = "Администратор") -> dict[str, Any]:
    deleted = db.delete_task(task_id, org_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Задачата не е пронајдена.")
    db.add_audit_log(org_id=org_id, actor=actor, extension="Задачи", action=f"Избришана задача: {deleted}")
    return {"ok": True, "state": db.serialize_workspace_state(org_id)}


@app.post("/api/tasks/sync-flags")
def sync_flags_to_tasks_route(body: ApproveRequest) -> dict[str, Any]:
    added = db.sync_flagged_invoices_to_tasks(body.org_id, body.actor)
    if added > 0:
        db.add_audit_log(
            org_id=body.org_id,
            actor=body.actor,
            extension="Задачи",
            action=f"Увезени {added} ДДВ ознаки од Ревизија како задачи",
        )
    return {"ok": True, "addedCount": added, "state": db.serialize_workspace_state(body.org_id)}


@app.post("/api/transcribe/{rec_id}/actions/{action_id}/toggle")
def toggle_task_route(rec_id: str, action_id: str, org_id: str = "glavna-organizacija") -> dict[str, Any]:
    ok = db.toggle_recording_action(rec_id, action_id, org_id)
    if not ok:
        raise HTTPException(status_code=404, detail="Задачата не е пронајдена.")
    return {"ok": True, "state": db.serialize_workspace_state(org_id)}


@app.get("/api/transcribe/{rec_id}/audio")
def stream_recording_audio(rec_id: str) -> FileResponse:
    conn = db.get_conn()
    row = conn.execute("SELECT audio_path FROM recordings WHERE id = ?", (rec_id,)).fetchone()
    conn.close()
    if not row or not row["audio_path"] or not Path(row["audio_path"]).exists():
        raise HTTPException(status_code=404, detail="Аудио датотеката не е пронајдена.")
    p = Path(row["audio_path"])
    media_type = mimetypes.guess_type(str(p))[0] or "audio/mpeg"
    return FileResponse(path=str(p), media_type=media_type)


@app.get("/api/transcribe/{rec_id}/download")
def download_transcript(rec_id: str) -> FileResponse:
    conn = db.get_conn()
    row = conn.execute("SELECT file_path FROM recordings WHERE id = ?", (rec_id,)).fetchone()
    conn.close()
    if not row or not row["file_path"] or not Path(row["file_path"]).exists():
        raise HTTPException(status_code=404, detail="Зачуваната датотека не е пронајдена.")
    path = Path(row["file_path"])
    return FileResponse(
        path,
        media_type="text/plain; charset=utf-8",
        headers={"Content-Disposition": _content_disposition(path.name)},
    )


DIST_DIR = Path(__file__).resolve().parent.parent / "dist"
if (DIST_DIR / "assets").exists():
    app.mount("/assets", StaticFiles(directory=DIST_DIR / "assets"), name="assets")


@app.get("/{full_path:path}")
def serve_spa(full_path: str):
    if full_path.startswith("api/"):
        raise HTTPException(status_code=404, detail="API патеката не постои.")
    index_file = DIST_DIR / "index.html"
    if index_file.exists():
        return FileResponse(index_file)
    return PlainTextResponse("Tania серверот е активен. Изградете го фронтендот со `npm run build`.", status_code=200)
