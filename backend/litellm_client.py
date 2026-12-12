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

# Enforce VEZILKA's rule: 1 concurrent request in parallel per model
_MODEL_LOCKS: dict[tuple[int, str], asyncio.Semaphore] = {}


def _lock_for(model: str) -> asyncio.Semaphore:
    key = (id(asyncio.get_running_loop()), model)
    if key not in _MODEL_LOCKS:
        _MODEL_LOCKS[key] = asyncio.Semaphore(1)
    return _MODEL_LOCKS[key]


def is_configured() -> bool:
    return bool(LITELLM_API_KEY and LITELLM_BASE_URL)


async def _post_json(model: str, path: str, payload: dict[str, Any], timeout: float = 90.0) -> dict[str, Any]:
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
        for attempt in range(5):
            try:
                async with httpx.AsyncClient(timeout=timeout) as client:
                    resp = await client.post(url, headers=headers, json=payload)
                if resp.status_code in (429, 500, 502, 503, 504):
                    retry_after = resp.headers.get("retry-after")
                    wait_s = float(retry_after) if retry_after and retry_after.isdigit() else min(12.0, 2.0 * (attempt + 1))
                    await asyncio.sleep(wait_s)
                    last_err = RuntimeError(f"LiteLLM HTTP {resp.status_code}")
                    continue
                resp.raise_for_status()
                return resp.json()
            except Exception as exc:
                last_err = exc
                if attempt < 4:
                    await asyncio.sleep(min(10.0, 1.5 * (attempt + 1)))
        raise RuntimeError(f"LiteLLM call to {model} failed: {last_err}")


async def _post_multipart(
    model: str, path: str, files: dict[str, Any], data: dict[str, Any], timeout: float = 120.0
) -> dict[str, Any]:
    if not LITELLM_API_KEY:
        raise RuntimeError("LITELLM_API_KEY is not configured")

    headers = {"Authorization": f"Bearer {LITELLM_API_KEY}"}
    url = f"{LITELLM_BASE_URL}{path}"
    sem = _lock_for(model)

    last_err: Exception | None = None
    async with sem:
        for attempt in range(3):
            try:
                async with httpx.AsyncClient(timeout=timeout) as client:
                    resp = await client.post(url, headers=headers, files=files, data=data)
                if resp.status_code in (429, 500, 502, 503, 504):
                    await asyncio.sleep(1.5 * (2**attempt))
                    last_err = RuntimeError(f"LiteLLM HTTP {resp.status_code}")
                    continue
                resp.raise_for_status()
                return resp.json()
            except Exception as exc:
                last_err = exc
                if attempt < 2:
                    await asyncio.sleep(1.2 * (2**attempt))
        raise RuntimeError(f"LiteLLM multipart call to {model} failed: {last_err}")


async def detect_and_mask_pii(text: str) -> tuple[str, list[dict[str, Any]]]:
    """Run gliner-ner + deterministic Macedonian PII patterns before LLM inference."""
    if not text or not text.strip():
        return text, []

    spans: list[dict[str, Any]] = []

    # 1. Deterministic regex patterns (IBAN, Email, MK Tax ID / EMBG, MK phone)
    regex_rules = [
        ("IBAN", re.compile(r"\bMK\d{2}[0-9A-Z]{10,20}\b")),
        ("EMAIL", re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")),
        ("TAX_ID", re.compile(r"\b(?:40\d{11}|\d{13})\b")),
        ("PHONE", re.compile(r"(?:\+389|07\d)[\s\-]?\d{2,3}[\s\-]?\d{3,4}")),
    ]
    for label, pattern in regex_rules:
        for m in pattern.finditer(text):
            spans.append(
                {
                    "text": m.group(0),
                    "label": label,
                    "start": m.start(),
                    "end": m.end(),
                    "score": 1.0,
                    "source": "regex",
                }
            )

    # 2. VEZILKA gliner-ner (chunk to <= 2500 chars to keep fast and reliable)
    snippet = text[:2500]
    if is_configured():
        try:
            data = await _post_json(
                "gliner-ner",
                "/chat/completions",
                {
                    "model": "gliner-ner",
                    "messages": [{"role": "user", "content": snippet}],
                },
                timeout=35.0,
            )
            content = data["choices"][0]["message"].get("content", "")
            parsed = json.loads(content)
            for ent in parsed.get("entities", []):
                if float(ent.get("score", 0)) >= 0.55 and ent.get("text"):
                    raw_label = str(ent.get("label", "ENTITY")).upper().replace(" ", "_")
                    spans.append(
                        {
                            "text": ent["text"],
                            "label": raw_label,
                            "start": int(ent.get("start", -1)),
                            "end": int(ent.get("end", -1)),
                            "score": round(float(ent.get("score", 0.9)), 3),
                            "source": "gliner-ner",
                        }
                    )
        except Exception:
            pass

    # Deduplicate by longest text match first so overlapping tokens stay clean
    unique_by_text: dict[str, dict[str, Any]] = {}
    for sp in sorted(spans, key=lambda x: len(x["text"]), reverse=True):
        key = sp["text"].strip()
        if len(key) < 3:
            continue
        if key not in unique_by_text:
            unique_by_text[key] = sp

    masked = text
    counters: dict[str, int] = {}
    recorded: list[dict[str, Any]] = []

    for original, sp in unique_by_text.items():
        lbl = sp["label"]
        if lbl in ("PERSON", "PER"):
            prefix = "PERSON"
        elif lbl in ("ORGANIZATION", "ORG"):
            prefix = "ORG"
        elif lbl in ("LOCATION", "LOC"):
            prefix = "LOC"
        else:
            prefix = lbl
        counters[prefix] = counters.get(prefix, 0) + 1
        token = f"[{prefix}_{counters[prefix]:02d}]"
        if original in masked:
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
    """Run paddleocr-v8 first; fall back to dots.mocr if needed."""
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
            timeout=60.0,
        )
        pages = res.get("pages", [])
        text = "\n\n".join(p.get("markdown", "") for p in pages if p.get("markdown")).strip()
        if text:
            return text, "paddleocr-v8"
    except Exception:
        pass

    # Fallback to dots.mocr VLM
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
                            "text": "Transcribe all text from this document accurately in Macedonian Cyrillic or English, preserving tables and numbers.",
                        },
                        {"type": "image_url", "image_url": {"url": data_url}},
                    ],
                }
            ],
            "max_tokens": 4096,
        },
        timeout=90.0,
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
        timeout=45.0,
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
    )
    return (res["choices"][0]["message"].get("content") or "").strip()


async def transcribe_audio(audio_bytes: bytes, filename: str, content_type: str) -> dict[str, Any]:
    files = {"file": (filename, audio_bytes, content_type or "audio/wav")}
    data = {"model": "whisper"}
    return await _post_multipart("whisper", "/audio/transcriptions", files=files, data=data, timeout=120.0)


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
