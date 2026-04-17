import shutil
from pathlib import Path
from typing import Any
from uuid import uuid4

from PIL import Image, UnidentifiedImageError

try:
    from .workflow_output_service import (
        clear_standardization_outputs,
        get_generated_image_records,
        save_standardization_result,
        workflow_media_path,
        workflow_standardization_dir,
    )
except ImportError:
    from workflow_output_service import (
        clear_standardization_outputs,
        get_generated_image_records,
        save_standardization_result,
        workflow_media_path,
        workflow_standardization_dir,
    )

REQUIRED_VIEW_TYPES = ["front", "side", "three-quarter", "expression"]
RIG_PROFILE_BY_TEMPLATE = {
    "adult_female": "adult_female_v1",
    "adult_male": "adult_male_v1",
    "youth": "youth_v1",
}


class StandardizationValidationError(Exception):
    pass


class StandardizationExecutionError(Exception):
    pass


def standardize_generated_images(
    connection: Any,
    workflow_run_id: str,
    draft: dict[str, str],
    updated_at: int,
) -> dict[str, Any]:
    clear_standardization_outputs(connection, workflow_run_id)
    source_records = get_generated_image_records(connection, workflow_run_id)

    try:
        grouped_records = _group_records_by_view(source_records)
        standardized_images = _build_standardized_images(grouped_records, workflow_run_id)
    except Exception:
        clear_standardization_outputs(connection, workflow_run_id)
        raise

    issues = _build_issues(standardized_images)
    result = {
        "status": "review_required" if issues else "ready",
        "readiness": "needs_review" if issues else "ready_for_assetization",
        "rigProfile": RIG_PROFILE_BY_TEMPLATE.get(draft["templateType"], "adult_female_v1"),
        "coverViewType": _resolve_cover_view_type(standardized_images),
        "issueCount": len(issues),
        "issues": issues,
        "standardizedImages": standardized_images,
        "updatedAt": updated_at,
    }
    save_standardization_result(connection, workflow_run_id, result, updated_at)
    return result


def _group_records_by_view(source_records: list[Any]) -> dict[str, Any]:
    if not source_records:
        raise StandardizationValidationError("Generated images are required.")

    grouped_records: dict[str, list[Any]] = {}

    for record in source_records:
        grouped_records.setdefault(record["view_type"], []).append(record)

    for view_type in REQUIRED_VIEW_TYPES:
        if view_type not in grouped_records:
            raise StandardizationValidationError(f"Missing required view: {view_type}.")

        if len(grouped_records[view_type]) > 1:
            raise StandardizationValidationError(f"Duplicate view type: {view_type}.")

    return {view_type: grouped_records[view_type][0] for view_type in REQUIRED_VIEW_TYPES}


def _build_standardized_images(grouped_records: dict[str, Any], workflow_run_id: str) -> list[dict[str, Any]]:
    standardization_dir = workflow_standardization_dir(workflow_run_id)
    standardization_dir.mkdir(parents=True, exist_ok=True)
    items: list[dict[str, Any]] = []

    for view_type in REQUIRED_VIEW_TYPES:
        record = grouped_records[view_type]
        source_path = workflow_media_path(record["relative_path"])
        width, height = _read_image_size(source_path)
        target_path = standardization_dir / f"{view_type}{source_path.suffix.lower() or '.png'}"
        shutil.copyfile(source_path, target_path)

        item_issues = _build_image_issue_codes(width, height)
        items.append(
            {
                "id": f"standardized-image-{uuid4().hex}",
                "viewType": view_type,
                "sourceImageId": record["id"],
                "imageUrl": _build_image_url(workflow_run_id, target_path.name),
                "width": width,
                "height": height,
                "status": "review" if item_issues else "ready",
            }
        )

    return items


def _read_image_size(source_path: Path) -> tuple[int, int]:
    try:
        with Image.open(source_path) as image:
            image.load()
            return int(image.size[0]), int(image.size[1])
    except (FileNotFoundError, UnidentifiedImageError, OSError) as exc:
        raise StandardizationExecutionError(f"Invalid image file: {source_path.name}.") from exc


def _build_issues(standardized_images: list[dict[str, Any]]) -> list[dict[str, Any]]:
    issues: list[dict[str, Any]] = []

    for image in standardized_images:
        for code in _build_image_issue_codes(image["width"], image["height"]):
            issues.append(
                {
                    "code": code,
                    "message": _issue_message(code),
                    "severity": "warning",
                    "viewType": image["viewType"],
                }
            )

    return issues


def _build_image_issue_codes(width: int, height: int) -> list[str]:
    issues: list[str] = []

    if width < 768 or height < 768:
        issues.append("low_resolution")

    aspect_ratio = width / height if height else 0
    if aspect_ratio < 0.7 or aspect_ratio > 1.5:
        issues.append("unexpected_aspect_ratio")

    return issues


def _issue_message(code: str) -> str:
    if code == "low_resolution":
        return "Image resolution is below the standardization threshold."

    return "Image aspect ratio is outside the standardization range."


def _resolve_cover_view_type(standardized_images: list[dict[str, Any]]) -> str:
    for image in standardized_images:
        if image["viewType"] == "front":
            return "front"

    return standardized_images[0]["viewType"]


def _build_image_url(workflow_run_id: str, file_name: str) -> str:
    return f"/workflow-media/{workflow_run_id}/standardization/{file_name}"
