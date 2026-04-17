import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import App from "@/App";
import { createDefaultSettings } from "@/lib/settings";
import { SettingsModal } from "./settings-modal";

const fetchProjects = vi.fn();
const syncImageProviderSettings = vi.fn();
const fetchTtsVoices = vi.fn();
const testTtsBackendConnection = vi.fn();
const synthesizeTtsAudio = vi.fn();

vi.mock("@/components/dashboard-shell", () => ({
  DashboardShell: ({ onOpenSettings }: { onOpenSettings: () => void }) => (
    <button onClick={onOpenSettings}>Open Settings</button>
  ),
}));

vi.mock("@/components/project-workspace", () => ({
  ProjectWorkspace: () => <div>Workspace</div>,
}));

vi.mock("@/lib/projects", () => ({
  fetchProjects: () => fetchProjects(),
  uploadProjectVideo: vi.fn(),
  renameProjectRequest: vi.fn(),
  moveProjectToTrashRequest: vi.fn(),
  restoreProjectRequest: vi.fn(),
  deleteProjectForeverRequest: vi.fn(),
}));

vi.mock("@/lib/image-provider-settings", () => ({
  syncImageProviderSettings: (config: unknown) => syncImageProviderSettings(config),
}));

vi.mock("@/lib/tts", () => ({
  fetchTtsVoices: () => fetchTtsVoices(),
  testTtsBackendConnection: (...args: unknown[]) => testTtsBackendConnection(...args),
  synthesizeTtsAudio: (...args: unknown[]) => synthesizeTtsAudio(...args),
}));

describe("SettingsModal", () => {
  beforeEach(() => {
    fetchProjects.mockReset();
    syncImageProviderSettings.mockReset();
    fetchTtsVoices.mockReset();
    testTtsBackendConnection.mockReset();
    synthesizeTtsAudio.mockReset();
    fetchProjects.mockResolvedValue([]);
    fetchTtsVoices.mockResolvedValue([]);
    syncImageProviderSettings.mockResolvedValue(undefined);
    window.localStorage.clear();
  });

  it("renders an IMG section", async () => {
    const settings = {
      ...createDefaultSettings(),
      imgConfig: {
        endpoint: "https://img.example.com/v1",
        model: "gpt-image-1",
        key: "sk-img",
        status: "idle" as const,
      },
    };
    const setSettings = vi.fn();

    render(
      <SettingsModal
        open
        settings={settings}
        setSettings={setSettings}
        onApply={() => undefined}
        onClose={() => undefined}
        onDiscard={() => undefined}
      />,
    );

    await waitFor(() => expect(fetchTtsVoices).toHaveBeenCalledTimes(1));
    expect(screen.getByText("IMG")).toBeInTheDocument();
    expect(screen.getByLabelText("IMG Endpoint")).toHaveValue("https://img.example.com/v1");
    expect(screen.getByLabelText("IMG Model")).toHaveValue("gpt-image-1");
  });

  it("saves IMG config through the backend client", async () => {
    render(<App />);

    await waitFor(() => expect(syncImageProviderSettings).toHaveBeenCalledTimes(1));
    syncImageProviderSettings.mockClear();

    fireEvent.click(screen.getByRole("button", { name: "Open Settings" }));
    fireEvent.change(screen.getByLabelText("IMG Endpoint"), {
      target: { value: "https://img.example.com/v1" },
    });
    fireEvent.change(screen.getByLabelText("IMG Model"), {
      target: { value: "gpt-image-1" },
    });
    fireEvent.change(screen.getByLabelText("IMG API Key"), {
      target: { value: "sk-img" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(syncImageProviderSettings).toHaveBeenCalledWith({
        endpoint: "https://img.example.com/v1",
        model: "gpt-image-1",
        key: "sk-img",
        status: "idle",
      }),
    );
  });
});
