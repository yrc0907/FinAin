import type {
  ActionTemplate,
  CharacterDraft,
  NodeLibraryItem,
  WorkflowNodeStatus,
  WorkflowNodeType,
  WorkflowNode,
  WorkspaceState,
} from "./types";

const NODE_SEQUENCE: WorkflowNodeType[] = [
  "character_description",
  "prompt_build",
  "image_generation",
  "standardization",
  "character_assetization",
  "motion_preview",
];

type WorkflowNodeBlueprint = {
  id: string;
  title: string;
  accent: string;
  idleSummary: string;
  idleOutput: string;
  idleFields: Array<{ label: string; value: string }>;
};

const WORKFLOW_NODE_BLUEPRINTS: Record<WorkflowNodeType, WorkflowNodeBlueprint> = {
  character_description: {
    id: "node-character-description",
    title: "Character Description",
    accent: "from-[#F6D365]/25 via-[#FDA085]/18 to-transparent",
    idleSummary: "Describe the hero, style, and template for the reusable character asset.",
    idleOutput: "Draft ready",
    idleFields: [],
  },
  prompt_build: {
    id: "node-prompt-build",
    title: "Prompt Build",
    accent: "from-[#8EC5FC]/20 via-[#E0C3FC]/16 to-transparent",
    idleSummary: "Convert the character draft into a binding-first generation prompt.",
    idleOutput: "Awaiting draft",
    idleFields: [
      { label: "Bias", value: "Binding Friendly" },
      { label: "Views", value: "4 Required" },
      { label: "Provider", value: "Single API" },
    ],
  },
  image_generation: {
    id: "node-image-generation",
    title: "Image Generation",
    accent: "from-[#43E97B]/20 via-[#38F9D7]/16 to-transparent",
    idleSummary: "Generate front, side, three-quarter, and base expression views.",
    idleOutput: "Awaiting prompt",
    idleFields: [
      { label: "Front", value: "Pending" },
      { label: "Side", value: "Pending" },
      { label: "3/4", value: "Pending" },
    ],
  },
  standardization: {
    id: "node-standardization",
    title: "Standardization",
    accent: "from-[#5EFCE8]/18 via-[#736EFE]/16 to-transparent",
    idleSummary: "Check full-body framing, isolate the subject, and normalize view groups.",
    idleOutput: "Awaiting images",
    idleFields: [
      { label: "Body Fit", value: "Pending" },
      { label: "Background", value: "Pending" },
      { label: "Pose", value: "Pending" },
    ],
  },
  character_assetization: {
    id: "node-character-assetization",
    title: "Character Assetization",
    accent: "from-[#F093FB]/18 via-[#F5576C]/16 to-transparent",
    idleSummary: "Build layered outputs, assign the shared rig profile, and save the manifest.",
    idleOutput: "Awaiting normalized views",
    idleFields: [
      { label: "Rig", value: "Pending" },
      { label: "Layers", value: "Pending" },
      { label: "Manifest", value: "Pending" },
    ],
  },
  motion_preview: {
    id: "node-motion-preview",
    title: "Motion Preview",
    accent: "from-[#FCCB90]/18 via-[#D57EEB]/16 to-transparent",
    idleSummary: "Preview the mapped character against a template action before saving.",
    idleOutput: "Awaiting asset",
    idleFields: [
      { label: "Action", value: "attack_start" },
      { label: "Preview", value: "2.5D layered" },
      { label: "Loop", value: "Pending" },
    ],
  },
};

export const createInitialCharacterDraft = (): CharacterDraft => ({
  name: "Astra Vale",
  concept: "Lead swordswoman for urban fantasy action scenes.",
  style: "Anime cinematic",
  templateType: "adult_female",
});

const formatTemplateLabel = (templateType: CharacterDraft["templateType"]) =>
  templateType.replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());

const buildCharacterDescriptionNode = (
  draft: CharacterDraft,
  status: WorkflowNodeStatus,
  output: string,
): WorkflowNode => ({
  id: WORKFLOW_NODE_BLUEPRINTS.character_description.id,
  type: "character_description",
  title: WORKFLOW_NODE_BLUEPRINTS.character_description.title,
  summary: draft.concept,
  status,
  output,
  accent: WORKFLOW_NODE_BLUEPRINTS.character_description.accent,
  fields: [
    { label: "Name", value: draft.name },
    { label: "Style", value: draft.style },
    { label: "Template", value: formatTemplateLabel(draft.templateType) },
  ],
});

const buildIdleNode = (
  type: Exclude<WorkflowNodeType, "character_description">,
  status: WorkflowNodeStatus,
): WorkflowNode => {
  const blueprint = WORKFLOW_NODE_BLUEPRINTS[type];

  return {
    id: blueprint.id,
    type,
    title: blueprint.title,
    summary: blueprint.idleSummary,
    status,
    output: blueprint.idleOutput,
    accent: blueprint.accent,
    fields: blueprint.idleFields,
  };
};

export const NODE_LIBRARY_ITEMS: NodeLibraryItem[] = [
  {
    type: "character_description",
    title: "Character Description",
    summary: "Role, style, template",
  },
  {
    type: "prompt_build",
    title: "Prompt Build",
    summary: "Binding-first prompt",
  },
  {
    type: "image_generation",
    title: "Image Generation",
    summary: "Front, side, 3/4, base",
  },
  {
    type: "standardization",
    title: "Standardization",
    summary: "Validate and normalize",
  },
  {
    type: "character_assetization",
    title: "Character Assetization",
    summary: "Layers, rig, manifest",
  },
  {
    type: "motion_preview",
    title: "Motion Preview",
    summary: "Map to action template",
  },
];

export const createWorkflowNodes = (draft: CharacterDraft): WorkflowNode[] =>
  NODE_SEQUENCE.map((type, index) =>
    type === "character_description"
      ? buildCharacterDescriptionNode(draft, "ready", "Draft ready")
      : buildIdleNode(type, index === 1 ? "idle" : "idle"),
  );

const DEFAULT_ACTIONS: ActionTemplate[] = [
  { id: "idle", name: "Idle", summary: "Balanced rest pose", durationLabel: "02.4s" },
  { id: "walk", name: "Walk", summary: "Forward locomotion", durationLabel: "03.8s" },
  { id: "wave", name: "Wave", summary: "Upper-body motion", durationLabel: "02.1s" },
  { id: "attack-start", name: "Attack Start", summary: "Combat anticipation", durationLabel: "03.2s" },
];

export const createInitialWorkspaceState = (projectId: string): WorkspaceState => ({
  projectId,
  workflowRunId: null,
  selectedNodeId: WORKFLOW_NODE_BLUEPRINTS.character_description.id,
  draft: createInitialCharacterDraft(),
  nodes: createWorkflowNodes(createInitialCharacterDraft()),
  promptBundle: null,
  generatedImages: [],
  standardizationResult: null,
  actions: DEFAULT_ACTIONS,
  characters: [],
  activityLabel: "Draft ready",
  recentNodeRuns: [],
});

export const findWorkflowNode = (state: WorkspaceState, nodeId: string) =>
  state.nodes.find((node) => node.id === nodeId) ?? null;

export const getSelectedNode = (state: WorkspaceState) =>
  findWorkflowNode(state, state.selectedNodeId);
