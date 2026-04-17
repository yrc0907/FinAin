import os
from dataclasses import dataclass
from pathlib import Path

from platformdirs import user_data_dir

DEFAULT_APP_SLUG = "finain"
DEFAULT_HOST = "127.0.0.1"
DEFAULT_PORT = 8765


@dataclass(frozen=True)
class RuntimeConfig:
    app_slug: str
    data_dir: Path
    videos_dir: Path
    database_path: Path
    host: str
    port: int


def _normalize_slug(value: str) -> str:
    slug = value.strip().lower()
    return slug or DEFAULT_APP_SLUG


def build_runtime_config() -> RuntimeConfig:
    app_slug = _normalize_slug(os.getenv("FINAIN_APP_SLUG", DEFAULT_APP_SLUG))
    data_dir_override = os.getenv("FINAIN_DATA_DIR", "").strip()
    data_dir = Path(data_dir_override) if data_dir_override else Path(user_data_dir(app_slug, "FinAin"))

    return RuntimeConfig(
        app_slug=app_slug,
        data_dir=data_dir,
        videos_dir=data_dir / "videos",
        database_path=data_dir / f"{app_slug}.sqlite3",
        host=os.getenv("FINAIN_BACKEND_HOST", DEFAULT_HOST).strip() or DEFAULT_HOST,
        port=int(os.getenv("FINAIN_BACKEND_PORT", str(DEFAULT_PORT))),
    )
