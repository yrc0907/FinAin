import type {
  CharacterAssetListItem,
  CharacterDraft,
  GeneratedImage,
  PromptBundle,
  StandardizationResult,
  WorkflowNode,
  WorkflowRunHistoryItem,
} from "@/features/workspace/types";

import { ensureBackendReady, resolveBackendUrl } from "./backend-runtime";

const buildApiUrl = (path: string) => `${resolveBackendUrl()}${path}`;

const extractBackendError = async (response: Response) => {
  const fallback = `HTTP ${response.status}`;
  const text = await response.text();

  if (!text) {
    return fallback;
  }

  try {
    const parsed = JSON.parse(text) as { detail?: string; message?: string };
    return parsed.detail || parsed.message || fallback;
  } catch {
    return text.length > 160 ? `${text.slice(0, 157)}...` : text;
  }
};

export type WorkflowSnapshot = {
  workflowRunId: string;
  projectId: string;
  draft: CharacterDraft;
  nodes: WorkflowNode[];
  activityLabel: string;
  activeNodeId: string;
  promptBundle: PromptBundle | null;
  generatedImages: GeneratedImage[];
  standardizationResult: StandardizationResult | null;
  characterAssets: CharacterAssetListItem[];
  recentNodeRuns: WorkflowRunHistoryItem[];
};

export const fetchProjectWorkflow = async (projectId: string) => {
  await ensureBackendReady();
  const response = await fetch(buildApiUrl(`/api/projects/${projectId}/workflow`));

  if (!response.ok) {
    throw new Error(await extractBackendError(response));
  }

  return (await response.json()) as WorkflowSnapshot;
};

export const updateProjectWorkflowDraftRequest = async (
  projectId: string,
  patch: Partial<CharacterDraft>,
) => {
  await ensureBackendReady();
  const response = await fetch(buildApiUrl(`/api/projects/${projectId}/workflow/draft`), {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(patch),
  });

  if (!response.ok) {
    throw new Error(await extractBackendError(response));
  }

  return (await response.json()) as WorkflowSnapshot;
};

export const runSelectedWorkflowNodeRequest = async (projectId: string, nodeId: string) => {
  await ensureBackendReady();
  const response = await fetch(buildApiUrl(`/api/projects/${projectId}/workflow/run-selected-node`), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ nodeId }),
  });

  if (!response.ok) {
    throw new Error(await extractBackendError(response));
  }

  return (await response.json()) as WorkflowSnapshot;
};

export const saveCharacterAssetRequest = async (projectId: string) => {
  await ensureBackendReady();
  const response = await fetch(buildApiUrl(`/api/projects/${projectId}/workflow/save-character-asset`), {
    method: "POST",
  });

  if (!response.ok) {
    throw new Error(await extractBackendError(response));
  }

  return (await response.json()) as WorkflowSnapshot;
};

export const applyCharacterAssetRequest = async (projectId: string, assetId: string) => {
  await ensureBackendReady();
  const response = await fetch(
    buildApiUrl(`/api/projects/${projectId}/workflow/apply-character-asset`),
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ assetId }),
    },
  );

  if (!response.ok) {
    throw new Error(await extractBackendError(response));
  }

  return (await response.json()) as WorkflowSnapshot;
};
