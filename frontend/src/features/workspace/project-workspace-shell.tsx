import { useEffect, useRef, useState, useTransition } from "react";

import type { ProjectItem } from "@/types/project";
import {
  applyCharacterAssetRequest,
  fetchProjectWorkflow,
  runSelectedWorkflowNodeRequest,
  saveCharacterAssetRequest,
  updateProjectWorkflowDraftRequest,
} from "@/lib/workflows";

import { createInitialWorkspaceState, getSelectedNode, NODE_LIBRARY_ITEMS } from "./workflow-data";
import { WorkflowCanvas } from "./workflow-canvas";
import { WorkflowHeader } from "./workflow-header";
import { WorkflowInspector } from "./workflow-inspector";
import { WorkflowPreview } from "./workflow-preview";
import { WorkflowRunHistory } from "./workflow-run-history";
import { WorkflowSidebar } from "./workflow-sidebar";
import type { WorkspaceState } from "./types";
import {
  applyWorkflowSnapshot,
  runSelectedWorkflowNode,
  selectWorkflowNode,
  updateCharacterDraft,
} from "./workflow-state";

type ProjectWorkspaceShellProps = {
  project: ProjectItem | null;
  onBack: () => void;
};

const createWorkspaceState = (projectId: string | null) =>
  createInitialWorkspaceState(projectId ?? "workspace-draft");

export function ProjectWorkspaceShell({ project, onBack }: ProjectWorkspaceShellProps) {
  const [state, setState] = useState<WorkspaceState>(() => createWorkspaceState(project?.id ?? null));
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const draftRequestRef = useRef(0);
  const runRequestRef = useRef(0);

  useEffect(() => {
    const projectId = project?.id ?? null;
    setState(createWorkspaceState(projectId));
    setErrorMessage(null);

    if (!projectId) {
      return;
    }

    let cancelled = false;

    void fetchProjectWorkflow(projectId)
      .then((snapshot) => {
        if (cancelled) {
          return;
        }

        setState((current) => applyWorkflowSnapshot(current, snapshot));
      })
      .catch((error: Error) => {
        if (cancelled) {
          return;
        }

        setErrorMessage(error.message);
      });

    return () => {
      cancelled = true;
    };
  }, [project?.id]);

  const selectedNode = getSelectedNode(state);
  const selectedAction = state.actions[3] ?? state.actions[0] ?? null;
  const canRunSelectedNode =
    selectedNode?.status === "ready" ||
    selectedNode?.status === "running" ||
    selectedNode?.status === "failed";

  const handleSelectNode = (nodeId: string) => {
    startTransition(() => {
      setState((current) => selectWorkflowNode(current, nodeId));
    });
  };

  const handleDraftChange = (patch: Parameters<typeof updateCharacterDraft>[1]) => {
    setState((current) => updateCharacterDraft(current, patch));
    setErrorMessage(null);

    if (!project?.id) {
      return;
    }

    const requestId = draftRequestRef.current + 1;
    draftRequestRef.current = requestId;

    void updateProjectWorkflowDraftRequest(project.id, patch)
      .then((snapshot) => {
        if (draftRequestRef.current !== requestId) {
          return;
        }

        setState((current) => applyWorkflowSnapshot(current, snapshot));
      })
      .catch((error: Error) => {
        if (draftRequestRef.current !== requestId) {
          return;
        }

        setErrorMessage(error.message);
      });
  };

  const handleRunSelectedNode = () => {
    if (!project?.id) {
      startTransition(() => {
        setState((current) => runSelectedWorkflowNode(current));
      });
      return;
    }

    const nodeId = state.selectedNodeId;
    setErrorMessage(null);

    startTransition(() => {
      setState((current) => runSelectedWorkflowNode(current));
    });

    const requestId = runRequestRef.current + 1;
    runRequestRef.current = requestId;

    void runSelectedWorkflowNodeRequest(project.id, nodeId)
      .then((snapshot) => {
        if (runRequestRef.current !== requestId) {
          return;
        }

        setState((current) => applyWorkflowSnapshot(current, snapshot));
      })
      .catch((error: Error) => {
        if (runRequestRef.current !== requestId) {
          return;
        }

        setErrorMessage(error.message);

        void fetchProjectWorkflow(project.id)
          .then((snapshot) => {
            if (runRequestRef.current !== requestId) {
              return;
            }

            setState((current) => applyWorkflowSnapshot(current, snapshot));
          })
          .catch(() => undefined);
      });
  };

  const handleSaveCharacterAsset = () => {
    if (!project?.id) {
      return;
    }

    setErrorMessage(null);

    void saveCharacterAssetRequest(project.id)
      .then((snapshot) => {
        setState((current) => applyWorkflowSnapshot(current, snapshot));
      })
      .catch((error: Error) => {
        setErrorMessage(error.message);
      });
  };

  const handleApplyCharacterAsset = (assetId: string) => {
    if (!project?.id) {
      return;
    }

    setErrorMessage(null);

    void applyCharacterAssetRequest(project.id, assetId)
      .then((snapshot) => {
        setState((current) => applyWorkflowSnapshot(current, snapshot));
      })
      .catch((error: Error) => {
        setErrorMessage(error.message);
      });
  };

  return (
    <div className="relative flex h-screen w-screen flex-col overflow-hidden bg-black p-6 text-white md:p-8">
      <div className="absolute inset-0 fincap-gradient pointer-events-none" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,0.08),transparent_30%),radial-gradient(circle_at_bottom_right,rgba(255,255,255,0.05),transparent_28%)] pointer-events-none" />

      <WorkflowHeader project={project} onBack={onBack} />

      <main className="relative z-10 mt-6 min-h-0 flex-1">
        <div className="grid h-full min-h-0 gap-4 xl:grid-cols-12">
          <WorkflowSidebar
            nodeLibrary={NODE_LIBRARY_ITEMS}
            characters={state.characters}
            actions={state.actions}
            canSaveCurrentAsset={Boolean(project?.id && state.promptBundle && state.generatedImages.length > 0)}
            onSaveCurrentAsset={handleSaveCharacterAsset}
            onApplyCharacterAsset={handleApplyCharacterAsset}
          />

          <WorkflowCanvas
            nodes={state.nodes}
            selectedNodeId={state.selectedNodeId}
            onSelectNode={handleSelectNode}
          />

          <div className="flex min-h-0 flex-col gap-4 xl:col-span-3">
            <WorkflowInspector
              node={selectedNode}
              draft={state.draft}
              activityLabel={state.activityLabel}
              runDisabled={!canRunSelectedNode}
              onDraftChange={handleDraftChange}
              onRunSelectedNode={handleRunSelectedNode}
            />
            <WorkflowPreview
              node={selectedNode}
              action={selectedAction}
              draft={state.draft}
              promptBundle={state.promptBundle}
              generatedImages={state.generatedImages}
              standardizationResult={state.standardizationResult}
              activityLabel={state.activityLabel}
            />
            <WorkflowRunHistory items={state.recentNodeRuns} />
          </div>
        </div>
      </main>

      <footer className="relative z-10 mt-4 flex items-center justify-between gap-3 px-1 text-[10px] uppercase tracking-[0.24em] text-white/28">
        <div className="flex items-center gap-2">
          <span className="inline-flex size-2 rounded-full bg-white/80" />
          Workspace Ready
        </div>
        <div>{errorMessage ?? (isPending ? "Selection syncing" : state.activityLabel)}</div>
      </footer>
    </div>
  );
}
