import { Play, SlidersHorizontal } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

import type { CharacterDraft } from "./types";
import type { WorkflowNode } from "./types";

type WorkflowInspectorProps = {
  node: WorkflowNode | null;
  draft: CharacterDraft;
  activityLabel: string;
  runDisabled: boolean;
  onDraftChange: (patch: Partial<CharacterDraft>) => void;
  onRunSelectedNode: () => void;
};

type FieldBlockProps = {
  label: string;
  children: React.ReactNode;
};

function FieldBlock({ label, children }: FieldBlockProps) {
  return (
    <label className="block space-y-2">
      <span className="text-[11px] font-black uppercase tracking-[0.2em] text-white/45">{label}</span>
      {children}
    </label>
  );
}

export function WorkflowInspector({
  node,
  draft,
  activityLabel,
  runDisabled,
  onDraftChange,
  onRunSelectedNode,
}: WorkflowInspectorProps) {
  const isCharacterDescription = node?.type === "character_description";

  return (
    <section className="workflow-panel space-y-4">
      <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.24em] text-white/55">
        <SlidersHorizontal size={14} />
        Node Settings
      </div>

      <div className="rounded-[28px] border border-white/10 bg-white/[0.03] p-5">
        <div className="text-[11px] uppercase tracking-[0.24em] text-white/40">
          {node?.type.replace(/_/g, " ") ?? "No selection"}
        </div>
        <div className="mt-3 text-xl font-black tracking-[-0.03em] text-white">
          {node?.title ?? "Select a node"}
        </div>
        <p className="mt-3 text-sm leading-6 text-white/70">
          {node?.summary ?? "Choose a workflow node to inspect its bindings, outputs, and parameters."}
        </p>

        {isCharacterDescription ? (
          <div className="mt-5 space-y-4">
            <FieldBlock label="Character Name">
              <Input
                aria-label="Character Name"
                value={draft.name}
                onChange={(event) => onDraftChange({ name: event.target.value })}
              />
            </FieldBlock>

            <FieldBlock label="Character Concept">
              <Textarea
                aria-label="Character Concept"
                value={draft.concept}
                onChange={(event) => onDraftChange({ concept: event.target.value })}
              />
            </FieldBlock>

            <FieldBlock label="Visual Style">
              <Input
                aria-label="Visual Style"
                value={draft.style}
                onChange={(event) => onDraftChange({ style: event.target.value })}
              />
            </FieldBlock>

            <FieldBlock label="Template">
              <Select
                value={draft.templateType}
                onValueChange={(value) =>
                  onDraftChange({ templateType: value as CharacterDraft["templateType"] })
                }
              >
                <SelectTrigger aria-label="Template Type">
                  <SelectValue placeholder="Select template" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="adult_female">Adult Female</SelectItem>
                  <SelectItem value="adult_male">Adult Male</SelectItem>
                  <SelectItem value="youth">Youth</SelectItem>
                </SelectContent>
              </Select>
            </FieldBlock>
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            {(node?.fields ?? []).map((field) => (
              <div
                key={field.label}
                className="flex items-center justify-between gap-3 rounded-2xl border border-white/8 bg-black/30 px-4 py-3"
              >
                <span className="text-[11px] uppercase tracking-[0.22em] text-white/38">{field.label}</span>
                <span className="text-sm font-semibold text-white">{field.value}</span>
              </div>
            ))}
          </div>
        )}

        <div className="mt-5 flex items-center justify-between gap-3 rounded-2xl border border-white/8 bg-black/30 px-4 py-3">
          <div>
            <div className="text-[11px] uppercase tracking-[0.22em] text-white/38">Workflow Status</div>
            <div className="mt-1 text-sm font-semibold text-white">{activityLabel}</div>
          </div>
          <Button
            className="h-10 rounded-xl bg-white px-4 text-[11px] font-black uppercase tracking-[0.2em] text-black hover:bg-white/90"
            disabled={runDisabled}
            onClick={onRunSelectedNode}
          >
            <Play size={14} />
            Run Node
          </Button>
        </div>
      </div>
    </section>
  );
}
