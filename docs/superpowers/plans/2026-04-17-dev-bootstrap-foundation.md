# Dev Bootstrap Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Isolate this project's backend storage from the shared template database and make local Tauri development resilient when the default frontend or backend ports are already occupied.

**Architecture:** Extract backend runtime path settings into a dedicated Python config module that defaults to a FinAin-specific app slug, then move dev-port discovery into a small Node-tested helper that feeds both Vite and Tauri. Keep the PowerShell scripts thin by delegating logic to tested helpers and a temporary Tauri config override.

**Tech Stack:** Python stdlib + FastAPI backend, Node built-in test runner, PowerShell, Tauri v2, Vite, React

---

### Task 1: Isolate Backend Storage Paths

**Files:**
- Create: `backend/runtime_config.py`
- Create: `backend/tests/test_runtime_config.py`
- Modify: `backend/app.py`
- Modify: `backend/run.py`

- [ ] **Step 1: Write the failing backend config tests**

```python
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from runtime_config import build_runtime_config


class RuntimeConfigTests(unittest.TestCase):
    def test_uses_finain_defaults_when_no_environment_is_set(self) -> None:
        with patch.dict(os.environ, {}, clear=True):
            config = build_runtime_config()

        self.assertEqual(config.app_slug, "finain")
        self.assertTrue(str(config.database_path).endswith("finain.sqlite3"))

    def test_prefers_explicit_data_directory_override(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            with patch.dict(
                os.environ,
                {
                    "FINAIN_APP_SLUG": "custom-app",
                    "FINAIN_DATA_DIR": temp_dir,
                },
                clear=True,
            ):
                config = build_runtime_config()

        self.assertEqual(config.data_dir, Path(temp_dir))
        self.assertEqual(config.database_path, Path(temp_dir) / "custom-app.sqlite3")
```

- [ ] **Step 2: Run the backend config tests to verify they fail**

Run: `python -m unittest backend.tests.test_runtime_config -v`
Expected: FAIL with `ModuleNotFoundError` for `runtime_config`

- [ ] **Step 3: Add the runtime config module and wire backend paths through it**

```python
from dataclasses import dataclass
from pathlib import Path
import os

from platformdirs import user_data_dir


@dataclass(frozen=True)
class RuntimeConfig:
    app_slug: str
    data_dir: Path
    videos_dir: Path
    database_path: Path
    host: str
    port: int


def build_runtime_config() -> RuntimeConfig:
    app_slug = os.getenv("FINAIN_APP_SLUG", "finain").strip() or "finain"
    data_dir_override = os.getenv("FINAIN_DATA_DIR", "").strip()
    data_dir = (
        Path(data_dir_override)
        if data_dir_override
        else Path(user_data_dir(app_slug, "FinAin"))
    )

    return RuntimeConfig(
        app_slug=app_slug,
        data_dir=data_dir,
        videos_dir=data_dir / "videos",
        database_path=data_dir / f"{app_slug}.sqlite3",
        host=os.getenv("FINAIN_BACKEND_HOST", "127.0.0.1"),
        port=int(os.getenv("FINAIN_BACKEND_PORT", "8765")),
    )
```

- [ ] **Step 4: Run the backend config tests to verify they pass**

Run: `python -m unittest backend.tests.test_runtime_config -v`
Expected: PASS

- [ ] **Step 5: Commit the backend storage isolation changes**

```bash
git add backend/runtime_config.py backend/tests/test_runtime_config.py backend/app.py backend/run.py
git commit -m "feat: isolate backend storage per project"
```

### Task 2: Make Dev Port Selection Dynamic

**Files:**
- Create: `frontend/scripts/dev-environment.mjs`
- Create: `frontend/scripts/dev-environment.test.mjs`
- Modify: `frontend/scripts/dev.ps1`
- Create: `frontend/scripts/tauri-dev.ps1`
- Modify: `frontend/package.json`
- Modify: `frontend/vite.config.ts`
- Modify: `frontend/src/lib/backend-runtime.ts`
- Modify: `frontend/src-tauri/tauri.conf.json`

- [ ] **Step 1: Write the failing Node tests for dynamic dev settings**

```javascript
import test from "node:test";
import assert from "node:assert/strict";
import net from "node:net";

import { findAvailablePort, buildDevEnvironment } from "./dev-environment.mjs";

test("findAvailablePort skips occupied ports", async () => {
  const server = net.createServer();
  await new Promise((resolve) => server.listen(17650, "127.0.0.1", resolve));

  try {
    const port = await findAvailablePort(17650);
    assert.notEqual(port, 17650);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  }
});

test("buildDevEnvironment returns matching frontend url and tauri override", async () => {
  const env = await buildDevEnvironment({
    repoRoot: "C:/FinAin",
    frontendPath: "C:/FinAin/frontend",
    preferredFrontendPort: 1420,
    preferredBackendPort: 8765,
  });

  assert.match(env.backendUrl, /^http:\/\/127\.0\.0\.1:\d+$/);
  assert.match(env.frontendUrl, /^http:\/\/127\.0\.0\.1:\d+$/);
  assert.equal(env.tauriConfig.build.devUrl, env.frontendUrl);
});
```

- [ ] **Step 2: Run the Node tests to verify they fail**

Run: `node --test frontend/scripts/dev-environment.test.mjs`
Expected: FAIL with `Cannot find module './dev-environment.mjs'`

- [ ] **Step 3: Implement the dev environment helper and update the scripts to consume it**

```javascript
export async function findAvailablePort(startPort) {
  let port = startPort;

  while (true) {
    const available = await isPortAvailable(port);
    if (available) {
      return port;
    }
    port += 1;
  }
}

export async function buildDevEnvironment(options) {
  const frontendPort = await findAvailablePort(options.preferredFrontendPort);
  const backendPort = await findAvailablePort(options.preferredBackendPort);
  const frontendUrl = `http://127.0.0.1:${frontendPort}`;

  return {
    frontendPort,
    backendPort,
    frontendUrl,
    backendUrl: `http://127.0.0.1:${backendPort}`,
    tauriConfig: {
      build: {
        devUrl: frontendUrl,
        beforeDevCommand: "pnpm dev:web",
      },
    },
  };
}
```

- [ ] **Step 4: Run the Node tests to verify they pass**

Run: `node --test frontend/scripts/dev-environment.test.mjs`
Expected: PASS

- [ ] **Step 5: Smoke-test the updated bootstrap path**

Run: `pnpm dev`
Expected: prints the selected frontend and backend URLs, starts the backend on a free port, starts Vite on the same selected frontend port, and launches Tauri with a matching temporary `devUrl`

- [ ] **Step 6: Commit the bootstrap changes**

```bash
git add frontend/scripts/dev-environment.mjs frontend/scripts/dev-environment.test.mjs frontend/scripts/dev.ps1 frontend/scripts/tauri-dev.ps1 frontend/package.json frontend/vite.config.ts frontend/src/lib/backend-runtime.ts frontend/src-tauri/tauri.conf.json
git commit -m "feat: make local dev bootstrap port-safe"
```

## Self-Review

- Spec coverage:
  - Project-specific storage isolation is covered by Task 1.
  - Dynamic frontend/backend port handling and Tauri dev startup are covered by Task 2.
  - This plan intentionally covers the prerequisites requested before the larger character workflow implementation continues.
- Placeholder scan:
  - No `TODO`, `TBD`, or vague testing instructions remain.
- Type consistency:
  - Backend env names use the `FINAIN_*` prefix consistently.
  - Frontend helper output uses `frontendUrl`, `backendUrl`, `frontendPort`, and `backendPort` consistently across tests and implementation.
