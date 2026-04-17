import { describe, expect, it } from "vitest";

import { createInitialWorkspaceState } from "./workflow-data";
import { applyWorkflowSnapshot, runSelectedWorkflowNode, updateCharacterDraft } from "./workflow-state";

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

  it("applies a backend workflow snapshot to workspace state", () => {
    const state = createInitialWorkspaceState("project-1");
    const nextState = applyWorkflowSnapshot(state, {
      workflowRunId: "run-1",
      projectId: "project-1",
      draft: {
        name: "Nova Cross",
        concept: "Urban fantasy striker.",
        style: "Cel anime",
        templateType: "adult_female",
      },
      nodes: [
        {
          id: "node-character-description",
          type: "character_description",
          title: "Character Description",
          summary: "Urban fantasy striker.",
          status: "success",
          output: "Draft locked",
          accent: "from-[#F6D365]/25 via-[#FDA085]/18 to-transparent",
          fields: [
            { label: "Name", value: "Nova Cross" },
            { label: "Style", value: "Cel anime" },
            { label: "Template", value: "Adult Female" },
          ],
        },
        {
          id: "node-prompt-build",
          type: "prompt_build",
          title: "Prompt Build",
          summary: "Convert the character draft into a binding-first generation prompt.",
          status: "running",
          output: "Building prompt",
          accent: "from-[#8EC5FC]/20 via-[#E0C3FC]/16 to-transparent",
          fields: [
            { label: "Bias", value: "Binding Friendly" },
            { label: "Views", value: "4 Required" },
            { label: "Provider", value: "Calling API" },
          ],
        },
        {
          id: "node-standardization",
          type: "standardization",
          title: "Standardization",
          summary: "Check full-body framing, isolate the subject, and normalize view groups.",
          status: "success",
          output: "Views normalized",
          accent: "from-[#5EFCE8]/18 via-[#736EFE]/16 to-transparent",
          fields: [
            { label: "Body Fit", value: "Matching" },
            { label: "Background", value: "Cleaning" },
            { label: "Pose", value: "Checking" },
          ],
        },
      ],
      activityLabel: "Prompt Build running",
      activeNodeId: "node-standardization",
      promptBundle: {
        basePrompt: "Nova Cross base prompt",
        frontPrompt: "Nova Cross front view",
        sidePrompt: "Nova Cross side view",
        threeQuarterPrompt: "Nova Cross three-quarter view",
        expressionPrompt: "Nova Cross neutral expression",
      },
      generatedImages: [
        {
          id: "image-1",
          viewType: "front",
          prompt: "Nova Cross front view",
          imageUrl: "/workflow-media/run-1/image_generation/front.png",
          createdAt: 123,
        },
      ],
      characterAssets: [
        {
          id: "character-asset-1",
          name: "Nova Cross",
          templateType: "adult_female",
          status: "ready",
          updatedAt: 123,
          updatedLabel: "2026-04-17",
          coverImageUrl: "/workflow-media/character-assets/character-asset-1/front.png",
        },
      ],
      standardizationResult: {
        status: "ready",
        readiness: "ready_for_assetization",
        rigProfile: "adult_female_v1",
        coverViewType: "front",
        issueCount: 0,
        issues: [],
        standardizedImages: [
          {
            id: "std-front",
            viewType: "front",
            sourceImageId: "image-1",
            imageUrl: "/workflow-media/run-1/standardization/front.png",
            width: 800,
            height: 800,
            status: "ready",
          },
        ],
        updatedAt: 123,
      },
      recentNodeRuns: [
        {
          id: "history-1",
          nodeId: "node-character-description",
          nodeType: "character_description",
          title: "Character Description",
          status: "success",
          output: "Draft locked",
          runCount: 1,
          lastRunAt: 123,
        },
      ],
    });

    expect(nextState.workflowRunId).toBe("run-1");
    expect(nextState.selectedNodeId).toBe("node-standardization");
    expect(nextState.recentNodeRuns[0]?.nodeId).toBe("node-character-description");
    expect(nextState.promptBundle?.frontPrompt).toContain("front view");
    expect(nextState.generatedImages[0]?.viewType).toBe("front");
    expect(nextState.characters[0]?.name).toBe("Nova Cross");
    expect(nextState.standardizationResult?.status).toBe("ready");
  });
});
