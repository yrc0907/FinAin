# Workflow State And Inspector Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the workspace shell editable by adding a real character description form and local workflow run state transitions.

**Architecture:** Keep workflow state transitions in pure helper functions so the UI stays thin and testable. Extend the inspector into a small control surface that can edit the character draft, run the selected node, and reflect local pipeline progress in the canvas and library.

**Tech Stack:** React 19, TypeScript, Vitest, React Testing Library, shadcn/ui

---

### Task 1: Add pure workflow state transitions

**Files:**
- Create: `frontend/src/features/workspace/workflow-state.ts`
- Create: `frontend/src/features/workspace/workflow-state.test.ts`
- Modify: `frontend/src/features/workspace/types.ts`
- Modify: `frontend/src/features/workspace/workflow-data.ts`

- [ ] **Step 1: Write the failing workflow state tests**

```ts
import { describe, expect, it } from "vitest";

import { createInitialWorkspaceState } from "./workflow-data";
import { runSelectedWorkflowNode, updateCharacterDraft } from "./workflow-state";

describe("workflow state", () => {
  it("updates the character description node when the draft changes", () => {
    const state = createInitialWorkspaceState("project-1");
    const nextState = updateCharacterDraft(state, {
      name: "Nova Cross",
      style: "Cel anime",
    });

    expect(nextState.draft.name).toBe("Nova Cross");
    expect(nextState.nodes[0]?.fields[0]?.value).toBe("Nova Cross");
  });

  it("marks the selected node as success and advances the next node to running", () => {
    const state = createInitialWorkspaceState("project-1");
    const nextState = runSelectedWorkflowNode(state);

    expect(nextState.nodes[0]?.status).toBe("success");
    expect(nextState.nodes[1]?.status).toBe("running");
  });
});
```

- [ ] **Step 2: Run the workflow state tests to verify they fail**

Run: `pnpm exec vitest run src/features/workspace/workflow-state.test.ts`
Expected: FAIL because `workflow-state.ts` does not exist yet

- [ ] **Step 3: Implement minimal state transition helpers**

```ts
export const updateCharacterDraft = (state: WorkspaceState, patch: Partial<CharacterDraft>) => {
  const draft = { ...state.draft, ...patch };
  return {
    ...state,
    draft,
    nodes: state.nodes.map((node) =>
      node.type === "character_description" ? buildCharacterDescriptionNode(draft) : node,
    ),
  };
};

export const runSelectedWorkflowNode = (state: WorkspaceState) => {
  const selectedIndex = state.nodes.findIndex((node) => node.id === state.selectedNodeId);
  return {
    ...state,
    nodes: state.nodes.map((node, index) => {
      if (index === selectedIndex) return { ...node, status: "success" };
      if (index === selectedIndex + 1) return { ...node, status: "running" };
      return node;
    }),
  };
};
```

- [ ] **Step 4: Run the workflow state tests to verify they pass**

Run: `pnpm exec vitest run src/features/workspace/workflow-state.test.ts`
Expected: PASS

- [ ] **Step 5: Commit the workflow state helpers**

```bash
git add frontend/src/features/workspace/types.ts frontend/src/features/workspace/workflow-data.ts frontend/src/features/workspace/workflow-state.ts frontend/src/features/workspace/workflow-state.test.ts
git commit -m "feat: add local workflow state transitions"
```

### Task 2: Wire the inspector form and local run controls

**Files:**
- Modify: `frontend/src/features/workspace/project-workspace-shell.tsx`
- Modify: `frontend/src/features/workspace/workflow-inspector.tsx`
- Modify: `frontend/src/features/workspace/workflow-preview.tsx`
- Modify: `frontend/src/components/project-workspace.test.tsx`
- Modify: `frontend/src/index.css`
- Create: `frontend/src/components/ui/input.tsx`
- Create: `frontend/src/components/ui/textarea.tsx`

- [ ] **Step 1: Write the failing interaction tests**

```ts
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ProjectWorkspace } from "./project-workspace";

describe("ProjectWorkspace interactions", () => {
  it("lets the user edit the character name from the inspector", () => {
    render(<ProjectWorkspace project={project} onBack={() => {}} />);
    fireEvent.change(screen.getByLabelText("Character Name"), {
      target: { value: "Nova Cross" },
    });
    expect(screen.getByDisplayValue("Nova Cross")).toBeInTheDocument();
  });

  it("advances workflow status when running the selected node", () => {
    render(<ProjectWorkspace project={project} onBack={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Run Node" }));
    expect(screen.getByText("Selection syncing")).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run the interaction tests to verify they fail**

Run: `pnpm exec vitest run src/components/project-workspace.test.tsx`
Expected: FAIL because the inspector is read-only and no run action exists

- [ ] **Step 3: Implement the inspector form and run controls**

```tsx
<Input
  aria-label="Character Name"
  value={draft.name}
  onChange={(event) => onDraftChange({ name: event.target.value })}
/>
<Button onClick={onRunSelectedNode}>Run Node</Button>
```

- [ ] **Step 4: Run the interaction tests to verify they pass**

Run: `pnpm exec vitest run src/components/project-workspace.test.tsx`
Expected: PASS

- [ ] **Step 5: Run full verification for this slice**

Run: `pnpm test`
Expected: PASS

Run: `pnpm run build:web`
Expected: PASS

- [ ] **Step 6: Commit the inspector interaction changes**

```bash
git add frontend/src/features/workspace/project-workspace-shell.tsx frontend/src/features/workspace/workflow-inspector.tsx frontend/src/features/workspace/workflow-preview.tsx frontend/src/components/project-workspace.test.tsx frontend/src/index.css frontend/src/components/ui/input.tsx frontend/src/components/ui/textarea.tsx
git commit -m "feat: add editable inspector workflow controls"
```

## Self-Review

- Spec coverage:
  - Character description editing is covered by Task 2.
  - Local workflow run state is covered by Task 1 and wired into UI in Task 2.
  - The slice stays inside the approved workspace shell and does not introduce unrelated backend work.
- Placeholder scan:
  - No placeholder steps or vague testing instructions remain.
- Type consistency:
  - `draft`, `selectedNodeId`, and node status values are used consistently across the plan.
