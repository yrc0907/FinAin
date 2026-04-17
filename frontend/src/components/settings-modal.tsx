import { motion } from "framer-motion";
import { Settings, X } from "lucide-react";
import { type Dispatch, type SetStateAction, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import {
  createModelConfig,
  createTestPayload,
  DEFAULT_TTS_TEXT,
  extractErrorMessage,
  resolveChatCompletionsUrl,
} from "@/lib/settings";
import {
  fetchTtsVoices,
  synthesizeTtsAudio,
  testTtsBackendConnection,
  type EdgeTtsVoice,
} from "@/lib/tts";
import type {
  ConnectionStatus,
  ImageConfig,
  ModelConfig,
  SystemConfig,
  TtsConfig,
} from "@/types/settings";

import { ImgConfigSection } from "./settings-modal/img-config-section";
import { ModelConfigSection } from "./settings-modal/model-config-section";
import { TtsConfigSection } from "./settings-modal/tts-config-section";

type SettingsModalProps = {
  open: boolean;
  settings: SystemConfig;
  setSettings: Dispatch<SetStateAction<SystemConfig>>;
  onApply: () => void | Promise<void>;
  onClose: () => void;
  onDiscard: () => void;
};

export function SettingsModal({
  open,
  settings,
  setSettings,
  onApply,
  onClose,
  onDiscard,
}: SettingsModalProps) {
  const [ttsVoices, setTtsVoices] = useState<EdgeTtsVoice[]>([]);
  const [isLoadingVoices, setIsLoadingVoices] = useState(false);
  const [ttsVoiceError, setTtsVoiceError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    let active = true;

    const loadVoices = async () => {
      try {
        setIsLoadingVoices(true);
        setTtsVoiceError(null);
        const voices = await fetchTtsVoices();

        if (!active) {
          return;
        }

        setTtsVoices(voices);

        if (!settings.ttsConfig.voice && voices.length > 0) {
          setSettings((prev) => ({
            ...prev,
            ttsConfig: {
              ...prev.ttsConfig,
              voice: voices[0].ShortName,
            },
          }));
        }
      } catch (error) {
        if (!active) {
          return;
        }

        setTtsVoices([]);
        const message = error instanceof Error ? error.message : "Unable to load voices.";
        setTtsVoiceError(message);
        updateTtsConfig({ status: "error" });
        toast.error(`TTS voice list failed: ${message}`);
      } finally {
        if (active) {
          setIsLoadingVoices(false);
        }
      }
    };

    void loadVoices();

    return () => {
      active = false;
    };
  }, [open, setSettings]);

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
      }
    };
  }, []);

  const updateConfigs = (
    type: "vlmConfigs" | "llmConfigs",
    id: number,
    updater: (config: ModelConfig) => ModelConfig,
  ) => {
    setSettings((prev) => ({
      ...prev,
      [type]: prev[type].map((config) => (config.id === id ? updater(config) : config)),
    }));
  };

  const setConfigField = (
    type: "vlmConfigs" | "llmConfigs",
    id: number,
    field: keyof Omit<ModelConfig, "id">,
    value: string | ConnectionStatus,
  ) => {
    updateConfigs(type, id, (config) => ({
      ...config,
      [field]: value,
    }));
  };

  const addModelConfig = (type: "vlmConfigs" | "llmConfigs") => {
    setSettings((prev) => ({
      ...prev,
      [type]: [...prev[type], createModelConfig()],
    }));
  };

  const removeModelConfig = (type: "vlmConfigs" | "llmConfigs", id: number) => {
    setSettings((prev) => ({
      ...prev,
      [type]: prev[type].length > 1 ? prev[type].filter((config) => config.id !== id) : prev[type],
    }));
  };

  const updateImgConfig = (patch: Partial<ImageConfig>) => {
    setSettings((prev) => ({
      ...prev,
      imgConfig: {
        ...prev.imgConfig,
        ...patch,
      },
    }));
  };

  const updateTtsConfig = (patch: Partial<TtsConfig>) => {
    setSettings((prev) => ({
      ...prev,
      ttsConfig: {
        ...prev.ttsConfig,
        ...patch,
      },
    }));
  };

  const stopCurrentAudio = () => {
    audioRef.current?.pause();
    audioRef.current?.removeAttribute("src");
    audioRef.current = null;

    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
  };

  const testModelConnection = async (type: "vlm" | "llm", id: number) => {
    const key = type === "vlm" ? "vlmConfigs" : "llmConfigs";
    const label = type.toUpperCase();
    const target = settings[key].find((config) => config.id === id);

    if (!target) {
      toast.error(`${label} node not found.`);
      return;
    }

    if (!target.endpoint.trim() || !target.key.trim() || !target.model.trim()) {
      setConfigField(key, target.id, "status", "error");
      toast.error(`${label} endpoint, model, and API key are required.`);
      return;
    }

    setConfigField(key, target.id, "status", "testing");

    try {
      const response = await fetch(resolveChatCompletionsUrl(target.endpoint), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${target.key.trim()}`,
        },
        body: JSON.stringify(createTestPayload(type, target.model.trim())),
      });

      if (!response.ok) {
        throw new Error(await extractErrorMessage(response));
      }

      setConfigField(key, target.id, "status", "success");
      toast.success(`${label} connection succeeded.`);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Request failed. Check the endpoint, model, API key, or network access.";

      setConfigField(key, target.id, "status", "error");
      toast.error(`${label} connection failed: ${message}`);
    }
  };

  const testTtsConnection = async () => {
    const selectedVoice = settings.ttsConfig.voice.trim();

    if (!selectedVoice) {
      updateTtsConfig({ status: "error" });
      toast.error("TTS voice is required.");
      return;
    }

    updateTtsConfig({ status: "testing" });

    try {
      await testTtsBackendConnection(selectedVoice, "Edge TTS connection test.");
      updateTtsConfig({ status: "success" });
      toast.success("TTS connection succeeded.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error.";
      updateTtsConfig({ status: "error" });
      toast.error(`TTS connection failed: ${message}`);
    }
  };

  const previewTtsVoice = async () => {
    const selectedVoice = settings.ttsConfig.voice.trim();
    const text = settings.ttsConfig.text.trim() || DEFAULT_TTS_TEXT;

    if (!selectedVoice) {
      updateTtsConfig({ status: "error" });
      toast.error("TTS voice is required.");
      return;
    }

    updateTtsConfig({ status: "testing" });

    try {
      stopCurrentAudio();
      const audioBlob = await synthesizeTtsAudio(selectedVoice, text);
      const audioUrl = URL.createObjectURL(audioBlob);
      const audio = new Audio(audioUrl);

      audioRef.current = audio;
      audioUrlRef.current = audioUrl;

      audio.addEventListener(
        "ended",
        () => {
          updateTtsConfig({ status: "success" });
        },
        { once: true },
      );

      await audio.play();
      updateTtsConfig({ status: "success" });
      toast.success("Preview started.");
    } catch (error) {
      stopCurrentAudio();
      const message = error instanceof Error ? error.message : "Unknown error.";
      updateTtsConfig({ status: "error" });
      toast.error(`Preview failed: ${message}`);
    }
  };

  const renderStatusButtonClass = (status: ConnectionStatus) => {
    if (status === "success") {
      return "bg-emerald-500/10 border-emerald-500/50 text-emerald-500";
    }

    if (status === "error") {
      return "bg-red-500/10 border-red-500/50 text-red-400";
    }

    if (status === "testing") {
      return "bg-white/5 border-white/20 text-white animate-pulse";
    }

    return "bg-white/5 border-white/10 text-white/20 hover:text-white hover:border-white/30";
  };

  if (!open) {
    return null;
  }

  return (
    <motion.div
      initial={{ opacity: 0, backdropFilter: "blur(0px)" }}
      animate={{ opacity: 1, backdropFilter: "blur(20px)" }}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 md:p-10"
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-[32px] border border-white/10 bg-[#0a0a0a] shadow-[0_0_100px_rgba(0,0,0,1)] md:rounded-[48px]"
      >
        <div className="flex items-center justify-between border-b border-white/5 p-8 md:p-12">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/5">
              <Settings size={24} className="text-white/40" />
            </div>
            <h2 className="text-2xl font-black uppercase tracking-tight">Settings</h2>
          </div>
          <button
            onClick={onClose}
            className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/5 transition-all hover:bg-white/10"
          >
            <X size={24} className="text-white/20 transition-colors hover:text-white" />
          </button>
        </div>

        <div className="scrollbar-none flex-1 space-y-12 overflow-y-auto p-8 md:p-12">
          <ModelConfigSection
            title="VLM"
            variant="vlm"
            configs={settings.vlmConfigs}
            onAdd={() => addModelConfig("vlmConfigs")}
            onRemove={(id) => removeModelConfig("vlmConfigs", id)}
            onChange={(id, field, value) => setConfigField("vlmConfigs", id, field, value)}
            onTest={(id) => void testModelConnection("vlm", id)}
            statusClassName={renderStatusButtonClass}
          />

          <ModelConfigSection
            title="LLM"
            variant="llm"
            configs={settings.llmConfigs}
            onAdd={() => addModelConfig("llmConfigs")}
            onRemove={(id) => removeModelConfig("llmConfigs", id)}
            onChange={(id, field, value) => setConfigField("llmConfigs", id, field, value)}
            onTest={(id) => void testModelConnection("llm", id)}
            statusClassName={renderStatusButtonClass}
          />

          <ImgConfigSection config={settings.imgConfig} onChange={updateImgConfig} />

          <TtsConfigSection
            config={settings.ttsConfig}
            voices={ttsVoices}
            isLoadingVoices={isLoadingVoices}
            hasVoiceError={Boolean(ttsVoiceError)}
            onChange={updateTtsConfig}
            onPreview={() => void previewTtsVoice()}
            onTest={() => void testTtsConnection()}
            statusClassName={renderStatusButtonClass}
          />
        </div>

        <div className="flex justify-end gap-4 border-t border-white/5 bg-white/[0.01] p-8">
          <button
            onClick={onDiscard}
            className="px-8 py-4 text-[10px] font-black uppercase tracking-widest text-white/40 transition-colors hover:text-white"
          >
            Cancel
          </button>
          <button
            onClick={() => void onApply()}
            className="rounded-2xl bg-white px-8 py-4 text-[10px] font-black uppercase tracking-widest text-black transition-all hover:scale-105 active:scale-95"
          >
            Save
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
