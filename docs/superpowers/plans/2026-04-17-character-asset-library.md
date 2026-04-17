# Character Asset Library Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add persistent character asset saving and reuse so generated four-view characters can be stored in a library and reapplied to later workflows.

**Architecture:** Keep the workflow runtime as the source of truth for the current project and add a separate character asset persistence layer in SQLite plus copied image files under app media storage. Workflow snapshots will include the asset library list so the workspace can render, save, and apply assets without introducing a second data-loading path.

**Tech Stack:** FastAPI, SQLite, Python unittest, React 19, TypeScript, Vitest, React Testing Library

---

### Task 1: Add backend character asset persistence and APIs

**Files:**
- Create: `backend/character_asset_service.py`
- Create: `backend/tests/test_character_asset_api.py`
- Modify: `backend/app.py`
- Modify: `backend/workflow_api.py`
- Modify: `backend/workflow_service.py`

- [ ] **Step 1: Write the failing backend API tests**
- [ ] **Step 2: Run `python -m unittest backend.tests.test_character_asset_api -v` and verify it fails**
- [ ] **Step 3: Implement asset table creation, asset media copy, save endpoint, and apply endpoint**
- [ ] **Step 4: Run `python -m unittest backend.tests.test_character_asset_api -v` and verify it passes**

### Task 2: Extend workflow snapshots with character asset library state

**Files:**
- Modify: `backend/workflow_service.py`
- Modify: `frontend/src/lib/workflows.ts`
- Modify: `frontend/src/features/workspace/types.ts`
- Modify: `frontend/src/features/workspace/workflow-state.ts`

- [ ] **Step 1: Write failing frontend state expectations for `characterAssets`**
- [ ] **Step 2: Run the targeted Vitest command and verify it fails**
- [ ] **Step 3: Implement workflow snapshot typing and state mapping**
- [ ] **Step 4: Run the targeted Vitest command and verify it passes**

### Task 3: Replace mock character library with real save/reuse interactions

**Files:**
- Modify: `frontend/src/features/workspace/workflow-data.ts`
- Modify: `frontend/src/features/workspace/workflow-sidebar.tsx`
- Modify: `frontend/src/features/workspace/project-workspace-shell.tsx`
- Modify: `frontend/src/components/project-workspace.test.tsx`

- [ ] **Step 1: Write failing workspace tests for saving and applying a character asset**
- [ ] **Step 2: Run `pnpm exec vitest run src/components/project-workspace.test.tsx` and verify it fails**
- [ ] **Step 3: Implement save button, real asset cards, and apply behavior**
- [ ] **Step 4: Run `pnpm exec vitest run src/components/project-workspace.test.tsx` and verify it passes**

### Task 4: Verify the full slice

**Files:**
- No code changes expected

- [ ] **Step 1: Run `python -m unittest backend.tests.test_runtime_config backend.tests.test_workflow_api backend.tests.test_image_provider_api backend.tests.test_prompt_template_service backend.tests.test_workflow_image_generation backend.tests.test_character_asset_api -v`**
- [ ] **Step 2: Run `pnpm test`**
- [ ] **Step 3: Run `pnpm run test:dev-scripts`**
- [ ] **Step 4: Run `pnpm run build:web`**
