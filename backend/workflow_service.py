import json
import time
from typing import Any
from uuid import uuid4

try:
    from .character_asset_service import (
        CharacterAssetNotFoundError,
        CharacterAssetValidationError,
        create_character_asset_from_workflow,
        get_character_asset_detail,
        list_character_assets,
    )
    from .image_provider_service import (
        ImageGenerationError,
        generate_images,
        get_image_provider_settings,
        image_provider_settings_complete,
    )
    from .prompt_template_service import build_prompt_bundle
    from .standardization_service import (
        StandardizationExecutionError,
        StandardizationValidationError,
        standardize_generated_images,
    )
    from .workflow_definitions import (
        DEFAULT_DRAFT,
        NODE_DEFINITIONS,
        RUNNING_ACTIVITY_BY_NODE_ID,
        build_nodes,
        definition_by_node_id,
    )
    from .workflow_output_service import (
        clear_generated_images,
        clear_workflow_outputs,
        get_generated_images,
        get_prompt_bundle,
        get_standardization_result,
        save_generated_images,
        save_prompt_bundle,
    )
except ImportError:
    from character_asset_service import (
        CharacterAssetNotFoundError,
        CharacterAssetValidationError,
        create_character_asset_from_workflow,
        get_character_asset_detail,
        list_character_assets,
    )
    from image_provider_service import (
        ImageGenerationError,
        generate_images,
        get_image_provider_settings,
        image_provider_settings_complete,
    )
    from prompt_template_service import build_prompt_bundle
    from standardization_service import (
        StandardizationExecutionError,
        StandardizationValidationError,
        standardize_generated_images,
    )
    from workflow_definitions import (
        DEFAULT_DRAFT,
        NODE_DEFINITIONS,
        RUNNING_ACTIVITY_BY_NODE_ID,
        build_nodes,
        definition_by_node_id,
    )
    from workflow_output_service import (
        clear_generated_images,
        clear_workflow_outputs,
        get_generated_images,
        get_prompt_bundle,
        get_standardization_result,
        save_generated_images,
        save_prompt_bundle,
    )

DEFAULT_ACTIVITY_LABEL = "Draft ready"
COMPLETED_ACTIVITY_LABEL = "Character asset ready"


class ProjectNotFoundError(Exception):
    pass


class WorkflowConflictError(Exception):
    pass


class WorkflowPrerequisiteError(WorkflowConflictError):
    pass


class WorkflowExecutionError(Exception):
    pass


def init_workflow_tables(connection: Any) -> None:
    connection.execute(
        """
        CREATE TABLE IF NOT EXISTS workflow_runs (
            id TEXT PRIMARY KEY,
            project_id TEXT NOT NULL UNIQUE,
            draft_name TEXT NOT NULL,
            draft_concept TEXT NOT NULL,
            draft_style TEXT NOT NULL,
            draft_template_type TEXT NOT NULL,
            activity_label TEXT NOT NULL,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL
        )
        """
    )

    connection.execute(
        """
        CREATE TABLE IF NOT EXISTS workflow_node_runs (
            id TEXT PRIMARY KEY,
            workflow_run_id TEXT NOT NULL,
            node_id TEXT NOT NULL,
            node_type TEXT NOT NULL,
            sequence_index INTEGER NOT NULL,
            title TEXT NOT NULL,
            summary TEXT NOT NULL,
            status TEXT NOT NULL,
            output TEXT NOT NULL,
            fields_json TEXT NOT NULL,
            run_count INTEGER NOT NULL DEFAULT 0,
            last_run_at INTEGER,
            updated_at INTEGER NOT NULL,
            UNIQUE(workflow_run_id, node_id)
        )
        """
    )


def get_or_create_workflow_state(connection: Any, project_id: str) -> dict[str, Any]:
    workflow_id = _ensure_workflow(connection, project_id)
    return _load_workflow_state(connection, workflow_id)


def update_workflow_draft(connection: Any, project_id: str, patch: dict[str, str]) -> dict[str, Any]:
    workflow_id = _ensure_workflow(connection, project_id)
    workflow_row = _fetch_workflow_row(connection, workflow_id)
    draft = _serialize_draft(workflow_row)
    draft.update({key: value for key, value in patch.items() if value is not None})
    now = _now_ms()

    connection.execute(
        """
        UPDATE workflow_runs
        SET draft_name = ?, draft_concept = ?, draft_style = ?, draft_template_type = ?,
            activity_label = ?, updated_at = ?
        WHERE id = ?
        """,
        (
            draft["name"],
            draft["concept"],
            draft["style"],
            draft["templateType"],
            "Draft updated",
            now,
            workflow_id,
        ),
    )
    clear_workflow_outputs(connection, workflow_id)
    _replace_node_rows(connection, workflow_id, draft, now)
    connection.commit()

    return _load_workflow_state(connection, workflow_id)


def save_current_character_asset(connection: Any, project_id: str) -> dict[str, Any]:
    workflow_id = _ensure_workflow(connection, project_id)
    workflow_row = _fetch_workflow_row(connection, workflow_id)
    prompt_bundle = get_prompt_bundle(connection, workflow_id)
    generated_images = get_generated_images(connection, workflow_id)

    if prompt_bundle is None or not generated_images:
        raise WorkflowPrerequisiteError("Prompt bundle and generated images are required.")

    now = _now_ms()

    try:
        create_character_asset_from_workflow(
            connection,
            project_id,
            workflow_id,
            _serialize_draft(workflow_row),
            prompt_bundle,
            now,
        )
    except CharacterAssetValidationError as exc:
        raise WorkflowPrerequisiteError(str(exc)) from exc

    connection.execute(
        "UPDATE workflow_runs SET activity_label = ?, updated_at = ? WHERE id = ?",
        ("Character asset saved", now, workflow_id),
    )
    connection.commit()
    return _load_workflow_state(connection, workflow_id)


def apply_character_asset(connection: Any, project_id: str, asset_id: str) -> dict[str, Any]:
    workflow_id = _ensure_workflow(connection, project_id)
    asset = get_character_asset_detail(connection, asset_id)
    draft = asset["draft"]
    now = _now_ms()

    connection.execute(
        """
        UPDATE workflow_runs
        SET draft_name = ?, draft_concept = ?, draft_style = ?, draft_template_type = ?,
            activity_label = ?, updated_at = ?
        WHERE id = ?
        """,
        (
            draft["name"],
            draft["concept"],
            draft["style"],
            draft["templateType"],
            RUNNING_ACTIVITY_BY_NODE_ID["node-standardization"],
            now,
            workflow_id,
        ),
    )
    clear_workflow_outputs(connection, workflow_id)
    _replace_node_rows(connection, workflow_id, draft, now)
    save_prompt_bundle(connection, workflow_id, asset["promptBundle"], now)
    save_generated_images(connection, workflow_id, asset["generatedImageSources"], now)
    _hydrate_workflow_from_character_asset(connection, workflow_id, now)
    connection.commit()
    return _load_workflow_state(connection, workflow_id)


def run_selected_node(connection: Any, project_id: str, node_id: str) -> dict[str, Any]:
    workflow_id = _ensure_workflow(connection, project_id)
    node_rows = _fetch_node_rows(connection, workflow_id)
    active_row = next((row for row in node_rows if row["status"] in {"ready", "running", "failed"}), None)

    if active_row is None:
        raise WorkflowConflictError("Workflow is already complete.")

    if active_row["node_id"] != node_id:
        raise WorkflowConflictError("Only the active node can run.")

    now = _now_ms()
    try:
        _run_node_side_effects(connection, workflow_id, active_row, now)
    except WorkflowPrerequisiteError as exc:
        _mark_node_failed(connection, workflow_id, active_row["id"], str(exc), now)
        connection.commit()
        raise
    except WorkflowExecutionError as exc:
        _mark_node_failed(connection, workflow_id, active_row["id"], str(exc), now)
        connection.commit()
        raise

    current_definition = definition_by_node_id(active_row["node_id"])
    connection.execute(
        """
        UPDATE workflow_node_runs
        SET status = ?, output = ?, run_count = run_count + 1, last_run_at = ?, updated_at = ?
        WHERE id = ?
        """,
        (
            "success",
            current_definition.success_output or active_row["output"],
            now,
            now,
            active_row["id"],
        ),
    )

    active_index = int(active_row["sequence_index"])
    next_definition = NODE_DEFINITIONS[active_index + 1] if active_index + 1 < len(NODE_DEFINITIONS) else None
    activity_label = COMPLETED_ACTIVITY_LABEL

    if next_definition is not None:
        connection.execute(
            """
            UPDATE workflow_node_runs
            SET status = ?, output = ?, fields_json = ?, updated_at = ?
            WHERE workflow_run_id = ? AND node_id = ?
            """,
            (
                "running",
                next_definition.running_output or next_definition.idle_output,
                json.dumps(next_definition.running_fields or next_definition.idle_fields),
                now,
                workflow_id,
                next_definition.node_id,
            ),
        )
        activity_label = RUNNING_ACTIVITY_BY_NODE_ID[next_definition.node_id]

    connection.execute(
        "UPDATE workflow_runs SET activity_label = ?, updated_at = ? WHERE id = ?",
        (activity_label, now, workflow_id),
    )
    connection.commit()

    return _load_workflow_state(connection, workflow_id)


def _run_node_side_effects(connection: Any, workflow_id: str, active_row: Any, updated_at: int) -> None:
    if active_row["node_type"] == "prompt_build":
        workflow_row = _fetch_workflow_row(connection, workflow_id)
        bundle = build_prompt_bundle(_serialize_draft(workflow_row))
        save_prompt_bundle(connection, workflow_id, bundle, updated_at)
        return

    if active_row["node_type"] == "standardization":
        workflow_row = _fetch_workflow_row(connection, workflow_id)

        try:
            standardize_generated_images(
                connection,
                workflow_id,
                _serialize_draft(workflow_row),
                updated_at,
            )
        except StandardizationValidationError as exc:
            raise WorkflowPrerequisiteError(str(exc)) from exc
        except StandardizationExecutionError as exc:
            raise WorkflowExecutionError(str(exc)) from exc

        return

    if active_row["node_type"] != "image_generation":
        return

    settings = get_image_provider_settings(connection)

    if not image_provider_settings_complete(settings):
        raise WorkflowPrerequisiteError("IMG config is incomplete.")

    prompt_bundle = get_prompt_bundle(connection, workflow_id)

    if prompt_bundle is None:
        raise WorkflowPrerequisiteError("Prompt bundle is missing.")

    try:
        generated_images = generate_images(settings, prompt_bundle)
    except ImageGenerationError as exc:
        clear_generated_images(connection, workflow_id)
        raise WorkflowExecutionError(str(exc)) from exc

    save_generated_images(connection, workflow_id, generated_images, updated_at)


def _ensure_workflow(connection: Any, project_id: str) -> str:
    project_row = connection.execute("SELECT id FROM projects WHERE id = ?", (project_id,)).fetchone()

    if project_row is None:
        raise ProjectNotFoundError("Project not found.")

    workflow_row = connection.execute(
        "SELECT id FROM workflow_runs WHERE project_id = ?",
        (project_id,),
    ).fetchone()

    if workflow_row is not None:
        return workflow_row["id"]

    now = _now_ms()
    workflow_id = f"workflow-{uuid4().hex}"
    draft = dict(DEFAULT_DRAFT)

    connection.execute(
        """
        INSERT INTO workflow_runs (
            id, project_id, draft_name, draft_concept, draft_style, draft_template_type,
            activity_label, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            workflow_id,
            project_id,
            draft["name"],
            draft["concept"],
            draft["style"],
            draft["templateType"],
            DEFAULT_ACTIVITY_LABEL,
            now,
            now,
        ),
    )
    _replace_node_rows(connection, workflow_id, draft, now)
    connection.commit()
    return workflow_id


def _replace_node_rows(connection: Any, workflow_id: str, draft: dict[str, str], now: int) -> None:
    connection.execute("DELETE FROM workflow_node_runs WHERE workflow_run_id = ?", (workflow_id,))

    for index, node in enumerate(build_nodes(draft)):
        connection.execute(
            """
            INSERT INTO workflow_node_runs (
                id, workflow_run_id, node_id, node_type, sequence_index, title, summary,
                status, output, fields_json, run_count, last_run_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                f"workflow-node-{uuid4().hex}",
                workflow_id,
                node["id"],
                node["type"],
                index,
                node["title"],
                node["summary"],
                node["status"],
                node["output"],
                json.dumps(node["fields"]),
                0,
                None,
                now,
            ),
        )


def _load_workflow_state(connection: Any, workflow_id: str) -> dict[str, Any]:
    workflow_row = _fetch_workflow_row(connection, workflow_id)
    node_rows = _fetch_node_rows(connection, workflow_id)
    nodes = [_serialize_node_row(row) for row in node_rows]
    active_node = next((node for node in nodes if node["status"] in {"failed", "ready", "running"}), None)

    return {
        "workflowRunId": workflow_row["id"],
        "projectId": workflow_row["project_id"],
        "draft": _serialize_draft(workflow_row),
        "nodes": nodes,
        "activityLabel": workflow_row["activity_label"],
        "activeNodeId": active_node["id"] if active_node is not None else nodes[-1]["id"],
        "recentNodeRuns": _build_recent_node_runs(node_rows),
        "promptBundle": get_prompt_bundle(connection, workflow_id),
        "generatedImages": get_generated_images(connection, workflow_id),
        "standardizationResult": get_standardization_result(connection, workflow_id),
        "characterAssets": list_character_assets(connection),
    }


def _fetch_workflow_row(connection: Any, workflow_id: str) -> Any:
    return connection.execute("SELECT * FROM workflow_runs WHERE id = ?", (workflow_id,)).fetchone()


def _fetch_node_rows(connection: Any, workflow_id: str) -> list[Any]:
    return connection.execute(
        "SELECT * FROM workflow_node_runs WHERE workflow_run_id = ? ORDER BY sequence_index ASC",
        (workflow_id,),
    ).fetchall()


def _serialize_draft(workflow_row: Any) -> dict[str, str]:
    return {
        "name": workflow_row["draft_name"],
        "concept": workflow_row["draft_concept"],
        "style": workflow_row["draft_style"],
        "templateType": workflow_row["draft_template_type"],
    }


def _serialize_node_row(row: Any) -> dict[str, Any]:
    definition = definition_by_node_id(row["node_id"])
    return {
        "id": row["node_id"],
        "type": row["node_type"],
        "title": row["title"],
        "summary": row["summary"],
        "status": row["status"],
        "output": row["output"],
        "accent": definition.accent,
        "fields": json.loads(row["fields_json"]),
    }


def _build_recent_node_runs(node_rows: list[Any]) -> list[dict[str, Any]]:
    recent_rows = [
        row
        for row in node_rows
        if int(row["run_count"] or 0) > 0 or row["last_run_at"] is not None
    ]
    recent_rows.sort(
        key=lambda row: (
            int(row["last_run_at"] or 0),
            int(row["sequence_index"]),
        ),
        reverse=True,
    )

    return [
        {
            "id": row["id"],
            "nodeId": row["node_id"],
            "nodeType": row["node_type"],
            "title": row["title"],
            "status": row["status"],
            "output": row["output"],
            "runCount": int(row["run_count"] or 0),
            "lastRunAt": row["last_run_at"],
        }
        for row in recent_rows
    ]


def _mark_node_failed(
    connection: Any,
    workflow_id: str,
    node_run_id: str,
    message: str,
    updated_at: int,
) -> None:
    connection.execute(
        """
        UPDATE workflow_node_runs
        SET status = ?, output = ?, run_count = run_count + 1, last_run_at = ?, updated_at = ?
        WHERE id = ?
        """,
        ("failed", message, updated_at, updated_at, node_run_id),
    )
    connection.execute(
        "UPDATE workflow_runs SET activity_label = ?, updated_at = ? WHERE id = ?",
        (message, updated_at, workflow_id),
    )


def _hydrate_workflow_from_character_asset(connection: Any, workflow_id: str, updated_at: int) -> None:
    hydrated_node_ids = [
        "node-character-description",
        "node-prompt-build",
        "node-image-generation",
    ]

    for node_id in hydrated_node_ids:
        definition = definition_by_node_id(node_id)
        connection.execute(
            """
            UPDATE workflow_node_runs
            SET status = ?, output = ?, run_count = ?, last_run_at = ?, updated_at = ?
            WHERE workflow_run_id = ? AND node_id = ?
            """,
            (
                "success",
                definition.success_output or definition.idle_output,
                1,
                updated_at,
                updated_at,
                workflow_id,
                node_id,
            ),
        )

    standardization_definition = definition_by_node_id("node-standardization")
    connection.execute(
        """
        UPDATE workflow_node_runs
        SET status = ?, output = ?, fields_json = ?, updated_at = ?
        WHERE workflow_run_id = ? AND node_id = ?
        """,
        (
            "running",
            standardization_definition.running_output or standardization_definition.idle_output,
            json.dumps(
                standardization_definition.running_fields or standardization_definition.idle_fields
            ),
            updated_at,
            workflow_id,
            "node-standardization",
        ),
    )


def _now_ms() -> int:
    return int(time.time() * 1000)
