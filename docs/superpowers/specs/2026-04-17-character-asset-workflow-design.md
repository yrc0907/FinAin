# Character Asset Workflow Design

## Summary

This spec defines the first MVP for FinCap's core differentiator: turning AI-generated character concepts into reusable character assets that can map onto a shared action library. The product is a Tauri desktop app with a workflow-first UI inspired by tools like Dify and Coze, but specialized for character assetization rather than general automation.

The MVP flow is:

`Character Description -> Prompt Build -> Image Generation -> Standardization -> Character Assetization -> Motion Preview -> Character Library`

The user enters a structured character description, the system generates binding-friendly character views through a paid image API, standardizes the result into a reusable asset package, maps the package to a shared rig template, and previews the character with a template action before saving the asset for later reuse.

## Goals

- Build the first production-shaped version of character assetization inside the existing Tauri app.
- Prove that generated characters can map to a shared action library instead of remaining one-off images.
- Store reusable character assets locally so they can be referenced by future workflows.
- Deliver a workflow canvas UI with strong constraints around the character asset pipeline.
- Keep the first release narrow enough to ship without requiring a full animation engine.

## Non-Goals

- Full storyboard editing or comic scene authoring.
- Real-time 3D animation or full skeletal runtime integration.
- Support for arbitrary body proportions or non-human templates.
- Multi-provider model routing in the first MVP.
- Final cinematic rendering quality for motion preview.

## Product Constraints

- Desktop shell: Tauri.
- Frontend: React with shadcn/ui components and pnpm-managed dependencies.
- Backend: Python sidecar.
- User-facing chat and product copy stay concise.
- Source code and comments remain in English.
- Single code file must stay below 500 lines.
- Initial supported body templates:
  - `adult_male`
  - `adult_female`
  - `youth`
- Initial image generation path uses a single paid API provider.

## User Experience

### Primary User Journey

1. The user opens a project workspace.
2. The user creates a workflow on a node-based canvas.
3. The user fills in a structured character description.
4. The system builds a binding-friendly prompt.
5. The system calls the configured image API and generates a standard character view set.
6. The system validates the generated result and normalizes it into a character package.
7. The system maps the character package to a shared rig template.
8. The user selects a template action and previews the mapped result.
9. The user saves the finished asset into the local character library.

### Workflow UX Rules

- The workflow editor is constrained to character-asset-specific nodes.
- Each node shows one of:
  - `idle`
  - `ready`
  - `running`
  - `success`
  - `failed`
- Failed nodes can be retried individually.
- Character assets enter the reusable library only when the assetization stage succeeds.
- Motion preview failures do not block saving if the core asset package is valid.

## High-Level Architecture

### Desktop Shell

Tauri remains the desktop container. It owns:

- Application windowing
- Filesystem access for local asset storage
- Backend process bootstrapping
- Future native integrations if needed

### Frontend

The React frontend owns:

- Workflow canvas
- Node configuration panels
- Execution status display
- Character library UI
- Motion preview UI

The workspace page becomes the main surface for the character asset workflow.

### Backend

The Python backend owns:

- Workflow run orchestration
- Prompt construction
- Image API invocation
- Character standardization
- Asset package creation
- Preview payload generation
- Persistent storage coordination

### Persistence

Persistence is split between SQLite and the local filesystem:

- SQLite stores records, statuses, metadata, and workflow runs.
- Filesystem stores generated images, standardized views, layers, preview outputs, and manifest files.

## Data Model

### Character Asset Package

Each character asset package represents a reusable mapped character, not just a generated image.

Required fields:

- `id`
- `name`
- `prompt`
- `binding_prompt`
- `template_type`
- `status`
- `source_images`
- `standard_views`
- `layer_images`
- `rig_profile`
- `preview_action_id`
- `preview_frames`
- `created_at`
- `updated_at`

### Status Values

Character asset status values:

- `draft`
- `generating`
- `standardizing`
- `rigged`
- `ready`
- `ready_without_preview`
- `failed`

### Template Types

Supported templates:

- `adult_male`
- `adult_female`
- `youth`

### File Layout

Each character asset is stored under a dedicated local directory:

```text
characters/{character_id}/
  manifest.json
  source/
  views/
  layers/
  preview/
```

### Database Tables

The MVP adds or extends these tables:

- `workflow_runs`
- `workflow_node_runs`
- `character_assets`
- `character_asset_files`
- `action_templates`

## Workflow Node Design

The first version intentionally limits the canvas to six node types:

1. `character_description`
2. `prompt_build`
3. `image_generation`
4. `standardization`
5. `character_assetization`
6. `motion_preview`

### Node Contracts

#### Character Description

Input fields:

- Character name
- Character concept
- Visual style tags
- Template type

Output payload:

- Structured character draft

#### Prompt Build

Consumes:

- Structured character draft

Produces:

- Binding-friendly prompt payload

The prompt must bias generation toward:

- Single character
- Full body
- Clean background
- Standard standing pose
- Visible limbs
- Stable costume structure
- Reusable turn-friendly composition

#### Image Generation

Consumes:

- Prompt payload

Produces:

- Generated image set

Required outputs:

- Front full-body view
- Side full-body view
- Three-quarter view
- Base expression view

#### Standardization

Consumes:

- Generated image set

Produces:

- Standardized character set

Responsibilities:

- Validate single-subject output
- Validate full-body framing
- Validate template fit
- Normalize image grouping
- Prepare clean view references for assetization

#### Character Assetization

Consumes:

- Standardized character set

Produces:

- Character asset package

Responsibilities:

- Create character asset record
- Generate manifest
- Assign rig profile
- Create initial layer outputs
- Persist reusable asset metadata

#### Motion Preview

Consumes:

- Character asset package
- Action template selection

Produces:

- Preview payload and preview frames

## Backend Services

The backend should be organized into focused services:

- `WorkflowService`
- `PromptService`
- `ImageProviderService`
- `CharacterAssetService`
- `PreviewService`

### WorkflowService

Responsibilities:

- Create workflow runs
- Track node run states
- Advance the pipeline in order
- Retry failed nodes safely

### PromptService

Responsibilities:

- Convert structured character input into a binding prompt
- Keep prompts stable and reusable
- Apply template-aware prompt hints

### ImageProviderService

Responsibilities:

- Encapsulate the selected paid API
- Submit generation requests
- Normalize external responses into internal image set objects
- Capture provider errors and request metadata

### CharacterAssetService

Responsibilities:

- Validate generated image sets
- Standardize views
- Build asset directories and manifests
- Assign rig profiles
- Update character status

### PreviewService

Responsibilities:

- Resolve action templates
- Generate preview-ready mapping payloads
- Persist preview frames or preview manifests

## Motion Preview Design

The MVP does not require a full animation engine. Instead, motion preview proves that a generated character maps onto a shared action template.

### Preview Approach

The first preview implementation uses:

- Shared rig templates
- Character layer references
- Action template JSON definitions
- Frontend transform-based playback

This allows the app to demonstrate reusable motion mapping without introducing a full 3D runtime in the first milestone.

### Initial Action Templates

The first release ships with a small action set:

- `idle`
- `walk`
- `wave`
- `attack_start`

### Preview Success Criteria

Preview is considered successful when:

- The character package resolves to a supported rig profile
- An action template can drive the preview payload
- The frontend can render a readable mapped motion result

## Error Handling

### Node-Level Errors

Every node stores:

- Status
- Error message
- Retry count
- Last run timestamp

### Validation Failures

The `standardization` node blocks library entry when:

- The generated result contains multiple characters
- The body is cropped
- The pose is unusable for assetization
- The output conflicts with the selected template type

### Preview Failures

Preview failures do not invalidate the core character asset. In that case:

- Character status becomes `ready_without_preview`
- The user can retry the preview node independently

### Provider Failures

The image provider layer records:

- Provider request metadata
- Provider error details
- Retry-safe normalized failure output

## API Design Direction

The backend API should grow around three groups:

- Workflow APIs
- Character library APIs
- Preview APIs

Expected first additions:

- Create workflow run
- Execute workflow node
- Fetch workflow run state
- List character assets
- Fetch character asset detail
- Save character asset
- Generate or refresh motion preview

The API should keep the current project endpoints intact and add character workflow capabilities alongside them.

## Frontend Design Direction

### Workspace Layout

The workspace evolves into a three-column layout:

- Left: node palette, character library, action library
- Center: workflow canvas
- Right: selected node settings, execution state, output preview

### Reusable UI Boundaries

To stay within the file size rule, split the workspace into focused modules:

- Canvas shell
- Node renderer
- Node inspector
- Character library panel
- Action library panel
- Preview panel

### UX Priorities

- Strong visual clarity for node states
- Fast retry flow for failed nodes
- Clear transition from workflow result to reusable character asset
- Minimal but readable asset metadata

## Testing Strategy

### Backend Tests

Cover at least:

- Prompt generation stability
- Image provider success and failure normalization
- Asset manifest creation
- Character status transitions
- Preview payload generation

### Frontend Tests

Cover at least:

- Node state rendering
- Workflow node progression
- Failure and retry UI
- Character library visibility after successful assetization
- Preview panel rendering for mapped results

### Manual Verification

Before shipping the MVP, verify:

- A workflow can run end-to-end from description to saved asset
- Failed standardization blocks library entry
- Failed preview does not block asset save
- A saved character asset can be reopened and previewed again

## Delivery Phases

### Phase 1

- Add workflow run data model
- Add character asset data model
- Replace workspace placeholder with workflow shell
- Add constrained node canvas and node inspector

### Phase 2

- Implement prompt build backend
- Implement image generation integration
- Implement standardization and asset manifest creation

### Phase 3

- Add motion preview payload generation
- Render preview in the frontend
- Add character library browsing and reuse entry points

## Open Decisions Locked For MVP

The following decisions are fixed for the first implementation:

- Single paid image API provider
- Template-limited body types
- 2D or 2.5D preview rather than full 3D runtime
- Character assetization as the main workflow purpose
- Tauri desktop app over alternative shells

## Rationale

This design focuses on the product's actual moat: generated characters become reusable mapped assets instead of disposable images. The workflow canvas exists to make that pipeline visible and controllable, not to become a generic automation platform. By constraining templates, provider count, and motion preview scope, the MVP can prove the core asset-mapping concept while keeping the implementation tractable inside the current Tauri, React, and Python stack.
