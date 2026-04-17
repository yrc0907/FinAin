# Workflow Run Persistence Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Persist one current workflow per project, expose workflow APIs from the backend, and wire the workspace shell to those APIs with a recent run history panel.

**Architecture:** Keep workflow persistence in focused backend modules instead of expanding `backend/app.py`. On the frontend, add a dedicated workflow API client and keep the workspace optimistic for draft edits and node runs while reconciling with backend snapshots.

**Tech Stack:** FastAPI, SQLite, Python unittest, React 19, TypeScript, Vitest, React Testing Library, shadcn/ui

---

### Task 1: Add backend workflow persistence and API routes

**Files:**
- Create: `backend/workflow_service.py`
- Create: `backend/workflow_api.py`
- Create: `backend/tests/test_workflow_api.py`
- Modify: `backend/app.py`

- [ ] **Step 1: Write the failing backend API tests**

Test cases to add in `backend/tests/test_workflow_api.py`:

```python
def test_fetch_workflow_creates_default_pipeline(self):
    response = client.get("/api/projects/project-1/workflow")
    self.assertEqual(response.status_code, 200)
    payload = response.json()
    self.assertEqual(payload["draft"]["name"], "Astra Vale")
    self.assertEqual(payload["nodes"][0]["status"], "ready")
    self.assertEqual(payload["nodes"][1]["status"], "idle")

def test_updating_draft_resets_pipeline(self):
    client.post("/api/projects/project-1/workflow/run-selected-node", json={"nodeId": "node-character-description"})
    response = client.patch("/api/projects/project-1/workflow/draft", json={"name": "Nova Cross"})
    self.assertEqual(response.status_code, 200)
    payload = response.json()
    self.assertEqual(payload["draft"]["name"], "Nova Cross")
    self.assertEqual(payload["activityLabel"], "Draft updated")
    self.assertEqual(payload["nodes"][0]["status"], "ready")
    self.assertEqual(payload["nodes"][1]["status"], "idle")

def test_running_active_node_advances_pipeline(self):
    response = client.post("/api/projects/project-1/workflow/run-selected-node", json={"nodeId": "node-character-description"})
    self.assertEqual(response.status_code, 200)
    payload = response.json()
    self.assertEqual(payload["nodes"][0]["status"], "success")
    self.assertEqual(payload["nodes"][1]["status"], "running")
    self.assertEqual(payload["activeNodeId"], "node-prompt-build")

def test_running_non_active_node_is_rejected(self):
    response = client.post("/api/projects/project-1/workflow/run-selected-node", json={"nodeId": "node-motion-preview"})
    self.assertEqual(response.status_code, 409)
```

- [ ] **Step 2: Run the backend workflow tests to verify they fail**

Run: `python -m unittest backend.tests.test_workflow_api -v`
Expected: FAIL because workflow routes and service modules do not exist yet

- [ ] **Step 3: Implement workflow persistence and routes**

Implementation requirements:

- create workflow tables during startup
- lazily create one workflow per project
- expose:
  - `GET /api/projects/{project_id}/workflow`
  - `PATCH /api/projects/{project_id}/workflow/draft`
  - `POST /api/projects/{project_id}/workflow/run-selected-node`
- serialize nodes and recent node runs in backend responses

- [ ] **Step 4: Run the backend workflow tests to verify they pass**

Run: `python -m unittest backend.tests.test_workflow_api -v`
Expected: PASS

### Task 2: Add frontend workflow API client and state contract

**Files:**
- Create: `frontend/src/lib/workflows.ts`
- Modify: `frontend/src/features/workspace/types.ts`
- Modify: `frontend/src/features/workspace/workflow-data.ts`
- Modify: `frontend/src/features/workspace/workflow-state.ts`
- Create or Modify tests: `frontend/src/features/workspace/workflow-state.test.ts`

- [ ] **Step 1: Write failing workflow state or client-facing tests**

Add coverage for:

```ts
it("applies a backend workflow snapshot to workspace state", () => {
  const state = createInitialWorkspaceState("project-1");
  const nextState = applyWorkflowSnapshot(state, snapshot);
  expect(nextState.workflowRunId).toBe("run-1");
  expect(nextState.recentNodeRuns[0]?.nodeId).toBe("node-character-description");
});
```

- [ ] **Step 2: Run the workflow state tests to verify they fail**

Run: `pnpm exec vitest run src/features/workspace/workflow-state.test.ts`
Expected: FAIL because workflow snapshot helpers and history fields do not exist yet

- [ ] **Step 3: Implement workflow API client and snapshot mapping**

Implementation requirements:

- add fetch, draft update, and run node requests in `frontend/src/lib/workflows.ts`
- extend workspace types with:
  - `workflowRunId`
  - `recentNodeRuns`
- add helper that merges backend workflow payloads into workspace state
- keep static action library and current node library in the frontend for this slice

- [ ] **Step 4: Run the workflow state tests to verify they pass**

Run: `pnpm exec vitest run src/features/workspace/workflow-state.test.ts`
Expected: PASS

### Task 3: Wire the workspace shell to backend workflow APIs

**Files:**
- Modify: `frontend/src/features/workspace/project-workspace-shell.tsx`
- Create: `frontend/src/features/workspace/workflow-run-history.tsx`
- Modify: `frontend/src/features/workspace/workflow-inspector.tsx`
- Modify: `frontend/src/components/project-workspace.test.tsx`

- [ ] **Step 1: Write failing workspace interaction tests**

Update `frontend/src/components/project-workspace.test.tsx` to mock the workflow client and verify:

- workflow state loads from the backend on render
- draft edits call the draft update request
- clicking `Run Node` calls the run request
- recent node history renders after load

- [ ] **Step 2: Run the workspace tests to verify they fail**

Run: `pnpm exec vitest run src/components/project-workspace.test.tsx`
Expected: FAIL because the workspace shell does not call the workflow API client yet

- [ ] **Step 3: Implement shell integration**

Implementation requirements:

- fetch workflow state on workspace open
- optimistically update local state for draft edits
- reconcile optimistic draft state with backend responses
- run selected node through backend request
- show recent node history in a dedicated panel

- [ ] **Step 4: Run the workspace tests to verify they pass**

Run: `pnpm exec vitest run src/components/project-workspace.test.tsx`
Expected: PASS

### Task 4: Verify the full slice

**Files:**
- No code changes expected

- [ ] **Step 1: Run targeted frontend tests**

Run: `pnpm exec vitest run src/features/workspace/workflow-state.test.ts src/features/workspace/workflow-data.test.ts src/components/project-workspace.test.tsx`
Expected: PASS

- [ ] **Step 2: Run backend tests**

Run: `python -m unittest backend.tests.test_runtime_config backend.tests.test_workflow_api -v`
Expected: PASS

- [ ] **Step 3: Run frontend verification**

Run: `pnpm test`
Expected: PASS

Run: `pnpm run test:dev-scripts`
Expected: PASS

Run: `pnpm run build:web`
Expected: PASS

## Self-Review

- Spec coverage:
  - single current workflow per project is covered in Task 1
  - workflow draft persistence is covered in Tasks 1 and 3
  - node execution persistence is covered in Tasks 1 and 3
  - recent node history UI is covered in Task 3
- Placeholder scan:
  - no `TODO` or deferred implementation markers remain
  - verification commands are explicit
- Type consistency:
  - frontend contract uses `workflowRunId`, `recentNodeRuns`, and backend snapshot mapping consistently
