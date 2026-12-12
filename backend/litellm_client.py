import asyncio
import base64
import json
import os
import re
from pathlib import Path
from typing import Any

import httpx


def _load_dotenv_if_present() -> None:
    env_file = Path(__file__).resolve().parent.parent / ".env"
    if not env_file.exists():
        return
    for raw in env_file.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        os.environ.setdefault(k.strip(), v.strip())


_load_dotenv_if_present()

LITELLM_BASE_URL = os.environ.get("LITELLM_BASE_URL", "https://litellm.vezilka.ai/v1").rstrip("/")
LITELLM_API_KEY = os.environ.get("LITELLM_API_KEY", "")
QWEN_MODEL = os.environ.get("QWEN_MODEL", "qwen4-13")

# Enforce VEZILKA's rule: 1 concurrent request in parallel per model (loop-safe)
_MODEL_LOCKS: dict[tuple[int, str], asyncio.Semaphore] = {}

# Strict PII allowlist (LPDP / GDPR personal data ONLY — NEVER mask organizations, dates, locations, or amounts)
ALLOWED_NER_PII_LABELS = {
    "PERSON",
    "PER",
    "FULL_NAME",
    "FIRST_NAME",
    "LAST_NAME",
    "PASSPORT",
    "ID_NUMBER",
    "CREDIT_CARD",
    "SSN",
    "EMBG",
    "EMAIL",
    "PHONE",
    "PHONE_NUMBER",
    "IBAN",
    "BANK_ACCOUNT",
}

# Corporate, legal, date, and invoice guards so org names & dates are NEVER mistakenly masked as PERSON
NON_PII_GUARD_RE = re.compile(
    r"("
    r"\b(?:ДООЕЛ|ДОО|АД|ЈП|ДОЕЛ|Општина|Министерство|Друштво|Канцеларија|Центар|"
    r"Системи|Логистика|Шпедиција|Инфраструктура|Снабдување|Маркет|Софтвер|Лабс|"
    r"Холдинг|Банка|Принт|Дизајн|Транс|Флота|Консалтинг|Ревизија|Кетеринг|Настани|"
    r"Комунални|Услуги|Одржување|Секјурити|Енерџи|Агро|Дата|Клауд|Експрес|Карго|"
    r"DOOEL|DOO|AD|LLC|LTD|INC|GMBH|CLOUD|LOGIS|LEGAL|UTIL|OTHER)\b"
    r"|\b\d{1,2}[./\-]\d{1,2}[./\-]\d{2,4}\b"
    r"|\b\d{4}[./\-]\d{1,2}[./\-]\d{1,2}\b"
    r"|\b(?:FAK|INV|ФАК|СНИМ)[-\s#]*[A-Z0-9\-]+\b"
    r"|\b(?:МКД|MKD|ДДВ|VAT|ЕДБ|IBAN)\b"
    r"|\b(?:јануари|февруари|март|април|мај|јуни|јули|август|септември|октомври|ноември|декември)\b"
    r")",
    re.IGNORECASE,
)

# Explicit Macedonian contact-person fallback when gliner-ner is temporarily unavailable
CONTACT_PERSON_RE = re.compile(
    r"(?:Лице\s+за\s+контакт|Контакт(?:\s+лице)?|Contact)\s*[:\-]\s*"
    r"([А-ШЃЅЈЉЊЌЏA-Z][а-шѓѕјљњќџa-z]{2,}\s+[А-ШЃЅЈЉЊЌЏA-Z][а-шѓѕјљњќџa-z]{2,})"
)


def _lock_for(model: str) -> asyncio.Semaphore:
    key = (id(asyncio.get_running_loop()), model)
    if key not in _MODEL_LOCKS:
        _MODEL_LOCKS[key] = asyncio.Semaphore(1)
    return _MODEL_LOCKS[key]


def is_configured() -> bool:
    return bool(LITELLM_API_KEY and LITELLM_BASE_URL)


async def _post_json(
    model: str,
    path: str,
    payload: dict[str, Any],
    timeout: float = 90.0,
    max_attempts: int = 5,
) -> dict[str, Any]:
    if not LITELLM_API_KEY:
        raise RuntimeError("LITELLM_API_KEY is not configured")

    headers = {
        "Authorization": f"Bearer {LITELLM_API_KEY}",
        "Content-Type": "application/json",
    }
    url = f"{LITELLM_BASE_URL}{path}"
    sem = _lock_for(model)

    last_err: Exception | None = None
    async with sem:
        for attempt in range(max_attempts):
            try:
                async with httpx.AsyncClient(timeout=timeout) as client:
                    resp = await client.post(url, headers=headers, json=payload)
                if resp.status_code in (429, 500, 502, 503, 504):
                    last_err = RuntimeError(f"LiteLLM HTTP {resp.status_code}")
                    if attempt < max_attempts - 1:
                        retry_after = resp.headers.get("retry-after")
                        wait_s = (
                            float(retry_after)
                            if retry_after and retry_after.isdigit()
                            else min(12.0, 2.0 * (attempt + 1))
                        )
                        await asyncio.sleep(wait_s)
                    continue
                resp.raise_for_status()
                return resp.json()
            except Exception as exc:
                last_err = exc
                if attempt < max_attempts - 1:
                    await asyncio.sleep(min(8.0, 1.5 * (attempt + 1)))
        raise RuntimeError(f"LiteLLM call to {model} failed: {last_err}")


async def _post_multipart(
    model: str,
    path: str,
    files: dict[str, Any],
    data: dict[str, Any],
    timeout: float = 120.0,
    max_attempts: int = 4,
) -> dict[str, Any]:
    if not LITELLM_API_KEY:
        raise RuntimeError("LITELLM_API_KEY is not configured")

    headers = {"Authorization": f"Bearer {LITELLM_API_KEY}"}
    url = f"{LITELLM_BASE_URL}{path}"
    sem = _lock_for(model)

    last_err: Exception | None = None
    async with sem:
        for attempt in range(max_attempts):
            try:
                async with httpx.AsyncClient(timeout=timeout) as client:
                    resp = await client.post(url, headers=headers, files=files, data=data)
                if resp.status_code in (429, 500, 502, 503, 504):
                    last_err = RuntimeError(f"LiteLLM HTTP {resp.status_code}")
                    if attempt < max_attempts - 1:
                        await asyncio.sleep(min(10.0, 2.0 * (attempt + 1)))
                    continue
                resp.raise_for_status()
                return resp.json()
            except Exception as exc:
                last_err = exc
                if attempt < max_attempts - 1:
                    await asyncio.sleep(min(8.0, 1.5 * (attempt + 1)))
        raise RuntimeError(f"LiteLLM multipart call to {model} failed: {last_err}")


def _is_safe_pii_candidate(text_span: str, label: str) -> bool:
    s = text_span.strip()
    if len(s) < 4:
        return False
    if label in ("IBAN", "EMAIL", "TAX_ID", "EMBG", "PHONE"):
        return True
    # Reject anything resembling an org/company name, date, invoice ID, or currency
    if NON_PII_GUARD_RE.search(s):
        return False
    # Reject pure numbers or symbols
    if not any(ch.isalpha() for ch in s):
        return False
    # For PERSON from NER, require >= 2 words or >= 6 chars (avoid random single words)
    if label in ("PERSON", "PER", "FULL_NAME") and " " not in s and len(s) < 6:
        return False
    return True


async def detect_and_mask_pii(text: str) -> tuple[str, list[dict[str, Any]]]:
    """Mask ONLY true personal data (person names, emails, MK phones, IBANs, 13-digit EMBG/tax IDs).
    Explicitly preserves organization/vendor names, invoice dates, locations, and financial amounts."""
    if not text or not text.strip():
        return text, []

    spans: list[dict[str, Any]] = []

    # 1. Deterministic regex patterns (always instant, works even if gliner-ner returns 502)
    regex_rules = [
        ("IBAN", re.compile(r"\bMK\d{2}[0-9A-Z]{10,20}\b")),
        ("EMAIL", re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")),
        ("TAX_ID", re.compile(r"(?<![.\-\d])(?:40\d{11}|\d{13})(?![.\-\d])")),
        ("PHONE", re.compile(r"(?:\+389[\s\-]?7\d[\s\-]?\d{3}[\s\-]?\d{3}|\b07\d[\s\-]?\d{3}[\s\-]?\d{3}\b)")),
    ]
    for label, pattern in regex_rules:
        for m in pattern.finditer(text):
            spans.append(
                {
                    "text": m.group(0),
                    "label": label,
                    "score": 1.0,
                    "source": "regex",
                }
            )

    # Explicit Macedonian contact person line fallback
    for m in CONTACT_PERSON_RE.finditer(text):
        person_name = m.group(1).strip()
        if _is_safe_pii_candidate(person_name, "PERSON"):
            spans.append(
                {
                    "text": person_name,
                    "label": "PERSON",
                    "score": 0.99,
                    "source": "regex-contact",
                }
            )

    # 2. VEZILKA gliner-ner (strict PII allowlist + fast fallback so 502 never hangs uploads)
    if is_configured():
        chunks = [text[i : i + 2400] for i in range(0, min(len(text), 9600), 2400)]
        for chunk in chunks:
            try:
                data = await _post_json(
                    "gliner-ner",
                    "/chat/completions",
                    {
                        "model": "gliner-ner",
                        "messages": [{"role": "user", "content": chunk}],
                    },
                    timeout=12.0,
                    max_attempts=2,
                )
                content = data["choices"][0]["message"].get("content", "")
                parsed = json.loads(content)
                for ent in parsed.get("entities", []):
                    score = float(ent.get("score", 0))
                    raw_label = str(ent.get("label", "")).upper().replace(" ", "_")
                    ent_text = str(ent.get("text") or "").strip()
                    if score < 0.65 or raw_label not in ALLOWED_NER_PII_LABELS:
                        continue
                    if not _is_safe_pii_candidate(ent_text, raw_label):
                        continue
                    spans.append(
                        {
                            "text": ent_text,
                            "label": raw_label,
                            "score": round(score, 3),
                            "source": "gliner-ner",
                        }
                    )
            except Exception:
                # If gliner-ner is temporarily 502/unavailable, stop retrying remaining chunks and rely on regex
                break

    # Deduplicate by longest match first
    unique_by_text: dict[str, dict[str, Any]] = {}
    for sp in sorted(spans, key=lambda x: len(x["text"]), reverse=True):
        key = sp["text"].strip()
        if key and key not in unique_by_text:
            unique_by_text[key] = sp

    masked = text
    counters: dict[str, int] = {}
    recorded: list[dict[str, Any]] = []

    for original, sp in unique_by_text.items():
        lbl = sp["label"]
        if lbl in ("PERSON", "PER", "FULL_NAME", "FIRST_NAME", "LAST_NAME"):
            prefix = "PERSON"
        elif lbl in ("PHONE", "PHONE_NUMBER"):
            prefix = "PHONE"
        elif lbl in ("IBAN", "BANK_ACCOUNT"):
            prefix = "IBAN"
        elif lbl in ("TAX_ID", "EMBG"):
            prefix = "TAX_ID"
        else:
            prefix = lbl

        if original in masked:
            counters[prefix] = counters.get(prefix, 0) + 1
            token = f"[{prefix}_{counters[prefix]:02d}]"
            masked = masked.replace(original, token)
            recorded.append(
                {
                    "token": token,
                    "label": prefix,
                    "score": sp["score"],
                    "source": sp["source"],
                }
            )

    return masked, recorded


async def ocr_image_bytes(image_bytes: bytes, mime_type: str = "image/png") -> tuple[str, str]:
    """Run paddleocr-v8 first; fall back quickly to dots.mocr if unavailable."""
    b64 = base64.b64encode(image_bytes).decode("ascii")
    data_url = f"data:{mime_type};base64,{b64}"

    try:
        res = await _post_json(
            "paddleocr-v8",
            "/ocr",
            {
                "model": "paddleocr-v8",
                "document": {"type": "image_url", "image_url": data_url},
            },
            timeout=45.0,
            max_attempts=2,
        )
        pages = res.get("pages", [])
        text = "\n\n".join(p.get("markdown", "") for p in pages if p.get("markdown")).strip()
        if text:
            return text, "paddleocr-v8"
    except Exception:
        pass

    res2 = await _post_json(
        "dots.mocr",
        "/chat/completions",
        {
            "model": "dots.mocr",
            "messages": [
                {
                    "role": "user",
                    "content": [
                        {
                            "type": "text",
                            "text": "Transcribe all text from this document accurately in Macedonian Cyrillic or English, preserving tables, vendor names, dates, and numbers.",
                        },
                        {"type": "image_url", "image_url": {"url": data_url}},
                    ],
                }
            ],
            "max_tokens": 4096,
        },
        timeout=90.0,
        max_attempts=3,
    )
    text2 = (res2["choices"][0]["message"].get("content") or "").strip()
    return text2, "dots.mocr"


async def embed_texts(texts: list[str]) -> list[list[float]]:
    if not texts:
        return []
    res = await _post_json(
        "qwen3-embedding-0.6b",
        "/embeddings",
        {"model": "qwen3-embedding-0.6b", "input": texts},
        timeout=30.0,
        max_attempts=3,
    )
    return [item["embedding"] for item in res.get("data", [])]


def _compact_messages(messages: list[dict[str, str]], max_chars: int = 120000) -> list[dict[str, str]]:
    """Respect VEZILKA 50% context compaction rule by trimming old middle turns."""
    total = sum(len(m.get("content", "")) for m in messages)
    if total <= max_chars or len(messages) <= 4:
        return messages
    system = [m for m in messages if m.get("role") == "system"]
    rest = [m for m in messages if m.get("role") != "system"]
    return system + rest[-6:]


async def chat_qwen(messages: list[dict[str, str]], temperature: float = 0.2) -> str:
    """Call team's qwen4-13 with required max_tokens >= 32768 (thinking model rule)."""
    compacted = _compact_messages(messages)
    res = await _post_json(
        QWEN_MODEL,
        "/chat/completions",
        {
            "model": QWEN_MODEL,
            "messages": compacted,
            "temperature": temperature,
            "max_tokens": 32768,
        },
        timeout=120.0,
        max_attempts=5,
    )
    return (res["choices"][0]["message"].get("content") or "").strip()


async def transcribe_audio(audio_bytes: bytes, filename: str, content_type: str) -> dict[str, Any]:
    files = {"file": (filename, audio_bytes, content_type or "audio/wav")}
    data = {"model": "whisper", "response_format": "verbose_json"}
    try:
        return await _post_multipart("whisper", "/audio/transcriptions", files=files, data=data, timeout=120.0)
    except Exception:
        return await _post_multipart(
            "whisper",
            "/audio/transcriptions",
            files={"file": (filename, audio_bytes, content_type or "audio/wav")},
            data={"model": "whisper"},
            timeout=120.0,
        )


def extract_json_object(raw: str) -> dict[str, Any] | None:
    """Safely parse a JSON object even if wrapped in markdown fences."""
    text = raw.strip()
    fence = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", text, re.DOTALL)
    if fence:
        text = fence.group(1)
    else:
        start = text.find("{")
        end = text.rfind("}")
        if start != -1 and end != -1 and end > start:
            text = text[start : end + 1]
    try:
        parsed = json.loads(text)
        return parsed if isinstance(parsed, dict) else None
    except Exception:
        return None
