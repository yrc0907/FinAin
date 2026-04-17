# Prompt And Image Generation Design

## Summary

This slice upgrades the current workflow skeleton so `prompt_build` and `image_generation` produce real outputs. The app will add a dedicated `IMG` configuration in settings, sync that configuration to the Python backend, build a deterministic prompt bundle from the character draft, execute four independent OpenAI-compatible image generation requests, save the results to the local app data directory, and expose prompt plus image outputs back to the workspace UI.

This work intentionally stops before `standardization` and `character_assetization`. The main objective is to create stable, reusable source material for those later stages without changing the current single-workflow-per-project execution model.

## Goals

- Add a dedicated `IMG` configuration separate from `VLM` and `LLM`.
- Persist the current `IMG` configuration in the backend.
- Generate a deterministic prompt bundle without calling an LLM.
- Run four independent image generation requests:
  - front
  - side
  - three-quarter
  - base expression
- Save generated images to the local workflow media directory.
- Return prompt and image outputs in the workflow snapshot.
- Show prompt output and image previews in the workspace.

## Non-Goals

- Standardization logic.
- Character asset package creation.
- Multi-provider routing.
- Image editing or variation endpoints.
- Retry UI beyond rerunning a failed node.

## Product Decisions

### Dedicated IMG Config

The product adds one dedicated `IMG` config instead of reusing the existing `VLM` or `LLM` settings. The config remains local in the desktop app and is also synced to the backend when the app starts and when the user clicks save in settings.

Required fields:

- `endpoint`
- `model`
- `key`

### OpenAI-Compatible Images API

The backend targets the OpenAI-compatible image generation contract and calls the `images/generations` style endpoint. The request is JSON-based and asks for `b64_json` responses first. If a compatible provider returns a hosted URL instead, the backend downloads the image and stores it locally the same way.

### Rule-Based Prompt Build

`prompt_build` does not call an LLM. It uses a deterministic template builder that combines:

- character name
- character concept
- visual style
- template type
- strict binding-friendly constraints

The builder produces:

- `basePrompt`
- `frontPrompt`
- `sidePrompt`
- `threeQuarterPrompt`
- `expressionPrompt`

### Four Independent Requests

`image_generation` sends four separate requests instead of one request for four images. This keeps view control strong and makes later retries cleaner.

## Backend Design

### New Tables

#### `image_provider_settings`

Stores the current synced `IMG` config.

Fields:

- `id`
- `endpoint`
- `model`
- `api_key`
- `updated_at`

The MVP uses a singleton row with `id = 1`.

#### `workflow_prompt_bundles`

Stores the latest prompt outputs for a workflow run.

Fields:

- `workflow_run_id`
- `base_prompt`
- `front_prompt`
- `side_prompt`
- `three_quarter_prompt`
- `expression_prompt`
- `updated_at`

#### `workflow_generated_images`

Stores generated source images for a workflow run.

Fields:

- `id`
- `workflow_run_id`
- `view_type`
- `prompt`
- `relative_path`
- `created_at`

## File Storage

Generated images are stored under a dedicated workflow media root:

```text
workflow-media/{workflow_run_id}/image_generation/
  front.png
  side.png
  three-quarter.png
  expression.png
```

The backend exposes this directory through a static route so the workspace can render previews directly.

## Workflow Execution Rules

### Prompt Build

When the active node is `prompt_build`:

- backend builds the prompt bundle
- backend stores the prompt bundle in `workflow_prompt_bundles`
- node status becomes `success`
- node output becomes `Prompt built`
- next node becomes `running`

### Image Generation

When the active node is `image_generation`:

- backend checks that `IMG` config exists and is complete
- backend loads the stored prompt bundle
- backend sends four independent generation requests
- backend stores all successful image files locally
- backend records generated image metadata in `workflow_generated_images`
- node status becomes `success`
- next node becomes `running`

If any request fails:

- the current node becomes `failed`
- next nodes stay `idle`
- already saved files for the current attempt are removed
- the workflow snapshot returns the failure message

### Draft Reset

When draft changes:

- prompt bundle rows are deleted
- generated image rows are deleted
- generated image files for that workflow are removed
- workflow nodes reset to the initial pipeline

## API Design

### Settings API

Add a dedicated backend settings route for the current image provider config:

- `GET /api/settings/image-provider`
- `PUT /api/settings/image-provider`

### Workflow Snapshot

Extend the workflow snapshot to include:

- `promptBundle`
- `generatedImages`

`generatedImages` items contain:

- `id`
- `viewType`
- `prompt`
- `imageUrl`
- `createdAt`

## Frontend Design

### Settings

The settings modal adds a dedicated `IMG` section with:

- `Endpoint`
- `Model`
- `API Key`

The section stays compact and follows the existing settings language.

### Workspace Output

The right-side output area becomes node-aware:

- if `prompt_build` is selected, show the prompt bundle
- if `image_generation` is selected, show a four-image preview grid
- otherwise keep the existing preview shell behavior

## Testing Strategy

### Backend

Cover at least:

- saving and loading `IMG` config
- prompt bundle creation
- prompt bundle persistence
- OpenAI-compatible image response parsing for `b64_json`
- image file storage and cleanup
- workflow failure when `IMG` config is missing

### Frontend

Cover at least:

- `IMG` config persistence and backend sync
- workspace prompt output rendering
- workspace image preview rendering
- real workflow status transitions after `prompt_build` and `image_generation`

## Why This Slice Is Next

This slice produces the first genuinely reusable character source package: a deterministic prompt bundle and a stable four-view image set on disk. That is the exact handoff needed by the next phase:

- standardization
- reusable character asset creation
- action mapping preview improvement

without reworking the runtime model again.
