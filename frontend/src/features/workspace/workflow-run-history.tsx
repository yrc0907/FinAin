import { History } from "lucide-react";

import type { WorkflowRunHistoryItem } from "./types";

type WorkflowRunHistoryProps = {
  items: WorkflowRunHistoryItem[];
};

const formatRunCount = (runCount: number) => `x${runCount}`;

export function WorkflowRunHistory({ items }: WorkflowRunHistoryProps) {
  return (
    <section className="workflow-panel space-y-4">
      <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.24em] text-white/55">
        <History size={14} />
        Recent Runs
      </div>

      <div className="space-y-2">
        {items.length === 0 ? (
          <div className="rounded-2xl border border-white/8 bg-white/[0.025] px-4 py-3 text-sm text-white/45">
            No runs yet
          </div>
        ) : (
          items.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-white/8 bg-white/[0.025] px-4 py-3"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="text-sm font-semibold text-white">{item.title}</div>
                <div className="text-[10px] uppercase tracking-[0.22em] text-white/35">
                  {formatRunCount(item.runCount)}
                </div>
              </div>

              <div className="mt-2 flex items-center justify-between gap-3 text-[11px] uppercase tracking-[0.18em] text-white/45">
                <span>{item.status}</span>
                <span>{item.output}</span>
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
