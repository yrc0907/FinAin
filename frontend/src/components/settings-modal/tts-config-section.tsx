import { Mic, Play, Wifi } from "lucide-react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import type { ConnectionStatus, TtsConfig } from "@/types/settings";
import type { EdgeTtsVoice } from "@/lib/tts";

type TtsConfigSectionProps = {
  config: TtsConfig;
  voices: EdgeTtsVoice[];
  isLoadingVoices: boolean;
  hasVoiceError: boolean;
  onChange: (patch: Partial<TtsConfig>) => void;
  onPreview: () => void;
  onTest: () => void;
  statusClassName: (status: ConnectionStatus) => string;
};

export function TtsConfigSection({
  config,
  voices,
  isLoadingVoices,
  hasVoiceError,
  onChange,
  onPreview,
  onTest,
  statusClassName,
}: TtsConfigSectionProps) {
  return (
    <section className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Mic size={16} className="text-white/40" />
          <h3 className="text-[10px] font-black uppercase tracking-[0.3em] text-white/40">
            Edge TTS
          </h3>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onPreview}
            className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-white/70 transition-all hover:border-white/30 hover:text-white"
          >
            <Play size={14} />
            <span className="text-[9px] font-bold uppercase tracking-widest">Preview</span>
          </button>
          <button
            onClick={onTest}
            className={`flex items-center gap-2 rounded-xl border px-4 py-2 transition-all ${statusClassName(config.status)}`}
          >
            <Wifi size={14} />
            <span className="text-[9px] font-bold uppercase tracking-widest">Test Link</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 rounded-[20px] border border-white/5 bg-white/[0.02] p-5 transition-colors hover:border-white/10 md:grid-cols-2">
        <label className="space-y-2">
          <span className="px-1 text-[9px] font-mono uppercase tracking-widest text-white/20">
            Voice
          </span>
          <Select value={config.voice} onValueChange={(value) => onChange({ voice: value, status: "idle" })}>
            <SelectTrigger>
              <SelectValue placeholder="Select voice" />
            </SelectTrigger>
            <SelectContent>
              {isLoadingVoices ? (
                <SelectItem value="loading-voices" disabled>
                  Loading voices...
                </SelectItem>
              ) : hasVoiceError ? (
                <SelectItem value="backend-offline" disabled>
                  TTS backend offline
                </SelectItem>
              ) : voices.length === 0 ? (
                <SelectItem value="no-voices" disabled>
                  No voices available
                </SelectItem>
              ) : (
                voices.map((voice) => (
                  <SelectItem key={voice.ShortName} value={voice.ShortName}>
                    {(voice.DisplayName || voice.LocalName || voice.ShortName)} ({voice.Locale})
                  </SelectItem>
                ))
              )}
            </SelectContent>
          </Select>
        </label>

        <label className="space-y-2">
          <span className="px-1 text-[9px] font-mono uppercase tracking-widest text-white/20">
            Status
          </span>
          <div className="rounded-xl border border-white/10 bg-white/[0.03] px-5 py-3 text-xs font-mono text-white/60">
            {config.status.toUpperCase()}
          </div>
        </label>

        <label className="space-y-2 md:col-span-2">
          <span className="px-1 text-[9px] font-mono uppercase tracking-widest text-white/20">
            Text
          </span>
          <Input
            value={config.text}
            onChange={(event) => onChange({ text: event.target.value, status: "idle" })}
          />
        </label>
      </div>
    </section>
  );
}
