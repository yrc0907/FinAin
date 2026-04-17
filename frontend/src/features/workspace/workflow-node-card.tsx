import { CheckCircle2, CircleDashed, LoaderCircle, TriangleAlert } from "lucide-react";

import { cn } from "@/lib/utils";

import type { WorkflowNode, WorkflowNodeStatus } from "./types";

type WorkflowNodeCardProps = {
  node: WorkflowNode;
  selected: boolean;
  onSelect: (nodeId: string) => void;
};

const STATUS_ICON: Record<WorkflowNodeStatus, React.ReactNode> = {
  idle: <CircleDashed size={14} className="opacity-60" />,
  ready: <CircleDashed size={14} />,
  running: <LoaderCircle size={14} className="animate-spin" />,
  success: <CheckCircle2 size={14} />,
  failed: <TriangleAlert size={14} />,
};

export function WorkflowNodeCard({ node, selected, onSelect }: WorkflowNodeCardProps) {
  return (
    <button
      type="button"
      onClick={() => onSelect(node.id)}
      className={cn(
        "workflow-node relative w-full overflow-hidden rounded-[28px] border p-5 text-left transition-all",
        selected
          ? "border-white/30 bg-white/[0.08] shadow-[0_0_50px_rgba(255,255,255,0.08)]"
          : "border-white/8 bg-white/[0.025] hover:border-white/18 hover:bg-white/[0.045]",
      )}
    >
      <div className={cn("absolute inset-0 bg-gradient-to-br opacity-90", node.accent)} />
      <div className="relative z-10">
        <div className="flex items-center justify-between gap-3">
          <div className="text-sm font-black uppercase tracking-[0.2em] text-white/70">{node.title}</div>
          <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-white/55">
            {STATUS_ICON[node.status]}
            {node.status}
          </div>
        </div>

        <p className="mt-3 max-w-xl text-sm leading-6 text-white/80">{node.summary}</p>

        <div className="mt-4 flex items-center justify-between gap-3 text-[11px] uppercase tracking-[0.24em] text-white/42">
          <span>{node.type.replace(/_/g, " ")}</span>
          <span>{node.output}</span>
        </div>
      </div>
    </button>
  );
}
