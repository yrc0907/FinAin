import json
import shutil
import sqlite3
from pathlib import Path
from typing import Any
from uuid import uuid4

try:
    from .runtime_config import build_runtime_config
except ImportError:
    from runtime_config import build_runtime_config

RUNTIME_CONFIG = build_runtime_config()
WORKFLOW_MEDIA_ROOT = RUNTIME_CONFIG.data_dir / "workflow-media"
WORKFLOW_MEDIA_ROOT.mkdir(parents=True, exist_ok=True)
VIEW_TYPE_ORDER = {
    "front": 0,
    "side": 1,
    "three-quarter": 2,
    "expression": 3,
}


def init_workflow_output_tables(connection: sqlite3.Connection) -> None:
    connection.execute(
        """
        CREATE TABLE IF NOT EXISTS workflow_prompt_bundles (
            workflow_run_id TEXT PRIMARY KEY,
            base_prompt TEXT NOT NULL,
            front_prompt TEXT NOT NULL,
            side_prompt TEXT NOT NULL,
            three_quarter_prompt TEXT NOT NULL,
            expression_prompt TEXT NOT NULL,
            updated_at INTEGER NOT NULL
        )
        """
    )
    connection.execute(
        """
        CREATE TABLE IF NOT EXISTS workflow_generated_images (
            id TEXT PRIMARY KEY,
            workflow_run_id TEXT NOT NULL,
            view_type TEXT NOT NULL,
            prompt TEXT NOT NULL,
            relative_path TEXT NOT NULL,
            created_at INTEGER NOT NULL
        )
        """
    )
    connection.execute(
        """
        CREATE TABLE IF NOT EXISTS workflow_standardization_results (
            workflow_run_id TEXT PRIMARY KEY,
            status TEXT NOT NULL,
            readiness TEXT NOT NULL,
            rig_profile TEXT NOT NULL,
            cover_view_type TEXT NOT NULL,
            issue_count INTEGER NOT NULL,
            issues_json TEXT NOT NULL,
            images_json TEXT NOT NULL,
            updated_at INTEGER NOT NULL
        )
        """
    )


def workflow_media_dir(workflow_run_id: str) -> Path:
    return WORKFLOW_MEDIA_ROOT / workflow_run_id


def workflow_image_generation_dir(workflow_run_id: str) -> Path:
    return workflow_media_dir(workflow_run_id) / "image_generation"


def workflow_standardization_dir(workflow_run_id: str) -> Path:
    return workflow_media_dir(workflow_run_id) / "standardization"


def workflow_media_path(relative_path: str) -> Path:
    return WORKFLOW_MEDIA_ROOT / Path(relative_path)


def clear_workflow_outputs(connection: sqlite3.Connection, workflow_run_id: str) -> None:
    connection.execute(
        "DELETE FROM workflow_prompt_bundles WHERE workflow_run_id = ?",
        (workflow_run_id,),
    )
    target_dir = workflow_media_dir(workflow_run_id)

    clear_generated_images(connection, workflow_run_id)

    if target_dir.exists():
        shutil.rmtree(target_dir)


def get_prompt_bundle(connection: sqlite3.Connection, workflow_run_id: str) -> dict[str, str] | None:
    row = connection.execute(
        """
        SELECT
            base_prompt,
            front_prompt,
            side_prompt,
            three_quarter_prompt,
            expression_prompt
        FROM workflow_prompt_bundles
        WHERE workflow_run_id = ?
        """,
        (workflow_run_id,),
    ).fetchone()

    if row is None:
        return None

    return {
        "basePrompt": row["base_prompt"],
        "frontPrompt": row["front_prompt"],
        "sidePrompt": row["side_prompt"],
        "threeQuarterPrompt": row["three_quarter_prompt"],
        "expressionPrompt": row["expression_prompt"],
    }


def save_prompt_bundle(
    connection: sqlite3.Connection,
    workflow_run_id: str,
    bundle: dict[str, str],
    updated_at: int,
) -> None:
    connection.execute(
        """
        INSERT INTO workflow_prompt_bundles (
            workflow_run_id,
            base_prompt,
            front_prompt,
            side_prompt,
            three_quarter_prompt,
            expression_prompt,
            updated_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(workflow_run_id) DO UPDATE SET
            base_prompt = excluded.base_prompt,
            front_prompt = excluded.front_prompt,
            side_prompt = excluded.side_prompt,
            three_quarter_prompt = excluded.three_quarter_prompt,
            expression_prompt = excluded.expression_prompt,
            updated_at = excluded.updated_at
        """,
        (
            workflow_run_id,
            bundle["basePrompt"],
            bundle["frontPrompt"],
            bundle["sidePrompt"],
            bundle["threeQuarterPrompt"],
            bundle["expressionPrompt"],
            updated_at,
        ),
    )


def get_generated_images(connection: sqlite3.Connection, workflow_run_id: str) -> list[dict[str, Any]]:
    items = [
        {
            "id": row["id"],
            "viewType": row["view_type"],
            "prompt": row["prompt"],
            "imageUrl": _build_image_url(row["relative_path"]),
            "createdAt": row["created_at"],
        }
        for row in get_generated_image_records(connection, workflow_run_id)
    ]
    items.sort(key=lambda item: VIEW_TYPE_ORDER.get(item["viewType"], 99))
    return items


def get_generated_image_records(connection: sqlite3.Connection, workflow_run_id: str) -> list[sqlite3.Row]:
    rows = connection.execute(
        """
        SELECT id, view_type, prompt, relative_path, created_at
        FROM workflow_generated_images
        WHERE workflow_run_id = ?
        ORDER BY created_at ASC, view_type ASC
        """,
        (workflow_run_id,),
    ).fetchall()
    return sorted(rows, key=lambda row: VIEW_TYPE_ORDER.get(row["view_type"], 99))


def get_standardization_result(
    connection: sqlite3.Connection, workflow_run_id: str
) -> dict[str, Any] | None:
    row = connection.execute(
        """
        SELECT
            status,
            readiness,
            rig_profile,
            cover_view_type,
            issue_count,
            issues_json,
            images_json,
            updated_at
        FROM workflow_standardization_results
        WHERE workflow_run_id = ?
        """,
        (workflow_run_id,),
    ).fetchone()

    if row is None:
        return None

    return {
        "status": row["status"],
        "readiness": row["readiness"],
        "rigProfile": row["rig_profile"],
        "coverViewType": row["cover_view_type"],
        "issueCount": int(row["issue_count"] or 0),
        "issues": json.loads(row["issues_json"]),
        "standardizedImages": json.loads(row["images_json"]),
        "updatedAt": row["updated_at"],
    }


def clear_generated_images(connection: sqlite3.Connection, workflow_run_id: str) -> None:
    connection.execute(
        "DELETE FROM workflow_generated_images WHERE workflow_run_id = ?",
        (workflow_run_id,),
    )
    image_dir = workflow_image_generation_dir(workflow_run_id)

    if image_dir.exists():
        shutil.rmtree(image_dir)

    clear_standardization_outputs(connection, workflow_run_id)
    _cleanup_workflow_media_dir(workflow_run_id)


def save_generated_images(
    connection: sqlite3.Connection,
    workflow_run_id: str,
    generated_images: list[dict[str, Any]],
    created_at: int,
) -> None:
    clear_generated_images(connection, workflow_run_id)
    image_dir = workflow_image_generation_dir(workflow_run_id)
    image_dir.mkdir(parents=True, exist_ok=True)

    try:
        for item in generated_images:
            view_type = item["viewType"]
            extension = _normalize_extension(item.get("extension", ".png"))
            file_name = f"{view_type}{extension}"
            file_path = image_dir / file_name
            file_path.write_bytes(item["bytes"])
            relative_path = file_path.relative_to(WORKFLOW_MEDIA_ROOT).as_posix()

            connection.execute(
                """
                INSERT INTO workflow_generated_images (
                    id,
                    workflow_run_id,
                    view_type,
                    prompt,
                    relative_path,
                    created_at
                ) VALUES (?, ?, ?, ?, ?, ?)
                """,
                (
                    f"workflow-image-{uuid4().hex}",
                    workflow_run_id,
                    view_type,
                    item["prompt"],
                    relative_path,
                    created_at,
                ),
            )
    except Exception:
        clear_generated_images(connection, workflow_run_id)
        raise


def save_standardization_result(
    connection: sqlite3.Connection,
    workflow_run_id: str,
    result: dict[str, Any],
    updated_at: int,
) -> None:
    connection.execute(
        """
        INSERT INTO workflow_standardization_results (
            workflow_run_id,
            status,
            readiness,
            rig_profile,
            cover_view_type,
            issue_count,
            issues_json,
            images_json,
            updated_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(workflow_run_id) DO UPDATE SET
            status = excluded.status,
            readiness = excluded.readiness,
            rig_profile = excluded.rig_profile,
            cover_view_type = excluded.cover_view_type,
            issue_count = excluded.issue_count,
            issues_json = excluded.issues_json,
            images_json = excluded.images_json,
            updated_at = excluded.updated_at
        """,
        (
            workflow_run_id,
            result["status"],
            result["readiness"],
            result["rigProfile"],
            result["coverViewType"],
            result["issueCount"],
            _json_dumps(result["issues"]),
            _json_dumps(result["standardizedImages"]),
            updated_at,
        ),
    )


def clear_standardization_outputs(connection: sqlite3.Connection, workflow_run_id: str) -> None:
    connection.execute(
        "DELETE FROM workflow_standardization_results WHERE workflow_run_id = ?",
        (workflow_run_id,),
    )
    target_dir = workflow_standardization_dir(workflow_run_id)

    if target_dir.exists():
        shutil.rmtree(target_dir)

    _cleanup_workflow_media_dir(workflow_run_id)


def _build_image_url(relative_path: str) -> str:
    normalized = Path(relative_path).as_posix().lstrip("/")
    return f"/workflow-media/{normalized}"


def _json_dumps(value: Any) -> str:
    return json.dumps(value)


def _normalize_extension(extension: str) -> str:
    normalized = extension.strip().lower()

    if normalized in {".png", ".jpg", ".jpeg", ".webp"}:
        return normalized

    return ".png"


def _cleanup_workflow_media_dir(workflow_run_id: str) -> None:
    root_dir = workflow_media_dir(workflow_run_id)

    if root_dir.exists() and not any(root_dir.iterdir()):
        root_dir.rmdir()
