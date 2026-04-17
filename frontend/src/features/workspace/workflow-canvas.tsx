import { motion } from "framer-motion";

import type { WorkflowNode } from "./types";
import { WorkflowNodeCard } from "./workflow-node-card";

type WorkflowCanvasProps = {
  nodes: WorkflowNode[];
  selectedNodeId: string;
  onSelectNode: (nodeId: string) => void;
};

export function WorkflowCanvas({ nodes, selectedNodeId, onSelectNode }: WorkflowCanvasProps) {
  return (
    <section className="workflow-panel workflow-grid flex min-h-[520px] flex-col xl:col-span-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <div className="text-[11px] font-black uppercase tracking-[0.24em] text-white/50">Workflow</div>
          <h2 className="mt-2 text-2xl font-black tracking-[-0.04em] text-white">Character Asset Pipeline</h2>
        </div>
        <div className="rounded-full border border-white/10 bg-white/[0.03] px-4 py-2 text-[11px] uppercase tracking-[0.22em] text-white/45">
          6 Nodes
        </div>
      </div>

      <div className="mt-6 flex-1 space-y-3 overflow-auto pr-1">
        {nodes.map((node, index) => (
          <motion.div
            key={node.id}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: index * 0.05 }}
          >
            <WorkflowNodeCard
              node={node}
              selected={node.id === selectedNodeId}
              onSelect={onSelectNode}
            />
          </motion.div>
        ))}
      </div>
    </section>
  );
}
