import base64
import json
import re
import sqlite3
import time
from typing import Any
from urllib import error, parse, request

DEFAULT_IMAGE_PROVIDER_SETTINGS = {
    "endpoint": "",
    "model": "",
    "key": "",
}
VIEW_PROMPT_ORDER = [
    ("front", "frontPrompt"),
    ("side", "sidePrompt"),
    ("three-quarter", "threeQuarterPrompt"),
    ("expression", "expressionPrompt"),
]


class ImageGenerationError(Exception):
    pass


def init_image_provider_tables(connection: sqlite3.Connection) -> None:
    connection.execute(
        """
        CREATE TABLE IF NOT EXISTS image_provider_settings (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            endpoint TEXT NOT NULL,
            model TEXT NOT NULL,
            api_key TEXT NOT NULL,
            updated_at INTEGER NOT NULL
        )
        """
    )


def get_image_provider_settings(connection: sqlite3.Connection) -> dict[str, str]:
    row = connection.execute(
        "SELECT endpoint, model, api_key FROM image_provider_settings WHERE id = 1",
    ).fetchone()

    if row is None:
        return dict(DEFAULT_IMAGE_PROVIDER_SETTINGS)

    return {
        "endpoint": row["endpoint"],
        "model": row["model"],
        "key": row["api_key"],
    }


def save_image_provider_settings(
    connection: sqlite3.Connection,
    settings: dict[str, str],
) -> dict[str, str]:
    now = int(time.time() * 1000)
    normalized = {
        "endpoint": settings.get("endpoint", "").strip(),
        "model": settings.get("model", "").strip(),
        "key": settings.get("key", "").strip(),
    }

    connection.execute(
        """
        INSERT INTO image_provider_settings (id, endpoint, model, api_key, updated_at)
        VALUES (1, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
            endpoint = excluded.endpoint,
            model = excluded.model,
            api_key = excluded.api_key,
            updated_at = excluded.updated_at
        """,
        (
            normalized["endpoint"],
            normalized["model"],
            normalized["key"],
            now,
        ),
    )
    connection.commit()
    return normalized


def image_provider_settings_complete(settings: dict[str, Any]) -> bool:
    return all(
        isinstance(settings.get(field), str) and settings[field].strip()
        for field in ("endpoint", "model", "key")
    )


def resolve_images_generation_url(endpoint: str) -> str:
    trimmed = endpoint.strip().rstrip("/")

    if not trimmed:
        return ""

    if re.search(r"/images/generations$", trimmed, re.IGNORECASE):
        return trimmed

    if re.search(r"/v\d+$", trimmed, re.IGNORECASE):
        return f"{trimmed}/images/generations"

    return f"{trimmed}/v1/images/generations"


def generate_images(
    settings: dict[str, str],
    prompt_bundle: dict[str, str],
) -> list[dict[str, Any]]:
    endpoint = resolve_images_generation_url(settings.get("endpoint", ""))
    model = settings.get("model", "").strip()
    api_key = settings.get("key", "").strip()

    if not endpoint or not model or not api_key:
        raise ImageGenerationError("IMG config is incomplete.")

    results: list[dict[str, Any]] = []

    for view_type, prompt_key in VIEW_PROMPT_ORDER:
        prompt = prompt_bundle.get(prompt_key, "").strip()

        if not prompt:
            raise ImageGenerationError(f"{view_type} prompt is missing.")

        payload = {
            "model": model,
            "prompt": prompt,
            "n": 1,
            "response_format": "b64_json",
        }
        response_payload = _post_json(endpoint, api_key, payload)
        image_bytes, extension = _extract_image_bytes(response_payload, api_key)
        results.append(
            {
                "viewType": view_type,
                "prompt": prompt,
                "bytes": image_bytes,
                "extension": extension,
            }
        )

    return results


def _post_json(url: str, api_key: str, payload: dict[str, Any]) -> dict[str, Any]:
    request_payload = json.dumps(payload).encode("utf-8")
    http_request = request.Request(
        url,
        data=request_payload,
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {api_key}",
        },
        method="POST",
    )

    try:
        with request.urlopen(http_request, timeout=90) as response:
            return json.loads(response.read().decode("utf-8"))
    except error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="ignore").strip()
        raise ImageGenerationError(detail or f"Provider request failed with HTTP {exc.code}.") from exc
    except error.URLError as exc:
        raise ImageGenerationError("Unable to reach IMG provider.") from exc
    except json.JSONDecodeError as exc:
        raise ImageGenerationError("IMG provider returned invalid JSON.") from exc


def _extract_image_bytes(response_payload: dict[str, Any], api_key: str) -> tuple[bytes, str]:
    data = response_payload.get("data")

    if not isinstance(data, list) or not data:
        raise ImageGenerationError("IMG provider returned no image data.")

    item = data[0]

    if not isinstance(item, dict):
        raise ImageGenerationError("IMG provider returned an invalid image payload.")

    b64_payload = item.get("b64_json")

    if isinstance(b64_payload, str) and b64_payload.strip():
        try:
            return base64.b64decode(b64_payload), ".png"
        except (ValueError, TypeError) as exc:
            raise ImageGenerationError("IMG provider returned invalid base64 image data.") from exc

    image_url = item.get("url")

    if isinstance(image_url, str) and image_url.strip():
        return _download_remote_image(image_url.strip(), api_key)

    raise ImageGenerationError("IMG provider returned neither b64_json nor url.")


def _download_remote_image(url: str, api_key: str) -> tuple[bytes, str]:
    http_request = request.Request(
        url,
        headers={"Authorization": f"Bearer {api_key}"},
        method="GET",
    )

    try:
        with request.urlopen(http_request, timeout=90) as response:
            image_bytes = response.read()
            content_type = response.headers.get("Content-Type", "")
    except error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="ignore").strip()
        raise ImageGenerationError(detail or f"Image download failed with HTTP {exc.code}.") from exc
    except error.URLError as exc:
        raise ImageGenerationError("Unable to download generated image.") from exc

    if not image_bytes:
        raise ImageGenerationError("Downloaded image is empty.")

    return image_bytes, _guess_extension(url, content_type)


def _guess_extension(url: str, content_type: str) -> str:
    parsed = parse.urlparse(url)
    suffix = (parse.unquote(parsed.path).rsplit(".", 1)[-1] if "." in parsed.path else "").lower()

    if suffix in {"png", "jpg", "jpeg", "webp"}:
        return f".{suffix}"

    normalized_content_type = content_type.lower()

    if "jpeg" in normalized_content_type:
        return ".jpg"
    if "webp" in normalized_content_type:
        return ".webp"

    return ".png"
