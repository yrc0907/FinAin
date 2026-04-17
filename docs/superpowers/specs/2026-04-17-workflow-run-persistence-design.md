# Workflow Run Persistence Design

## Summary

This slice upgrades the character asset workspace from a frontend-only demo state into a backend-backed workflow runtime skeleton. The app will keep one current workflow per project. The workspace will load that workflow from the Python backend, persist draft edits to SQLite, and advance workflow nodes through real API calls instead of local-only state.

This design intentionally stops before real image generation. The goal of this slice is to make the workflow state durable and API-driven so the next slice can attach the paid image provider and assetization pipeline without rewriting the workspace contract.

## Goals

- Persist one current character workflow per project.
- Load workflow state from the backend when the workspace opens.
- Save character draft edits to the backend.
- Advance the selected workflow node through a backend API.
- Show a compact recent node run history in the workspace.
- Keep the current workflow canvas, inspector, and preview shell intact.

## Non-Goals

- Running the real paid image provider.
- Creating real character asset files.
- Adding retry UI for failed nodes.
- Supporting multiple concurrent workflows per project.
- Replacing the static action library in this slice.

## Product Decision

Each project owns exactly one current workflow. The workflow is reused and updated over time instead of creating a new workflow run on every button click.

This keeps the MVP simple:

- the workspace always has one execution context
- draft changes reset the current pipeline
- node progression is easy to reason about
- future API integration can evolve without changing the user model

## Backend Data Model

### workflow_runs

Stores one current workflow record per project.

Required fields:

- `id`
- `project_id`
- `draft_name`
- `draft_concept`
- `draft_style`
- `draft_template_type`
- `activity_label`
- `created_at`
- `updated_at`

Constraint:

- `project_id` is unique

### workflow_node_runs

Stores the current state for each node inside the current workflow.

Required fields:

- `id`
- `workflow_run_id`
- `node_id`
- `node_type`
- `sequence_index`
- `title`
- `summary`
- `status`
- `output`
- `fields_json`
- `run_count`
- `last_run_at`
- `updated_at`

Constraint:

- one row per `workflow_run_id + node_id`

## Workflow Behavior

### Initial State

When a workflow is first created for a project:

- `character_description` starts as `ready`
- all later nodes start as `idle`
- draft fields are seeded from the current frontend defaults
- recent run history is empty

### Draft Update

When the user edits the draft:

- backend merges the patch into the stored draft
- backend resets all workflow nodes to the initial pipeline state
- `activity_label` becomes `Draft updated`
- the frontend keeps the interaction optimistic, then reconciles with the backend response

This reset is required because prompt, images, standardization, assetization, and preview all depend on the character description.

### Run Selected Node

The frontend sends the currently selected node id.

Backend rule:

- only the first non-success node in sequence can be executed
- if the requested node does not match that active node, the API returns `409`

When the active node runs:

- that node becomes `success`
- its `run_count` increments
- its `last_run_at` is updated
- the next node becomes `running`
- if there is no next node, `activity_label` becomes `Character asset ready`

This preserves the current MVP behavior where node execution visibly advances the next stage.

## API Contract

### `GET /api/projects/{project_id}/workflow`

Returns the current workflow state. If the project has no workflow yet, the backend creates one and returns it.

Response fields:

- `workflowRunId`
- `projectId`
- `draft`
- `nodes`
- `activityLabel`
- `activeNodeId`
- `recentNodeRuns`

### `PATCH /api/projects/{project_id}/workflow/draft`

Accepts a partial draft payload:

- `name`
- `concept`
- `style`
- `templateType`

Returns the same workflow payload as the `GET` endpoint after reset.

### `POST /api/projects/{project_id}/workflow/run-selected-node`

Payload:

- `nodeId`

Returns the same workflow payload after advancing the pipeline.

## Frontend Integration

### Data Flow

The workspace shell becomes backend-driven for workflow state:

1. open workspace
2. fetch workflow snapshot
3. render nodes and draft from backend data
4. keep node selection as local UI state
5. save draft changes through workflow draft API
6. run node through workflow run API

### Local UI Rules

- node selection remains local so the user can inspect any node without mutating backend state
- draft edits update the UI immediately, then sync in the background
- successful backend responses replace the optimistic state
- recent node history renders in a compact panel in the right column

## Testing Strategy

### Backend

Add API tests for:

- creating a default workflow on first fetch
- resetting the workflow when draft changes
- advancing the active node
- rejecting a request for a node that is not active

### Frontend

Add or update tests for:

- loading workflow state from the backend client
- saving draft edits through the workflow API client
- advancing nodes through the workflow API client
- showing recent node run history

## Why This Slice Comes Next

This is the narrowest slice that turns the current workspace into a real product surface. After this work lands, the next phase can attach:

- prompt build logic
- paid image provider calls
- standardized view outputs
- character asset records

without changing the workspace execution model again.
