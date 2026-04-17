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
