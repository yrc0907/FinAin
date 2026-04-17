import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { WorkflowSnapshot } from "@/lib/workflows";
import { ProjectWorkspace } from "./project-workspace";

const fetchProjectWorkflow = vi.fn();
const updateProjectWorkflowDraftRequest = vi.fn();
const runSelectedWorkflowNodeRequest = vi.fn();
const saveCharacterAssetRequest = vi.fn();
const applyCharacterAssetRequest = vi.fn();

vi.mock("@/lib/workflows", () => ({
  fetchProjectWorkflow: (projectId: string) => fetchProjectWorkflow(projectId),
  updateProjectWorkflowDraftRequest: (projectId: string, patch: Record<string, string>) =>
    updateProjectWorkflowDraftRequest(projectId, patch),
  runSelectedWorkflowNodeRequest: (projectId: string, nodeId: string) =>
    runSelectedWorkflowNodeRequest(projectId, nodeId),
  saveCharacterAssetRequest: (projectId: string) => saveCharacterAssetRequest(projectId),
  applyCharacterAssetRequest: (projectId: string, assetId: string) =>
    applyCharacterAssetRequest(projectId, assetId),
}));

const project = {
  id: "project-1",
  name: "Hero Lab",
  meta: "Video | 1.2GB",
  createdAt: 1,
  updatedAt: 1,
  deletedAt: null,
};

const workflowSnapshot: WorkflowSnapshot = {
  workflowRunId: "run-1",
  projectId: "project-1",
  draft: {
    name: "Astra Vale",
    concept: "Lead swordswoman for urban fantasy action scenes.",
    style: "Anime cinematic",
    templateType: "adult_female",
  },
  nodes: [
    {
      id: "node-character-description",
      type: "character_description",
      title: "Character Description",
      summary: "Lead swordswoman for urban fantasy action scenes.",
      status: "ready",
      output: "Draft ready",
      accent: "from-[#F6D365]/25 via-[#FDA085]/18 to-transparent",
      fields: [
        { label: "Name", value: "Astra Vale" },
        { label: "Style", value: "Anime cinematic" },
        { label: "Template", value: "Adult Female" },
      ],
    },
    {
      id: "node-prompt-build",
      type: "prompt_build",
      title: "Prompt Build",
      summary: "Convert the character draft into a binding-first generation prompt.",
      status: "idle",
      output: "Awaiting draft",
      accent: "from-[#8EC5FC]/20 via-[#E0C3FC]/16 to-transparent",
      fields: [
        { label: "Bias", value: "Binding Friendly" },
        { label: "Views", value: "4 Required" },
        { label: "Provider", value: "Single API" },
      ],
    },
    {
      id: "node-image-generation",
      type: "image_generation",
      title: "Image Generation",
      summary: "Generate front, side, three-quarter, and base expression views.",
      status: "idle",
      output: "Awaiting prompt",
      accent: "from-[#43E97B]/20 via-[#38F9D7]/16 to-transparent",
      fields: [
        { label: "Front", value: "Pending" },
        { label: "Side", value: "Pending" },
        { label: "3/4", value: "Pending" },
      ],
    },
  ],
  activityLabel: "Draft ready",
  activeNodeId: "node-character-description",
  promptBundle: null,
  generatedImages: [],
  standardizationResult: null,
  characterAssets: [],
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
};

beforeEach(() => {
  fetchProjectWorkflow.mockReset();
  updateProjectWorkflowDraftRequest.mockReset();
  runSelectedWorkflowNodeRequest.mockReset();
  saveCharacterAssetRequest.mockReset();
  applyCharacterAssetRequest.mockReset();

  fetchProjectWorkflow.mockResolvedValue(workflowSnapshot);
  updateProjectWorkflowDraftRequest.mockResolvedValue({
    ...workflowSnapshot,
    draft: { ...workflowSnapshot.draft, name: "Nova Cross" },
    activityLabel: "Draft updated",
  });
  runSelectedWorkflowNodeRequest.mockResolvedValue({
    ...workflowSnapshot,
    nodes: [
      { ...workflowSnapshot.nodes[0], status: "success", output: "Draft locked" },
      {
        ...workflowSnapshot.nodes[1],
        status: "running",
        output: "Building prompt",
        fields: [
          { label: "Bias", value: "Binding Friendly" },
          { label: "Views", value: "4 Required" },
          { label: "Provider", value: "Calling API" },
        ],
      },
    ],
    activityLabel: "Prompt Build running",
    activeNodeId: "node-prompt-build",
    promptBundle: {
      basePrompt: "Nova Cross base prompt",
      frontPrompt: "Nova Cross front view",
      sidePrompt: "Nova Cross side view",
      threeQuarterPrompt: "Nova Cross three-quarter view",
      expressionPrompt: "Nova Cross neutral expression",
    },
    generatedImages: [],
    characterAssets: [],
  });
  saveCharacterAssetRequest.mockResolvedValue({
    ...workflowSnapshot,
    activeNodeId: "node-standardization",
    activityLabel: "Character asset saved",
    promptBundle: {
      basePrompt: "Astra base prompt",
      frontPrompt: "Astra front view",
      sidePrompt: "Astra side view",
      threeQuarterPrompt: "Astra three-quarter view",
      expressionPrompt: "Astra neutral expression",
    },
    generatedImages: [
      {
        id: "image-front",
        viewType: "front",
        prompt: "Astra front view",
        imageUrl: "/workflow-media/run-1/image_generation/front.png",
        createdAt: 123,
      },
    ],
    characterAssets: [
      {
        id: "character-asset-1",
        name: "Astra Vale",
        templateType: "adult_female",
        status: "ready",
        updatedAt: 123,
        updatedLabel: "2026-04-17",
        coverImageUrl: "/workflow-media/character-assets/character-asset-1/front.png",
      },
    ],
  });
  applyCharacterAssetRequest.mockResolvedValue({
    ...workflowSnapshot,
    draft: {
      name: "Astra Vale",
      concept: "Lead swordswoman for urban fantasy action scenes.",
      style: "Anime cinematic",
      templateType: "adult_female",
    },
    nodes: [
      { ...workflowSnapshot.nodes[0], status: "success", output: "Draft locked" },
      {
        ...workflowSnapshot.nodes[1],
        status: "success",
        output: "Prompt built",
      },
      {
        ...workflowSnapshot.nodes[2],
        status: "success",
        output: "Views generated",
      },
    ],
    activityLabel: "Standardization running",
    activeNodeId: "node-standardization",
    promptBundle: {
      basePrompt: "Astra base prompt",
      frontPrompt: "Astra front view",
      sidePrompt: "Astra side view",
      threeQuarterPrompt: "Astra three-quarter view",
      expressionPrompt: "Astra neutral expression",
    },
    generatedImages: [
      {
        id: "image-front",
        viewType: "front",
        prompt: "Astra front view",
        imageUrl: "/workflow-media/run-1/image_generation/front.png",
        createdAt: 123,
      },
    ],
    characterAssets: [
      {
        id: "character-asset-1",
        name: "Astra Vale",
        templateType: "adult_female",
        status: "ready",
        updatedAt: 123,
        updatedLabel: "2026-04-17",
        coverImageUrl: "/workflow-media/character-assets/character-asset-1/front.png",
      },
    ],
  });
});

describe("ProjectWorkspace", () => {
  it("loads the workflow shell from the workflow api", async () => {
    render(<ProjectWorkspace project={project} onBack={() => {}} />);

    await waitFor(() => expect(fetchProjectWorkflow).toHaveBeenCalledWith("project-1"));
    expect(screen.getByText("Workflow")).toBeInTheDocument();
    expect(screen.getByText("Node Library")).toBeInTheDocument();
    expect(screen.getAllByText("Motion Preview").length).toBeGreaterThan(0);
    expect(screen.getByText("Recent Runs")).toBeInTheDocument();
  });

  it("lets the user edit the character name from the inspector", async () => {
    render(<ProjectWorkspace project={project} onBack={() => {}} />);

    fireEvent.change(screen.getByLabelText("Character Name"), {
      target: { value: "Nova Cross" },
    });

    await waitFor(() =>
      expect(updateProjectWorkflowDraftRequest).toHaveBeenCalledWith("project-1", {
        name: "Nova Cross",
      }),
    );
    expect(screen.getByDisplayValue("Nova Cross")).toBeInTheDocument();
    expect(screen.getAllByText("Draft updated").length).toBeGreaterThan(0);
  });

  it("advances workflow status when running the selected node", async () => {
    render(<ProjectWorkspace project={project} onBack={() => {}} />);

    fireEvent.click(screen.getByRole("button", { name: "Run Node" }));

    await waitFor(() =>
      expect(runSelectedWorkflowNodeRequest).toHaveBeenCalledWith(
        "project-1",
        "node-character-description",
      ),
    );
    expect(screen.getAllByText("Prompt Build running").length).toBeGreaterThan(0);
  });

  it("renders prompt bundle output when prompt build is selected", async () => {
    fetchProjectWorkflow.mockResolvedValueOnce({
      ...workflowSnapshot,
      activeNodeId: "node-prompt-build",
      promptBundle: {
        basePrompt: "Nova Cross base prompt",
        frontPrompt: "Nova Cross front view",
        sidePrompt: "Nova Cross side view",
        threeQuarterPrompt: "Nova Cross three-quarter view",
        expressionPrompt: "Nova Cross neutral expression",
      },
    });

    render(<ProjectWorkspace project={project} onBack={() => {}} />);

    await waitFor(() => expect(fetchProjectWorkflow).toHaveBeenCalledWith("project-1"));
    expect(screen.getByText("Nova Cross base prompt")).toBeInTheDocument();
    expect(screen.getByText("Nova Cross front view")).toBeInTheDocument();
  });

  it("renders generated image previews when image generation is selected", async () => {
    fetchProjectWorkflow.mockResolvedValueOnce({
      ...workflowSnapshot,
      activeNodeId: "node-image-generation",
      nodes: workflowSnapshot.nodes.map((node) =>
        node.id === "node-image-generation"
          ? { ...node, status: "running", output: "Generating views" }
          : node,
      ),
      generatedImages: [
        {
          id: "image-front",
          viewType: "front",
          prompt: "Nova Cross front view",
          imageUrl: "/workflow-media/run-1/image_generation/front.png",
          createdAt: 123,
        },
        {
          id: "image-side",
          viewType: "side",
          prompt: "Nova Cross side view",
          imageUrl: "/workflow-media/run-1/image_generation/side.png",
          createdAt: 124,
        },
      ],
      characterAssets: [],
    });

    render(<ProjectWorkspace project={project} onBack={() => {}} />);

    await waitFor(() => expect(fetchProjectWorkflow).toHaveBeenCalledWith("project-1"));
    expect(screen.getByAltText("front view")).toBeInTheDocument();
    expect(screen.getByAltText("side view")).toBeInTheDocument();
  });

  it("renders standardization results when the standardization node is selected", async () => {
    fetchProjectWorkflow.mockResolvedValueOnce({
      ...workflowSnapshot,
      activeNodeId: "node-standardization",
      nodes: [
        ...workflowSnapshot.nodes,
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
            sourceImageId: "image-front",
            imageUrl: "/workflow-media/run-1/standardization/front.png",
            width: 800,
            height: 800,
            status: "ready",
          },
        ],
        updatedAt: 123,
      },
    });

    render(<ProjectWorkspace project={project} onBack={() => {}} />);

    await waitFor(() => expect(fetchProjectWorkflow).toHaveBeenCalledWith("project-1"));
    expect(screen.getByText("ready_for_assetization")).toBeInTheDocument();
    expect(screen.getByText("adult_female_v1")).toBeInTheDocument();
    expect(screen.getAllByText("front").length).toBeGreaterThan(0);
    expect(screen.getByText("800 x 800")).toBeInTheDocument();
  });

  it("falls back to the default preview shell when standardization data is missing", async () => {
    fetchProjectWorkflow.mockResolvedValueOnce({
      ...workflowSnapshot,
      activeNodeId: "node-standardization",
      nodes: [
        ...workflowSnapshot.nodes,
        {
          id: "node-standardization",
          type: "standardization",
          title: "Standardization",
          summary: "Check full-body framing, isolate the subject, and normalize view groups.",
          status: "running",
          output: "Normalizing views",
          accent: "from-[#5EFCE8]/18 via-[#736EFE]/16 to-transparent",
          fields: [
            { label: "Body Fit", value: "Matching" },
            { label: "Background", value: "Cleaning" },
            { label: "Pose", value: "Checking" },
          ],
        },
      ],
      standardizationResult: null,
    });

    render(<ProjectWorkspace project={project} onBack={() => {}} />);

    await waitFor(() => expect(fetchProjectWorkflow).toHaveBeenCalledWith("project-1"));
    expect(screen.getByText("Mapped")).toBeInTheDocument();
  });

  it("saves the current workflow outputs into the character library", async () => {
    fetchProjectWorkflow.mockResolvedValueOnce({
      ...workflowSnapshot,
      activeNodeId: "node-image-generation",
      promptBundle: {
        basePrompt: "Astra base prompt",
        frontPrompt: "Astra front view",
        sidePrompt: "Astra side view",
        threeQuarterPrompt: "Astra three-quarter view",
        expressionPrompt: "Astra neutral expression",
      },
      generatedImages: [
        {
          id: "image-front",
          viewType: "front",
          prompt: "Astra front view",
          imageUrl: "/workflow-media/run-1/image_generation/front.png",
          createdAt: 123,
        },
      ],
      characterAssets: [],
    });

    render(<ProjectWorkspace project={project} onBack={() => {}} />);

    await waitFor(() => expect(fetchProjectWorkflow).toHaveBeenCalledWith("project-1"));
    fireEvent.click(screen.getByRole("button", { name: "Save Current" }));

    await waitFor(() => expect(saveCharacterAssetRequest).toHaveBeenCalledWith("project-1"));
    expect(screen.getAllByText("Astra Vale").length).toBeGreaterThan(0);
  });

  it("applies a saved character asset back into the workflow", async () => {
    fetchProjectWorkflow.mockResolvedValueOnce({
      ...workflowSnapshot,
      characterAssets: [
        {
          id: "character-asset-1",
          name: "Astra Vale",
          templateType: "adult_female",
          status: "ready",
          updatedAt: 123,
          updatedLabel: "2026-04-17",
          coverImageUrl: "/workflow-media/character-assets/character-asset-1/front.png",
        },
      ],
    });

    render(<ProjectWorkspace project={project} onBack={() => {}} />);

    await waitFor(() => expect(fetchProjectWorkflow).toHaveBeenCalledWith("project-1"));
    fireEvent.click(screen.getByRole("button", { name: "Reuse Astra Vale" }));

    await waitFor(() =>
      expect(applyCharacterAssetRequest).toHaveBeenCalledWith("project-1", "character-asset-1"),
    );
    expect(screen.getAllByText("Standardization running").length).toBeGreaterThan(0);
  });
});
