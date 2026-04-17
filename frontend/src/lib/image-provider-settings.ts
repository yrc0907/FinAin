import type { ImageConfig } from "@/types/settings";

import { ensureBackendReady, resolveBackendUrl } from "./backend-runtime";

const buildApiUrl = (path: string) => `${resolveBackendUrl()}${path}`;

const extractBackendError = async (response: Response) => {
  const fallback = `HTTP ${response.status}`;
  const text = await response.text();

  if (!text) {
    return fallback;
  }

  try {
    const parsed = JSON.parse(text) as { detail?: string; message?: string };
    return parsed.detail || parsed.message || fallback;
  } catch {
    return text.length > 160 ? `${text.slice(0, 157)}...` : text;
  }
};

export const syncImageProviderSettings = async (config: ImageConfig) => {
  await ensureBackendReady();
  const response = await fetch(buildApiUrl("/api/settings/image-provider"), {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      endpoint: config.endpoint,
      model: config.model,
      key: config.key,
    }),
  });

  if (!response.ok) {
    throw new Error(await extractBackendError(response));
  }

  return (await response.json()) as {
    endpoint: string;
    model: string;
    key: string;
  };
};
