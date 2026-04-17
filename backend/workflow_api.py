import sqlite3

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

try:
    from .runtime_config import build_runtime_config
    from .workflow_service import (
        CharacterAssetNotFoundError,
        ProjectNotFoundError,
        WorkflowConflictError,
        WorkflowExecutionError,
        apply_character_asset,
        get_or_create_workflow_state,
        run_selected_node,
        save_current_character_asset,
        update_workflow_draft,
    )
except ImportError:
    from runtime_config import build_runtime_config
    from workflow_service import (
        CharacterAssetNotFoundError,
        ProjectNotFoundError,
        WorkflowConflictError,
        WorkflowExecutionError,
        apply_character_asset,
        get_or_create_workflow_state,
        run_selected_node,
        save_current_character_asset,
        update_workflow_draft,
    )

RUNTIME_CONFIG = build_runtime_config()
DATABASE_PATH = RUNTIME_CONFIG.database_path

workflow_router = APIRouter(prefix="/api/projects", tags=["workflow"])


class WorkflowDraftPatchRequest(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=200)
    concept: str | None = Field(default=None, min_length=1, max_length=500)
    style: str | None = Field(default=None, min_length=1, max_length=200)
    templateType: str | None = Field(default=None, pattern="^(adult_male|adult_female|youth)$")


class RunSelectedNodeRequest(BaseModel):
    nodeId: str = Field(min_length=1)


class ApplyCharacterAssetRequest(BaseModel):
    assetId: str = Field(min_length=1)


def get_db_connection() -> sqlite3.Connection:
    connection = sqlite3.connect(DATABASE_PATH)
    connection.row_factory = sqlite3.Row
    return connection


@workflow_router.get("/{project_id}/workflow")
async def get_project_workflow(project_id: str) -> dict:
    connection = get_db_connection()

    try:
        return get_or_create_workflow_state(connection, project_id)
    except ProjectNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    finally:
        connection.close()


@workflow_router.patch("/{project_id}/workflow/draft")
async def patch_project_workflow_draft(
    project_id: str, payload: WorkflowDraftPatchRequest
) -> dict:
    connection = get_db_connection()

    try:
        patch = payload.model_dump(exclude_none=True)
        return update_workflow_draft(connection, project_id, patch)
    except ProjectNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    finally:
        connection.close()


@workflow_router.post("/{project_id}/workflow/run-selected-node")
async def post_run_selected_node(project_id: str, payload: RunSelectedNodeRequest) -> dict:
    connection = get_db_connection()

    try:
        return run_selected_node(connection, project_id, payload.nodeId)
    except ProjectNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except WorkflowConflictError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except WorkflowExecutionError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    finally:
        connection.close()


@workflow_router.post("/{project_id}/workflow/save-character-asset")
async def post_save_character_asset(project_id: str) -> dict:
    connection = get_db_connection()

    try:
        return save_current_character_asset(connection, project_id)
    except ProjectNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except WorkflowConflictError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    finally:
        connection.close()


@workflow_router.post("/{project_id}/workflow/apply-character-asset")
async def post_apply_character_asset(
    project_id: str, payload: ApplyCharacterAssetRequest
) -> dict:
    connection = get_db_connection()

    try:
        return apply_character_asset(connection, project_id, payload.assetId)
    except ProjectNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except CharacterAssetNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except WorkflowConflictError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    finally:
        connection.close()
