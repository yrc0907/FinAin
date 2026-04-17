import type { CharacterDraft, WorkflowNode, WorkspaceState } from "./types";
import { createWorkflowNodes } from "./workflow-data";
import type { WorkflowSnapshot } from "@/lib/workflows";

const RUNNING_FIELDS_BY_TYPE: Partial<Record<WorkflowNode["type"], WorkflowNode["fields"]>> = {
  prompt_build: [
    { label: "Bias", value: "Binding Friendly" },
    { label: "Views", value: "4 Required" },
    { label: "Provider", value: "Calling API" },
  ],
  image_generation: [
    { label: "Front", value: "Rendering" },
    { label: "Side", value: "Queued" },
    { label: "3/4", value: "Queued" },
  ],
  standardization: [
    { label: "Body Fit", value: "Matching" },
    { label: "Background", value: "Cleaning" },
    { label: "Pose", value: "Checking" },
  ],
  character_assetization: [
    { label: "Rig", value: "adult_female_v1" },
    { label: "Layers", value: "Building" },
    { label: "Manifest", value: "Writing" },
  ],
  motion_preview: [
    { label: "Action", value: "attack_start" },
    { label: "Preview", value: "Rendering" },
    { label: "Loop", value: "3.2s" },
  ],
};

const SUCCESS_OUTPUT_BY_TYPE: Record<WorkflowNode["type"], string> = {
  character_description: "Draft locked",
  prompt_build: "Prompt built",
  image_generation: "Views generated",
  standardization: "Views normalized",
  character_assetization: "Asset package ready",
  motion_preview: "Preview complete",
};

const RUNNING_OUTPUT_BY_TYPE: Partial<Record<WorkflowNode["type"], string>> = {
  prompt_build: "Building prompt",
  image_generation: "Generating views",
  standardization: "Normalizing views",
  character_assetization: "Building asset",
  motion_preview: "Rendering preview",
};

const ACTIVITY_LABEL_BY_TYPE: Record<WorkflowNode["type"], string> = {
  character_description: "Draft locked",
  prompt_build: "Prompt Build running",
  image_generation: "Image Generation running",
  standardization: "Standardization running",
  character_assetization: "Character Assetization running",
  motion_preview: "Motion Preview running",
};

export const updateCharacterDraft = (state: WorkspaceState, patch: Partial<CharacterDraft>): WorkspaceState => {
  const draft = { ...state.draft, ...patch };

  return {
    ...state,
    draft,
    selectedNodeId: createWorkflowNodes(draft)[0].id,
    nodes: createWorkflowNodes(draft),
    promptBundle: null,
    generatedImages: [],
    standardizationResult: null,
    activityLabel: "Draft updated",
  };
};

export const applyWorkflowSnapshot = (
  state: WorkspaceState,
  snapshot: WorkflowSnapshot,
): WorkspaceState => ({
  ...state,
  projectId: snapshot.projectId,
  workflowRunId: snapshot.workflowRunId,
  selectedNodeId: snapshot.activeNodeId,
  draft: snapshot.draft,
  nodes: snapshot.nodes,
  promptBundle: snapshot.promptBundle,
  generatedImages: snapshot.generatedImages,
  standardizationResult: snapshot.standardizationResult,
  characters: snapshot.characterAssets,
  activityLabel: snapshot.activityLabel,
  recentNodeRuns: snapshot.recentNodeRuns,
});

export const selectWorkflowNode = (state: WorkspaceState, nodeId: string): WorkspaceState => ({
  ...state,
  selectedNodeId: nodeId,
  activityLabel: `Inspecting ${state.nodes.find((node) => node.id === nodeId)?.title ?? "node"}`,
});

export const runSelectedWorkflowNode = (state: WorkspaceState): WorkspaceState => {
  const selectedIndex = state.nodes.findIndex((node) => node.id === state.selectedNodeId);

  if (selectedIndex === -1) {
    return state;
  }

  const nextIndex = selectedIndex + 1;
  const completedNode = state.nodes[selectedIndex];
  const nextNode = state.nodes[nextIndex] ?? null;
  const nextNodes = state.nodes.map((node, index) => {
    if (index === selectedIndex) {
      return {
        ...node,
        status: "success" as const,
        output: SUCCESS_OUTPUT_BY_TYPE[node.type],
      };
    }

    if (index === nextIndex && nextNode) {
      return {
        ...node,
        status: "running" as const,
        output: RUNNING_OUTPUT_BY_TYPE[node.type] ?? node.output,
        fields: RUNNING_FIELDS_BY_TYPE[node.type] ?? node.fields,
      };
    }

    return node;
  });

  return {
    ...state,
    nodes: nextNodes,
    selectedNodeId: nextNode?.id ?? completedNode.id,
    activityLabel: nextNode ? ACTIVITY_LABEL_BY_TYPE[nextNode.type] : "Character asset ready",
  };
};
