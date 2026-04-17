export type WorkflowNodeType =
  | "character_description"
  | "prompt_build"
  | "image_generation"
  | "standardization"
  | "character_assetization"
  | "motion_preview";

export type WorkflowNodeStatus = "idle" | "ready" | "running" | "success" | "failed";
export type CharacterTemplateType = "adult_male" | "adult_female" | "youth";

export type CharacterDraft = {
  name: string;
  concept: string;
  style: string;
  templateType: CharacterTemplateType;
};

export type PromptBundle = {
  basePrompt: string;
  frontPrompt: string;
  sidePrompt: string;
  threeQuarterPrompt: string;
  expressionPrompt: string;
};

export type GeneratedImage = {
  id: string;
  viewType: string;
  prompt: string;
  imageUrl: string;
  createdAt: number;
};

export type StandardizationIssue = {
  code: string;
  message: string;
  severity: "warning" | "error";
  viewType?: string;
};

export type StandardizedImage = {
  id: string;
  viewType: string;
  sourceImageId: string;
  imageUrl: string;
  width: number;
  height: number;
  status: "ready" | "review";
};

export type StandardizationResult = {
  status: "ready" | "review_required";
  readiness: "ready_for_assetization" | "needs_review";
  rigProfile: string;
  coverViewType: string;
  issueCount: number;
  issues: StandardizationIssue[];
  standardizedImages: StandardizedImage[];
  updatedAt: number;
};

export type WorkflowNodeField = {
  label: string;
  value: string;
};

export type WorkflowNode = {
  id: string;
  type: WorkflowNodeType;
  title: string;
  summary: string;
  status: WorkflowNodeStatus;
  output: string;
  accent: string;
  fields: WorkflowNodeField[];
};

export type NodeLibraryItem = {
  type: WorkflowNodeType;
  title: string;
  summary: string;
};

export type ActionTemplate = {
  id: string;
  name: string;
  summary: string;
  durationLabel: string;
};

export type CharacterAssetListItem = {
  id: string;
  name: string;
  templateType: CharacterTemplateType;
  status: "ready" | "ready_without_preview";
  updatedAt: number;
  updatedLabel: string;
  coverImageUrl?: string;
};

export type WorkflowRunHistoryItem = {
  id: string;
  nodeId: string;
  nodeType: WorkflowNodeType;
  title: string;
  status: WorkflowNodeStatus;
  output: string;
  runCount: number;
  lastRunAt: number | null;
};

export type WorkspaceState = {
  projectId: string;
  workflowRunId: string | null;
  selectedNodeId: string;
  draft: CharacterDraft;
  nodes: WorkflowNode[];
  promptBundle: PromptBundle | null;
  generatedImages: GeneratedImage[];
  standardizationResult: StandardizationResult | null;
  actions: ActionTemplate[];
  characters: CharacterAssetListItem[];
  activityLabel: string;
  recentNodeRuns: WorkflowRunHistoryItem[];
};
