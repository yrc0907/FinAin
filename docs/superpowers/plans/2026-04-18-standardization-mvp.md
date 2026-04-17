# Standardization MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the `standardization` workflow node into a real persisted processing step that validates generated images, stores a structured standardization result, and renders that result in the workspace UI.

**Architecture:** Keep the existing workflow API shape and extend the workflow snapshot with a new `standardizationResult` payload. Implement the core node behavior in a focused backend service that validates required views, inspects image dimensions with Pillow, copies files into a dedicated standardization directory, and persists the result through workflow output helpers. On the frontend, extend workflow types and state mapping, then render node-aware standardization output in the preview panel.

**Tech Stack:** FastAPI, SQLite, Python unittest, Pillow, React 19, TypeScript, Vitest, React Testing Library

---

### Task 1: Add backend standardization persistence and service behavior

**Files:**
- Create: `backend/standardization_service.py`
- Create: `backend/tests/test_workflow_standardization.py`
- Modify: `backend/workflow_output_service.py`
- Modify: `backend/requirements.txt`

- [ ] **Step 1: Write failing backend tests for standardization success and validation failures**

Add tests in `backend/tests/test_workflow_standardization.py` covering:
- successful standardization writes a result with four standardized images
- missing required view raises a workflow prerequisite failure
- duplicate view raises a workflow execution failure
- unreadable image raises a workflow execution failure
- low-resolution and odd-aspect images produce warnings without failing

- [ ] **Step 2: Run the failing backend tests**

Run: `python -m unittest backend.tests.test_workflow_standardization -v`

Expected:
- tests fail because `standardization_service.py` and standardization output persistence do not exist yet

- [ ] **Step 3: Implement minimal backend standardization support**

Implement:
- `backend/standardization_service.py`
  - read generated image files from workflow output records
  - verify required view set: `front`, `side`, `three-quarter`, `expression`
  - reject duplicate view types
  - open files with Pillow to verify readability and dimensions
  - copy files into `workflow-media/{workflow_run_id}/standardization/`
  - assign `rigProfile`, `coverViewType`, `status`, `readiness`, `issues`, and `standardizedImages`
- `backend/workflow_output_service.py`
  - add `workflow_standardization_results`
  - add helpers to save, load, and clear standardization results
  - add helpers for `standardization` media directory and cleanup
- `backend/requirements.txt`
  - add `Pillow`

- [ ] **Step 4: Run the backend tests again**

Run: `python -m unittest backend.tests.test_workflow_standardization -v`

Expected:
- all tests pass

### Task 2: Wire the standardization node into workflow execution and workflow snapshots

**Files:**
- Modify: `backend/workflow_service.py`
- Modify: `backend/tests/test_workflow_api.py`
- Modify: `backend/tests/test_character_asset_api.py`

- [ ] **Step 1: Write failing integration tests for workflow standardization results**

Add assertions covering:
- running `standardization` after generated images returns `standardizationResult`
- workflow snapshot includes `standardizationResult`
- applying a saved character asset still returns the workflow with `standardization` as the active next step and `standardizationResult` cleared

- [ ] **Step 2: Run the targeted backend integration tests and verify they fail**

Run: `python -m unittest backend.tests.test_workflow_api backend.tests.test_character_asset_api -v`

Expected:
- tests fail because workflow snapshots do not yet include `standardizationResult` and node execution does not run standardization logic

- [ ] **Step 3: Implement minimal workflow integration**

Implement:
- `backend/workflow_service.py`
  - call the standardization service when the active node type is `standardization`
  - include `standardizationResult` in `_load_workflow_state`
  - clear standardization outputs when draft changes
  - clear standardization outputs when reapplying a character asset
- keep `workflow_service.py` under the 500-line limit; if the file crosses the limit, move the character-asset hydration helper into a focused new module before continuing

- [ ] **Step 4: Run the targeted backend integration tests again**

Run: `python -m unittest backend.tests.test_workflow_api backend.tests.test_character_asset_api -v`

Expected:
- all tests pass

### Task 3: Add frontend types, state mapping, and standardization preview rendering

**Files:**
- Modify: `frontend/src/lib/workflows.ts`
- Modify: `frontend/src/features/workspace/types.ts`
- Modify: `frontend/src/features/workspace/workflow-state.ts`
- Modify: `frontend/src/features/workspace/workflow-preview.tsx`
- Modify: `frontend/src/components/project-workspace.test.tsx`
- Modify: `frontend/src/features/workspace/workflow-state.test.ts`

- [ ] **Step 1: Write failing frontend tests for standardization snapshot mapping and preview rendering**

Add tests covering:
- `applyWorkflowSnapshot` stores `standardizationResult`
- the workspace renders standardization cards when the selected node is `standardization`
- the workspace still falls back to the existing preview shell when `standardizationResult` is missing

- [ ] **Step 2: Run the targeted frontend tests and verify they fail**

Run: `pnpm exec vitest run src/features/workspace/workflow-state.test.ts src/components/project-workspace.test.tsx`

Expected:
- tests fail because the snapshot type, workspace state, and preview panel do not know about `standardizationResult`

- [ ] **Step 3: Implement minimal frontend standardization UI**

Implement:
- `frontend/src/lib/workflows.ts`
  - extend `WorkflowSnapshot` with `standardizationResult`
- `frontend/src/features/workspace/types.ts`
  - add `StandardizationResult`, `StandardizationIssue`, and `StandardizedImage`
  - extend `WorkspaceState`
- `frontend/src/features/workspace/workflow-state.ts`
  - map `standardizationResult` from snapshots
  - clear local standardization state on draft edits
- `frontend/src/features/workspace/workflow-preview.tsx`
  - render standardization result cards and summary fields when `standardization` is selected
  - preserve existing prompt, image, and fallback preview behavior

- [ ] **Step 4: Run the targeted frontend tests again**

Run: `pnpm exec vitest run src/features/workspace/workflow-state.test.ts src/components/project-workspace.test.tsx`

Expected:
- all tests pass

### Task 4: Verify the full slice

**Files:**
- No code changes expected

- [ ] **Step 1: Run the backend verification suite**

Run: `python -m unittest backend.tests.test_runtime_config backend.tests.test_workflow_api backend.tests.test_image_provider_api backend.tests.test_prompt_template_service backend.tests.test_workflow_image_generation backend.tests.test_character_asset_api backend.tests.test_workflow_standardization -v`

Expected:
- all tests pass

- [ ] **Step 2: Run the frontend verification suite**

Run: `pnpm test`

Expected:
- all tests pass

- [ ] **Step 3: Run frontend script verification**

Run: `pnpm run test:dev-scripts`

Expected:
- all tests pass

- [ ] **Step 4: Run the web build**

Run: `pnpm run build:web`

Expected:
- build succeeds
