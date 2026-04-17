import { Image } from "lucide-react";

import { Input } from "@/components/ui/input";
import type { ImageConfig } from "@/types/settings";

type ImgConfigSectionProps = {
  config: ImageConfig;
  onChange: (patch: Partial<ImageConfig>) => void;
};

export function ImgConfigSection({ config, onChange }: ImgConfigSectionProps) {
  return (
    <section className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Image size={16} className="text-white/40" />
          <h3 className="text-[10px] font-black uppercase tracking-[0.3em] text-white/40">IMG</h3>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2 text-[9px] font-bold uppercase tracking-widest text-white/45">
          {config.status.toUpperCase()}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 rounded-[20px] border border-white/5 bg-white/[0.02] p-5 transition-colors hover:border-white/10 md:grid-cols-3">
        <label className="space-y-2">
          <span className="px-1 text-[9px] font-mono uppercase tracking-widest text-white/20">
            Endpoint
          </span>
          <Input
            aria-label="IMG Endpoint"
            value={config.endpoint}
            onChange={(event) => onChange({ endpoint: event.target.value, status: "idle" })}
          />
        </label>

        <label className="space-y-2">
          <span className="px-1 text-[9px] font-mono uppercase tracking-widest text-white/20">
            Model
          </span>
          <Input
            aria-label="IMG Model"
            value={config.model}
            onChange={(event) => onChange({ model: event.target.value, status: "idle" })}
          />
        </label>

        <label className="space-y-2">
          <span className="px-1 text-[9px] font-mono uppercase tracking-widest text-white/20">
            API Key
          </span>
          <Input
            aria-label="IMG API Key"
            type="password"
            value={config.key}
            onChange={(event) => onChange({ key: event.target.value, status: "idle" })}
          />
        </label>
      </div>
    </section>
  );
}
