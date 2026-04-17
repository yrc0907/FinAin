import { AnimatePresence, motion } from "framer-motion";
import { Database, Plus, Trash2, Type, Wifi } from "lucide-react";

import { Input } from "@/components/ui/input";
import {
  DEFAULT_MODEL,
  OPENAI_COMPATIBLE_PLACEHOLDER,
} from "@/lib/settings";
import type { ConnectionStatus, ModelConfig } from "@/types/settings";

type ModelConfigSectionProps = {
  title: string;
  variant: "vlm" | "llm";
  configs: ModelConfig[];
  onAdd: () => void;
  onRemove: (id: number) => void;
  onChange: (
    id: number,
    field: keyof Omit<ModelConfig, "id">,
    value: string | ConnectionStatus,
  ) => void;
  onTest: (id: number) => void;
  statusClassName: (status: ConnectionStatus) => string;
};

export function ModelConfigSection({
  title,
  variant,
  configs,
  onAdd,
  onRemove,
  onChange,
  onTest,
  statusClassName,
}: ModelConfigSectionProps) {
  const Icon = variant === "vlm" ? Database : Type;

  return (
    <section className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Icon size={16} className="text-white/40" />
          <h3 className="text-[10px] font-black uppercase tracking-[0.3em] text-white/40">{title}</h3>
        </div>
        <button
          onClick={onAdd}
          className="group flex items-center gap-2 rounded-xl bg-white/5 px-4 py-2 transition-all hover:bg-white/10"
        >
          <Plus size={14} className="text-white/40 group-hover:text-white" />
          <span className="text-[9px] font-bold uppercase tracking-widest text-white/40 group-hover:text-white">
            Add
          </span>
        </button>
      </div>

      <div className="scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent max-h-[420px] space-y-4 overflow-y-auto pr-2">
        <AnimatePresence initial={false}>
          {configs.map((config) => (
            <motion.div
              key={config.id}
              initial={{ opacity: 0, height: 0, marginBottom: 0 }}
              animate={{ opacity: 1, height: "auto", marginBottom: 16 }}
              exit={{ opacity: 0, height: 0, marginBottom: 0 }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className="overflow-hidden"
            >
              <div className="grid grid-cols-1 items-end gap-4 rounded-[20px] border border-white/5 bg-white/[0.02] p-5 transition-colors hover:border-white/10 md:grid-cols-[1.3fr_1fr_1fr_auto]">
                <label className="space-y-2">
                  <span className="px-1 text-[9px] font-mono uppercase tracking-widest text-white/20">
                    Endpoint
                  </span>
                  <Input
                    value={config.endpoint}
                    placeholder={OPENAI_COMPATIBLE_PLACEHOLDER}
                    onChange={(event) => onChange(config.id, "endpoint", event.target.value)}
                  />
                </label>

                <label className="space-y-2">
                  <span className="px-1 text-[9px] font-mono uppercase tracking-widest text-white/20">
                    Model
                  </span>
                  <Input
                    value={config.model}
                    placeholder={DEFAULT_MODEL}
                    onChange={(event) => onChange(config.id, "model", event.target.value)}
                  />
                </label>

                <label className="space-y-2">
                  <span className="px-1 text-[9px] font-mono uppercase tracking-widest text-white/20">
                    API Key
                  </span>
                  <Input
                    type="password"
                    value={config.key}
                    placeholder="sk-..."
                    onChange={(event) => onChange(config.id, "key", event.target.value)}
                  />
                </label>

                <div className="flex gap-2">
                  <button
                    onClick={() => onTest(config.id)}
                    className={`flex h-10 w-10 items-center justify-center rounded-xl border transition-all ${statusClassName(config.status)}`}
                    title="Test Link"
                  >
                    <Wifi size={16} />
                  </button>
                  {configs.length > 1 ? (
                    <button
                      onClick={() => onRemove(config.id)}
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-red-500/10 bg-red-500/5 text-red-500/40 transition-all hover:bg-red-500/10 hover:text-red-500"
                    >
                      <Trash2 size={16} />
                    </button>
                  ) : null}
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </section>
  );
}
