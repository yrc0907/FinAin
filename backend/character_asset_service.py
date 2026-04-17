import json
import shutil
import sqlite3
import time
from pathlib import Path
from typing import Any
from uuid import uuid4

try:
    from .runtime_config import build_runtime_config
except ImportError:
    from runtime_config import build_runtime_config

RUNTIME_CONFIG = build_runtime_config()
WORKFLOW_MEDIA_ROOT = RUNTIME_CONFIG.data_dir / "workflow-media"
CHARACTER_ASSET_MEDIA_ROOT = WORKFLOW_MEDIA_ROOT / "character-assets"
CHARACTER_ASSET_MEDIA_ROOT.mkdir(parents=True, exist_ok=True)


class CharacterAssetNotFoundError(Exception):
    pass


class CharacterAssetValidationError(Exception):
    pass


def init_character_asset_tables(connection: sqlite3.Connection) -> None:
    connection.execute(
        """
        CREATE TABLE IF NOT EXISTS character_assets (
            id TEXT PRIMARY KEY,
            source_project_id TEXT NOT NULL,
            name TEXT NOT NULL,
            template_type TEXT NOT NULL,
            draft_json TEXT NOT NULL,
            prompt_bundle_json TEXT NOT NULL,
            generated_images_json TEXT NOT NULL,
            cover_relative_path TEXT NOT NULL,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL
        )
        """
    )


def list_character_assets(connection: sqlite3.Connection) -> list[dict[str, Any]]:
    rows = connection.execute(
        """
        SELECT id, name, template_type, cover_relative_path, updated_at
        FROM character_assets
        ORDER BY updated_at DESC
        """
    ).fetchall()

    return [
        {
            "id": row["id"],
            "name": row["name"],
            "templateType": row["template_type"],
            "status": "ready",
            "updatedAt": row["updated_at"],
            "updatedLabel": _format_updated_label(row["updated_at"]),
            "coverImageUrl": _build_media_url(row["cover_relative_path"]),
        }
        for row in rows
    ]


def create_character_asset_from_workflow(
    connection: sqlite3.Connection,
    project_id: str,
    workflow_run_id: str,
    draft: dict[str, str],
    prompt_bundle: dict[str, str],
    created_at: int,
) -> dict[str, Any]:
    workflow_images = connection.execute(
        """
        SELECT id, view_type, prompt, relative_path, created_at
        FROM workflow_generated_images
        WHERE workflow_run_id = ?
        ORDER BY created_at ASC, view_type ASC
        """,
        (workflow_run_id,),
    ).fetchall()

    if not workflow_images:
        raise CharacterAssetValidationError("Generated images are required.")

    asset_id = f"character-asset-{uuid4().hex}"
    asset_dir = CHARACTER_ASSET_MEDIA_ROOT / asset_id
    asset_dir.mkdir(parents=True, exist_ok=True)

    copied_images: list[dict[str, Any]] = []

    try:
        for row in workflow_images:
            source_path = WORKFLOW_MEDIA_ROOT / row["relative_path"]

            if not source_path.exists():
                raise CharacterAssetValidationError("Generated image file is missing.")

            extension = source_path.suffix or ".png"
            target_path = asset_dir / f"{row['view_type']}{extension}"
            shutil.copy2(source_path, target_path)
            relative_path = target_path.relative_to(WORKFLOW_MEDIA_ROOT).as_posix()
            copied_images.append(
                {
                    "id": f"{asset_id}-{row['view_type']}",
                    "viewType": row["view_type"],
                    "prompt": row["prompt"],
                    "relativePath": relative_path,
                    "createdAt": row["created_at"],
                }
            )
    except Exception:
        if asset_dir.exists():
            shutil.rmtree(asset_dir)
        raise

    cover_relative_path = copied_images[0]["relativePath"]

    connection.execute(
        """
        INSERT INTO character_assets (
            id,
            source_project_id,
            name,
            template_type,
            draft_json,
            prompt_bundle_json,
            generated_images_json,
            cover_relative_path,
            created_at,
            updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            asset_id,
            project_id,
            draft["name"],
            draft["templateType"],
            json.dumps(draft),
            json.dumps(prompt_bundle),
            json.dumps(copied_images),
            cover_relative_path,
            created_at,
            created_at,
        ),
    )

    return {
        "id": asset_id,
        "name": draft["name"],
        "templateType": draft["templateType"],
        "status": "ready",
        "updatedAt": created_at,
        "updatedLabel": _format_updated_label(created_at),
        "coverImageUrl": _build_media_url(cover_relative_path),
    }


def get_character_asset_detail(connection: sqlite3.Connection, asset_id: str) -> dict[str, Any]:
    row = connection.execute(
        "SELECT * FROM character_assets WHERE id = ?",
        (asset_id,),
    ).fetchone()

    if row is None:
        raise CharacterAssetNotFoundError("Character asset not found.")

    generated_images = json.loads(row["generated_images_json"])

    return {
        "id": row["id"],
        "name": row["name"],
        "templateType": row["template_type"],
        "draft": json.loads(row["draft_json"]),
        "promptBundle": json.loads(row["prompt_bundle_json"]),
        "generatedImages": [
            {
                "id": item["id"],
                "viewType": item["viewType"],
                "prompt": item["prompt"],
                "imageUrl": _build_media_url(item["relativePath"]),
                "createdAt": item["createdAt"],
            }
            for item in generated_images
        ],
        "generatedImageSources": [
            {
                "viewType": item["viewType"],
                "prompt": item["prompt"],
                "bytes": _read_image_bytes(item["relativePath"]),
                "extension": (WORKFLOW_MEDIA_ROOT / item["relativePath"]).suffix or ".png",
            }
            for item in generated_images
        ],
        "coverImageUrl": _build_media_url(row["cover_relative_path"]),
    }


def _read_image_bytes(relative_path: str) -> bytes:
    absolute_path = WORKFLOW_MEDIA_ROOT / relative_path

    if not absolute_path.exists():
        raise CharacterAssetValidationError("Character asset image file is missing.")

    return absolute_path.read_bytes()


def _build_media_url(relative_path: str) -> str:
    normalized = Path(relative_path).as_posix().lstrip("/")
    return f"/workflow-media/{normalized}"


def _format_updated_label(updated_at: int) -> str:
    return time.strftime("%Y-%m-%d", time.localtime(updated_at / 1000))
