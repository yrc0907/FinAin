import { Film, MoveRight } from "lucide-react";

import type {
  ActionTemplate,
  CharacterDraft,
  GeneratedImage,
  PromptBundle,
  StandardizationResult,
  WorkflowNode,
} from "./types";

type WorkflowPreviewProps = {
  node: WorkflowNode | null;
  action: ActionTemplate | null;
  draft: CharacterDraft;
  promptBundle: PromptBundle | null;
  generatedImages: GeneratedImage[];
  standardizationResult: StandardizationResult | null;
  activityLabel: string;
};

const PROMPT_ITEMS = [
  { key: "basePrompt", label: "Base" },
  { key: "frontPrompt", label: "Front" },
  { key: "sidePrompt", label: "Side" },
  { key: "threeQuarterPrompt", label: "3/4" },
  { key: "expressionPrompt", label: "Expression" },
] as const;

export function WorkflowPreview({
  node,
  action,
  draft,
  promptBundle,
  generatedImages,
  standardizationResult,
  activityLabel,
}: WorkflowPreviewProps) {
  if (node?.type === "prompt_build" && promptBundle) {
    return (
      <section className="workflow-panel space-y-4">
        <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.24em] text-white/55">
          <Film size={14} />
          Prompt Output
        </div>

        <div className="space-y-3 rounded-[28px] border border-white/10 bg-[#060606] p-5">
          {PROMPT_ITEMS.map((item) => (
            <div
              key={item.key}
              className="rounded-2xl border border-white/8 bg-white/[0.03] px-4 py-3"
            >
              <div className="text-[11px] uppercase tracking-[0.22em] text-white/38">{item.label}</div>
              <div className="mt-2 text-sm leading-6 text-white">
                {promptBundle[item.key]}
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (node?.type === "image_generation" && generatedImages.length > 0) {
    return (
      <section className="workflow-panel space-y-4">
        <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.24em] text-white/55">
          <Film size={14} />
          Image Output
        </div>

        <div className="grid grid-cols-2 gap-3 rounded-[28px] border border-white/10 bg-[#060606] p-5">
          {generatedImages.map((image) => (
            <div key={image.id} className="space-y-2 rounded-2xl border border-white/8 bg-white/[0.03] p-3">
              <img
                src={image.imageUrl}
                alt={`${image.viewType} view`}
                className="aspect-square w-full rounded-xl object-cover"
              />
              <div className="text-[11px] uppercase tracking-[0.2em] text-white/40">{image.viewType}</div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (node?.type === "standardization" && standardizationResult) {
    return (
      <section className="workflow-panel space-y-4">
        <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.24em] text-white/55">
          <Film size={14} />
          Standardization
        </div>

        <div className="space-y-4 rounded-[28px] border border-white/10 bg-[#060606] p-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-white/8 bg-white/[0.03] px-4 py-3">
              <div className="text-[11px] uppercase tracking-[0.22em] text-white/38">Readiness</div>
              <div className="mt-2 text-sm font-semibold text-white">
                {standardizationResult.readiness}
              </div>
            </div>
            <div className="rounded-2xl border border-white/8 bg-white/[0.03] px-4 py-3">
              <div className="text-[11px] uppercase tracking-[0.22em] text-white/38">Rig</div>
              <div className="mt-2 text-sm font-semibold text-white">
                {standardizationResult.rigProfile}
              </div>
            </div>
            <div className="rounded-2xl border border-white/8 bg-white/[0.03] px-4 py-3">
              <div className="text-[11px] uppercase tracking-[0.22em] text-white/38">Cover</div>
              <div className="mt-2 text-sm font-semibold text-white">
                {standardizationResult.coverViewType}
              </div>
            </div>
            <div className="rounded-2xl border border-white/8 bg-white/[0.03] px-4 py-3">
              <div className="text-[11px] uppercase tracking-[0.22em] text-white/38">Issues</div>
              <div className="mt-2 text-sm font-semibold text-white">
                {standardizationResult.issueCount}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {standardizationResult.standardizedImages.map((image) => (
              <div key={image.id} className="space-y-2 rounded-2xl border border-white/8 bg-white/[0.03] p-3">
                <img
                  src={image.imageUrl}
                  alt={`${image.viewType} standardized view`}
                  className="aspect-square w-full rounded-xl object-cover"
                />
                <div className="flex items-center justify-between gap-3 text-[11px] uppercase tracking-[0.2em] text-white/40">
                  <span>{image.viewType}</span>
                  <span>{image.status}</span>
                </div>
                <div className="text-xs text-white/65">{`${image.width} x ${image.height}`}</div>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="workflow-panel space-y-4">
      <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.24em] text-white/55">
        <Film size={14} />
        Motion Preview
      </div>

      <div className="relative overflow-hidden rounded-[28px] border border-white/10 bg-[#060606] p-5">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.12),transparent_52%)]" />
        <div className="relative z-10">
          <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-3 text-center">
            <div className="rounded-[24px] border border-white/10 bg-white/[0.03] px-4 py-8">
              <div className="mx-auto h-32 w-20 rounded-full border border-white/15 bg-white/[0.04]" />
              <div className="mt-3 text-[11px] uppercase tracking-[0.22em] text-white/40">Source</div>
            </div>
            <MoveRight size={18} className="mx-auto text-white/35" />
            <div className="rounded-[24px] border border-white/10 bg-white/[0.05] px-4 py-8">
              <div className="mx-auto h-32 w-20 rounded-full border border-white/20 bg-gradient-to-b from-white/14 to-white/[0.03]" />
              <div className="mt-3 text-[11px] uppercase tracking-[0.22em] text-white/40">Mapped</div>
            </div>
          </div>

          <div className="mt-5 grid gap-3 text-[11px] uppercase tracking-[0.22em] text-white/45 sm:grid-cols-2">
            <div className="rounded-2xl border border-white/8 bg-white/[0.03] px-4 py-3">
              <div>Node</div>
              <div className="mt-2 text-sm font-semibold tracking-normal text-white">
                {node?.title ?? "No node selected"}
              </div>
            </div>
            <div className="rounded-2xl border border-white/8 bg-white/[0.03] px-4 py-3">
              <div>Action</div>
              <div className="mt-2 text-sm font-semibold tracking-normal text-white">
                {action?.name ?? "No action"}
              </div>
            </div>
            <div className="rounded-2xl border border-white/8 bg-white/[0.03] px-4 py-3 sm:col-span-2">
              <div>Asset</div>
              <div className="mt-2 flex items-center justify-between gap-3 text-sm font-semibold tracking-normal text-white">
                <span>{draft.name}</span>
                <span className="text-[11px] uppercase tracking-[0.2em] text-white/45">{activityLabel}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
