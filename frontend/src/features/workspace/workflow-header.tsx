import { ArrowLeft, Command, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { ProjectItem } from "@/types/project";

type WorkflowHeaderProps = {
  project: ProjectItem | null;
  onBack: () => void;
};

export function WorkflowHeader({ project, onBack }: WorkflowHeaderProps) {
  return (
    <header className="relative z-20 flex items-center justify-between gap-4">
      <div className="flex items-center gap-4">
        <div className="flex size-11 items-center justify-center rounded-2xl bg-white text-black shadow-[0_0_36px_rgba(255,255,255,0.12)]">
          <Command size={20} />
        </div>
        <div className="space-y-1">
          <div className="text-3xl font-black uppercase tracking-[-0.05em]">FinCap</div>
          <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.28em] text-white/40">
            <Sparkles size={12} />
            Character Asset Workflow
          </div>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="hidden rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 md:block">
          <div className="text-[11px] font-semibold text-white/80">{project?.name ?? "Untitled Project"}</div>
          <div className="mt-1 text-[10px] uppercase tracking-[0.24em] text-white/35">
            {project?.meta ?? "No source media"}
          </div>
        </div>

        <Button
          variant="outline"
          className="h-11 rounded-2xl border-white/10 bg-white/[0.03] px-4 text-[11px] font-black uppercase tracking-[0.24em] text-white/70 hover:border-white/30 hover:bg-white/[0.05] hover:text-white"
          onClick={onBack}
        >
          <ArrowLeft size={14} />
          Projects
        </Button>
      </div>
    </header>
  );
}
