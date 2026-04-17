# Standardization MVP Design

## Summary

This slice turns the `standardization` workflow node from a placeholder into a real, persistent processing step. The MVP does not attempt background removal, pose correction, or image editing. Instead, it creates a stable standardization result from the generated image set so later stages can consume a predictable package.

The node will validate the four required generated views, copy them into a dedicated standardization directory, inspect basic image metadata, assign readiness and issue tags, and return a structured `standardizationResult` in the workflow snapshot. This keeps the product focused on its main differentiator: reusable character assets that can later map onto a shared action library.

## Goals

- Make `standardization` a real backend workflow step.
- Persist standardized outputs under the workflow media directory.
- Return a structured `standardizationResult` in the workflow snapshot.
- Show standardization results in the workspace when the node is selected.
- Keep the implementation local-only with no new paid API dependency.
- Preserve the current workflow execution model and character asset reuse flow.

## Non-Goals

- Background removal.
- Automatic pose repair.
- Auto-cropping or reframing generated images.
- VLM-based content validation.
- Character asset package creation.
- Changes to the current paid image generation API integration.

## Product Decisions

### Standardization Means Packaging, Not Image Repair

The first implementation defines standardization as a packaging and validation layer. It produces a stable handoff object for later assetization without pretending to solve hard visual cleanup problems in the first pass.

### Local-Only Execution

The node runs entirely in the Python backend with local filesystem operations and basic image inspection. The implementation may add a free local dependency such as Pillow for file validation and dimension reads, but it must not call a paid external service. This avoids new API cost, avoids provider lock-in, and keeps retries fast inside the desktop app.

### Reviewable Output Instead Of Silent Mutation

If an image looks suspicious based on simple heuristics, the system should mark it for review instead of trying to fix it automatically. The product should stay honest about what the node actually guarantees.

## User Experience

### Workflow Behavior

When the user runs the `standardization` node:

1. The backend verifies that generated images exist.
2. The backend checks that all four required view types are present.
3. The backend reads each image and collects basic metadata.
4. The backend copies the images into a dedicated standardization directory.
5. The backend writes a structured standardization result.
6. The node becomes `success`.
7. The next node becomes `running`.

If validation fails:

- The node becomes `failed`.
- The workflow activity label shows the failure.
- No partial standardization result remains for that attempt.

### Workspace Output

When the selected node is `standardization`, the preview area shows:

- standardized view cards
- workflow readiness status
- issue count
- rig profile
- cover view

The inspector continues to show concise node fields and current workflow status.

## Data Model

### New Workflow Snapshot Field

The workflow snapshot adds:

- `standardizationResult`

When no result exists, this field is `null`.

### `standardizationResult`

Required fields:

- `status`
- `readiness`
- `rigProfile`
- `coverViewType`
- `issueCount`
- `issues`
- `standardizedImages`
- `updatedAt`

### `status`

MVP values:

- `ready`
- `review_required`

### `readiness`

Readiness represents whether the standardized result is suitable for the next workflow step without pretending that the character is already fully rigged.

MVP values:

- `ready_for_assetization`
- `needs_review`

### `issues`

Each issue item includes:

- `code`
- `message`
- `severity`
- `viewType` optional

MVP issue codes:

- `missing_view`
- `duplicate_view`
- `invalid_image`
- `low_resolution`
- `unexpected_aspect_ratio`

Severity values:

- `warning`
- `error`

### `standardizedImages`

Each standardized image item includes:

- `id`
- `viewType`
- `sourceImageId`
- `imageUrl`
- `width`
- `height`
- `status`

MVP item status values:

- `ready`
- `review`

### Rig Profile

The node assigns a deterministic rig profile from the selected draft template:

- `adult_female` -> `adult_female_v1`
- `adult_male` -> `adult_male_v1`
- `youth` -> `youth_v1`

### Cover View

The cover view is always:

- `front` if available
- otherwise the first standardized image by required view order

## File Storage

The node stores its outputs under:

```text
workflow-media/{workflow_run_id}/standardization/
  front.png
  side.png
  three-quarter.png
  expression.png
```

These files are copies of the generated source images for the MVP. The separate directory gives later slices a stable place to write truly normalized images without changing the snapshot contract.

## Validation Rules

### Required Views

The workflow requires exactly one image for each view:

- `front`
- `side`
- `three-quarter`
- `expression`

Missing required views produce an `error` and fail the node.

Duplicate views produce an `error` and fail the node.

### Image Readability

Each image must be readable by the backend image inspection layer. Unreadable files produce an `error` and fail the node.

### Resolution Heuristic

If either dimension is below `768`, the system records a `low_resolution` warning and marks that image as `review`.

### Aspect Ratio Heuristic

If the image aspect ratio is outside `0.7` to `1.5`, the system records an `unexpected_aspect_ratio` warning and marks that image as `review`.

### Result Status Derivation

- no issues -> `status = ready`, `readiness = ready_for_assetization`
- warnings only -> `status = review_required`, `readiness = needs_review`
- any errors -> node fails and no result is returned

## Backend Design

### Output Persistence

Extend workflow output persistence with a new table for the latest standardization result per workflow run.

#### `workflow_standardization_results`

Fields:

- `workflow_run_id`
- `status`
- `readiness`
- `rig_profile`
- `cover_view_type`
- `issue_count`
- `issues_json`
- `images_json`
- `updated_at`

The table uses one row per workflow run.

### Service Boundaries

Add a focused standardization service instead of growing the workflow service further.

#### `standardization_service.py`

Responsibilities:

- validate required generated views
- inspect image readability and dimensions
- copy images into the standardization directory
- build issue list
- build standardized image metadata
- persist the standardization result through workflow output helpers

#### `workflow_output_service.py`

Responsibilities added:

- create the new table
- save standardization results
- load standardization results
- clear standardization outputs during workflow reset

#### `workflow_service.py`

Responsibilities added:

- call the standardization service when the active node type is `standardization`
- include `standardizationResult` in workflow snapshots

## API Design

No new public workflow endpoint is required for this slice.

The existing routes continue to work:

- `GET /api/projects/{project_id}/workflow`
- `POST /api/projects/{project_id}/workflow/run-selected-node`

The response schema extends with:

- `standardizationResult`

## Frontend Design

### Types And State

Add frontend types for:

- `StandardizationResult`
- `StandardizationIssue`
- `StandardizedImage`

The workspace state stores the new result from the workflow snapshot.

### Preview Panel

When `standardization` is selected and data exists, the preview panel shows:

- four standardized image cards
- image dimensions
- per-image status
- top-level readiness and issue count

When `standardization` is selected but no result exists yet, the current fallback preview remains.

### Visual Language

The UI should stay concise and operational:

- no helper paragraphs under cards
- short labels such as `Readiness`, `Rig`, `Issues`, `Review`
- reuse existing shadcn-based panel patterns where possible

## Interaction With Character Asset Library

This slice does not change asset library CRUD behavior.

Current behavior remains:

- saved character assets persist the draft, prompt bundle, and generated images
- applying a character asset restores the workflow with `standardization` as the active next processing step
- the user can rerun `standardization` on restored assets

This keeps the asset library compatible while the new standardization result becomes the next stable handoff.

## Testing Strategy

### Backend

Cover at least:

- required-view validation success
- missing-view failure
- duplicate-view failure
- invalid-image failure
- warning generation for low resolution
- warning generation for unexpected aspect ratio
- standardization file copy and cleanup
- workflow snapshot inclusion of `standardizationResult`

### Frontend

Cover at least:

- workflow snapshot typing and state mapping for `standardizationResult`
- preview rendering for standardization results
- fallback rendering when no result exists

### Manual Verification

Verify:

- image generation success can flow into standardization success
- standardization output files appear in the expected directory
- warnings show in the workspace without blocking node success
- missing or broken images fail the node cleanly

## Rationale

This design gives the workflow a real standardization contract without overpromising visual cleanup. It adds the exact layer the product needs next: a stable, reviewable, local-only representation of a generated character set that can later feed assetization and action mapping. That preserves momentum toward the core moat while keeping complexity under control.
