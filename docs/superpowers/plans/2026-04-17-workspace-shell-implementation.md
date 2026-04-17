# Workspace Shell Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the current project workspace placeholder with the first character-asset workflow shell for the Tauri desktop app.

**Architecture:** Build the workspace as a small group of focused React components around a shared workflow data module. Use a test-first approach on the workflow state helpers, then wire the UI into a three-column layout with node palette, canvas, inspector, action preview, and character library panels.

**Tech Stack:** React 19, TypeScript, shadcn/ui, Vitest, React Testing Library, Framer Motion

---

### Task 1: Add testable workflow state primitives

**Files:**
- Create: `frontend/src/features/workspace/workflow-data.ts`
- Create: `frontend/src/features/workspace/workflow-data.test.ts`
- Modify: `frontend/package.json`

- [ ] **Step 1: Write the failing workflow data tests**

```ts
import { describe, expect, it } from "vitest";

import {
  createInitialWorkspaceState,
  findWorkflowNode,
  getSelectedNode,
} from "./workflow-data";

describe("workspace workflow data", () => {
  it("creates a default canvas with the character asset pipeline", () => {
    const state = createInitialWorkspaceState("project-1");

    expect(state.nodes.map((node) => node.type)).toEqual([
      "character_description",
      "prompt_build",
      "image_generation",
      "standardization",
      "character_assetization",
      "motion_preview",
    ]);
  });

  it("selects the first workflow node by default", () => {
    const state = createInitialWorkspaceState("project-1");

    expect(getSelectedNode(state)?.id).toBe(state.nodes[0]?.id);
  });

  it("finds nodes by id", () => {
    const state = createInitialWorkspaceState("project-1");
    const node = state.nodes[2];

    expect(findWorkflowNode(state, node.id)).toEqual(node);
  });
});
```

- [ ] **Step 2: Run the workflow data tests to verify they fail**

Run: `pnpm exec vitest run src/features/workspace/workflow-data.test.ts`
Expected: FAIL because `workflow-data.ts` does not exist yet

- [ ] **Step 3: Implement the minimal workflow data module**

```ts
export const createInitialWorkspaceState = (projectId: string): WorkspaceState => ({
  projectId,
  selectedNodeId: DEFAULT_WORKFLOW_NODES[0].id,
  nodes: DEFAULT_WORKFLOW_NODES,
  actions: DEFAULT_ACTIONS,
  characters: DEFAULT_CHARACTERS,
});

export const findWorkflowNode = (state: WorkspaceState, nodeId: string) =>
  state.nodes.find((node) => node.id === nodeId) ?? null;

export const getSelectedNode = (state: WorkspaceState) =>
  findWorkflowNode(state, state.selectedNodeId);
```

- [ ] **Step 4: Run the workflow data tests to verify they pass**

Run: `pnpm exec vitest run src/features/workspace/workflow-data.test.ts`
Expected: PASS

- [ ] **Step 5: Commit the workflow state primitives**

```bash
git add frontend/package.json frontend/src/features/workspace/workflow-data.ts frontend/src/features/workspace/workflow-data.test.ts
git commit -m "feat: add workspace workflow state primitives"
```

### Task 2: Build the workspace shell UI

**Files:**
- Create: `frontend/src/features/workspace/types.ts`
- Create: `frontend/src/features/workspace/project-workspace-shell.tsx`
- Create: `frontend/src/features/workspace/workflow-header.tsx`
- Create: `frontend/src/features/workspace/workflow-sidebar.tsx`
- Create: `frontend/src/features/workspace/workflow-canvas.tsx`
- Create: `frontend/src/features/workspace/workflow-node-card.tsx`
- Create: `frontend/src/features/workspace/workflow-inspector.tsx`
- Create: `frontend/src/features/workspace/workflow-preview.tsx`
- Modify: `frontend/src/components/project-workspace.tsx`
- Modify: `frontend/src/index.css`

- [ ] **Step 1: Write the failing workspace render tests**

```ts
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ProjectWorkspace } from "../../components/project-workspace";

describe("ProjectWorkspace", () => {
  it("renders the workflow shell instead of the placeholder", () => {
    render(
      <ProjectWorkspace
        project={{
          id: "project-1",
          name: "Hero Lab",
          meta: "Video | 1.2GB",
          createdAt: 1,
          updatedAt: 1,
          deletedAt: null,
        }}
        onBack={() => {}}
      />,
    );

    expect(screen.getByText("Workflow")).toBeInTheDocument();
    expect(screen.getByText("Node Library")).toBeInTheDocument();
    expect(screen.getByText("Motion Preview")).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run the workspace render tests to verify they fail**

Run: `pnpm exec vitest run src/components/project-workspace.test.tsx`
Expected: FAIL because the placeholder UI is still rendered

- [ ] **Step 3: Implement the workspace shell components**

```tsx
export function ProjectWorkspace({ project, onBack }: ProjectWorkspaceProps) {
  return <ProjectWorkspaceShell project={project} onBack={onBack} />;
}
```

```tsx
export function WorkflowCanvas({ nodes, selectedNodeId, onSelectNode }: WorkflowCanvasProps) {
  return (
    <section>
      <header>Workflow</header>
      {nodes.map((node) => (
        <WorkflowNodeCard
          key={node.id}
          node={node}
          selected={node.id === selectedNodeId}
          onClick={() => onSelectNode(node.id)}
        />
      ))}
    </section>
  );
}
```

- [ ] **Step 4: Run the workspace render tests to verify they pass**

Run: `pnpm exec vitest run src/components/project-workspace.test.tsx`
Expected: PASS

- [ ] **Step 5: Run the targeted frontend verification**

Run: `pnpm exec vitest run src/features/workspace/workflow-data.test.ts src/components/project-workspace.test.tsx`
Expected: PASS

Run: `pnpm run build:web`
Expected: PASS

- [ ] **Step 6: Commit the workspace shell UI**

```bash
git add frontend/src/features/workspace frontend/src/components/project-workspace.tsx frontend/src/components/project-workspace.test.tsx frontend/src/index.css
git commit -m "feat: replace workspace placeholder with workflow shell"
```

## Self-Review

- Spec coverage:
  - Three-column workspace shell is covered in Task 2.
  - Character workflow node sequence is covered in Task 1.
  - Character library and motion preview are represented in the shell layout in Task 2.
- Placeholder scan:
  - No `TODO`, `TBD`, or vague verification steps remain.
- Type consistency:
  - The node type order matches the approved spec.
  - `ProjectWorkspace` remains the public entry point consumed by `App.tsx`.
