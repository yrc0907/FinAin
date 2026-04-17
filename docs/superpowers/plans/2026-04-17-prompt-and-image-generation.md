# Prompt And Image Generation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add dedicated IMG settings, deterministic prompt bundle generation, four-view image generation, local image storage, and workspace previews for prompt and image outputs.

**Architecture:** Keep configuration sync separate from workflow execution. The backend owns prompt generation, provider calls, persistence, and image file storage. The frontend owns settings editing, settings sync, and rendering prompt/image outputs from workflow snapshots.

**Tech Stack:** FastAPI, SQLite, Python unittest, standard library HTTP utilities, React 19, TypeScript, Vitest, React Testing Library, shadcn/ui

---

### Task 1: Add backend image-provider settings and workflow output persistence

**Files:**
- Create: `backend/image_provider_api.py`
- Create: `backend/image_provider_service.py`
- Create: `backend/workflow_output_service.py`
- Modify: `backend/app.py`
- Modify: `backend/workflow_service.py`
- Create: `backend/tests/test_image_provider_api.py`

- [ ] **Step 1: Write the failing backend settings tests**

Add tests that verify:

```python
def test_put_image_provider_settings_persists_values(self):
    response = client.put(
        "/api/settings/image-provider",
        json={"endpoint": "https://api.example.com/v1/images/generations", "model": "gpt-image-1", "key": "sk-test"},
    )
    self.assertEqual(response.status_code, 200)
    payload = response.json()
    self.assertEqual(payload["endpoint"], "https://api.example.com/v1/images/generations")
    self.assertEqual(payload["model"], "gpt-image-1")

def test_get_image_provider_settings_returns_empty_defaults(self):
    response = client.get("/api/settings/image-provider")
    self.assertEqual(response.status_code, 200)
    payload = response.json()
    self.assertEqual(payload["endpoint"], "")
    self.assertEqual(payload["model"], "")
```

- [ ] **Step 2: Run the backend settings tests to verify they fail**

Run: `python -m unittest backend.tests.test_image_provider_api -v`
Expected: FAIL because the image-provider settings API does not exist yet

- [ ] **Step 3: Implement backend image-provider settings persistence**

Implementation requirements:

- add singleton image-provider settings table
- add `GET /api/settings/image-provider`
- add `PUT /api/settings/image-provider`
- initialize required tables during app startup

- [ ] **Step 4: Run the backend settings tests to verify they pass**

Run: `python -m unittest backend.tests.test_image_provider_api -v`
Expected: PASS

### Task 2: Add deterministic prompt bundle generation and tests

**Files:**
- Create: `backend/prompt_template_service.py`
- Create: `backend/tests/test_prompt_template_service.py`
- Modify: `backend/workflow_service.py`
- Modify: `backend/workflow_output_service.py`

- [ ] **Step 1: Write the failing prompt builder tests**

Add tests that verify:

```python
def test_build_prompt_bundle_creates_four_view_prompts(self):
    bundle = build_prompt_bundle(
        {"name": "Nova Cross", "concept": "Urban fantasy striker", "style": "Cel anime", "templateType": "adult_female"}
    )
    self.assertIn("Nova Cross", bundle["basePrompt"])
    self.assertIn("front view", bundle["frontPrompt"].lower())
    self.assertIn("side view", bundle["sidePrompt"].lower())
    self.assertIn("three-quarter", bundle["threeQuarterPrompt"].lower())
    self.assertIn("neutral expression", bundle["expressionPrompt"].lower())
```

- [ ] **Step 2: Run the prompt builder tests to verify they fail**

Run: `python -m unittest backend.tests.test_prompt_template_service -v`
Expected: FAIL because the prompt template service does not exist yet

- [ ] **Step 3: Implement the prompt template service and workflow persistence**

Implementation requirements:

- build a deterministic prompt bundle from the workflow draft
- store prompt bundle rows per workflow run
- include `promptBundle` in workflow snapshots
- when running `prompt_build`, persist the bundle before advancing the pipeline

- [ ] **Step 4: Run the prompt builder tests to verify they pass**

Run: `python -m unittest backend.tests.test_prompt_template_service -v`
Expected: PASS

### Task 3: Add real image generation, storage, and workflow execution tests

**Files:**
- Modify: `backend/image_provider_service.py`
- Modify: `backend/workflow_output_service.py`
- Modify: `backend/workflow_service.py`
- Create: `backend/tests/test_workflow_image_generation.py`

- [ ] **Step 1: Write the failing image generation tests**

Add tests that verify:

```python
def test_image_generation_node_saves_four_images(self):
    # seed provider settings and prompt bundle
    response = client.post("/api/projects/project-1/workflow/run-selected-node", json={"nodeId": "node-image-generation"})
    self.assertEqual(response.status_code, 200)
    payload = response.json()
    self.assertEqual(len(payload["generatedImages"]), 4)
    self.assertEqual(payload["nodes"][2]["status"], "success")

def test_image_generation_fails_when_img_config_is_missing(self):
    response = client.post("/api/projects/project-1/workflow/run-selected-node", json={"nodeId": "node-image-generation"})
    self.assertEqual(response.status_code, 409)
```

Use a fake provider function so the test does not hit the network.

- [ ] **Step 2: Run the image generation tests to verify they fail**

Run: `python -m unittest backend.tests.test_workflow_image_generation -v`
Expected: FAIL because image generation execution does not exist yet

- [ ] **Step 3: Implement image generation and local storage**

Implementation requirements:

- call OpenAI-compatible `images/generations` style endpoint
- request `b64_json` output first
- support URL fallback if returned by a compatible provider
- save four generated images under the workflow media directory
- record generated image rows and include `generatedImages` in workflow snapshots
- clean generated images when draft resets or generation fails

- [ ] **Step 4: Run the image generation tests to verify they pass**

Run: `python -m unittest backend.tests.test_workflow_image_generation -v`
Expected: PASS

### Task 4: Add frontend IMG settings and backend sync

**Files:**
- Modify: `frontend/src/types/settings.ts`
- Modify: `frontend/src/lib/settings.ts`
- Create: `frontend/src/lib/image-provider-settings.ts`
- Modify: `frontend/src/App.tsx`
- Create or Modify: `frontend/src/components/settings-modal.test.tsx`
- Modify or Split: `frontend/src/components/settings-modal.tsx`

- [ ] **Step 1: Write the failing frontend IMG settings tests**

Add tests that verify:

- the settings modal renders an `IMG` section
- saving settings syncs the IMG config to the backend client

- [ ] **Step 2: Run the IMG settings tests to verify they fail**

Run: `pnpm exec vitest run src/components/settings-modal.test.tsx`
Expected: FAIL because the IMG settings section and sync client do not exist yet

- [ ] **Step 3: Implement IMG settings and sync**

Implementation requirements:

- add one dedicated `imgConfig`
- sync stored config to backend on app startup
- sync current config to backend on settings save
- keep file sizes under 500 lines by splitting settings UI if needed

- [ ] **Step 4: Run the IMG settings tests to verify they pass**

Run: `pnpm exec vitest run src/components/settings-modal.test.tsx`
Expected: PASS

### Task 5: Render prompt and image outputs in the workspace

**Files:**
- Modify: `frontend/src/features/workspace/types.ts`
- Modify: `frontend/src/lib/workflows.ts`
- Modify: `frontend/src/features/workspace/workflow-state.ts`
- Modify or Split: `frontend/src/features/workspace/workflow-preview.tsx`
- Modify: `frontend/src/features/workspace/project-workspace-shell.tsx`
- Modify: `frontend/src/components/project-workspace.test.tsx`

- [ ] **Step 1: Write the failing workspace output tests**

Add tests that verify:

- prompt bundle content renders when `prompt_build` is selected
- image thumbnails render when `image_generation` is selected
- `Run Node` on `prompt_build` and `image_generation` shows real backend-driven outputs

- [ ] **Step 2: Run the workspace output tests to verify they fail**

Run: `pnpm exec vitest run src/components/project-workspace.test.tsx`
Expected: FAIL because prompt/image outputs are not rendered yet

- [ ] **Step 3: Implement workspace output rendering**

Implementation requirements:

- extend workflow snapshot types with `promptBundle` and `generatedImages`
- map backend outputs into workspace state
- render prompt bundle cards for `prompt_build`
- render a four-image grid for `image_generation`

- [ ] **Step 4: Run the workspace output tests to verify they pass**

Run: `pnpm exec vitest run src/components/project-workspace.test.tsx`
Expected: PASS

### Task 6: Verify the full slice

**Files:**
- No code changes expected

- [ ] **Step 1: Run targeted backend tests**

Run: `python -m unittest backend.tests.test_runtime_config backend.tests.test_workflow_api backend.tests.test_image_provider_api backend.tests.test_prompt_template_service backend.tests.test_workflow_image_generation -v`
Expected: PASS

- [ ] **Step 2: Run targeted frontend tests**

Run: `pnpm exec vitest run src/components/settings-modal.test.tsx src/features/workspace/workflow-state.test.ts src/features/workspace/workflow-data.test.ts src/components/project-workspace.test.tsx`
Expected: PASS

- [ ] **Step 3: Run full verification**

Run: `pnpm test`
Expected: PASS

Run: `pnpm run test:dev-scripts`
Expected: PASS

Run: `pnpm run build:web`
Expected: PASS

## Self-Review

- Spec coverage:
  - dedicated IMG config is covered in Tasks 1 and 4
  - deterministic prompt build is covered in Task 2
  - four independent image requests and local file storage are covered in Task 3
  - workspace prompt and image previews are covered in Task 5
- Placeholder scan:
  - commands and files are explicit
  - no deferred implementation markers remain
- Type consistency:
  - `imgConfig`, `promptBundle`, and `generatedImages` are used consistently across backend and frontend tasks
