import { Layers3, Library, WandSparkles } from "lucide-react";

import { Button } from "@/components/ui/button";

import type { ActionTemplate, CharacterAssetListItem, NodeLibraryItem } from "./types";

type WorkflowSidebarProps = {
  nodeLibrary: NodeLibraryItem[];
  characters: CharacterAssetListItem[];
  actions: ActionTemplate[];
  canSaveCurrentAsset: boolean;
  onSaveCurrentAsset: () => void;
  onApplyCharacterAsset: (assetId: string) => void;
};

type SidebarSectionProps = {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
};

function SidebarSection({ title, icon, children }: SidebarSectionProps) {
  return (
    <section className="workflow-panel space-y-4">
      <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.24em] text-white/55">
        {icon}
        {title}
      </div>
      {children}
    </section>
  );
}

export function WorkflowSidebar({
  nodeLibrary,
  characters,
  actions,
  canSaveCurrentAsset,
  onSaveCurrentAsset,
  onApplyCharacterAsset,
}: WorkflowSidebarProps) {
  return (
    <aside className="flex min-h-0 flex-col gap-4 xl:col-span-3">
      <SidebarSection title="Node Library" icon={<Layers3 size={14} />}>
        <div className="space-y-2">
          {nodeLibrary.map((item) => (
            <div
              key={item.type}
              className="rounded-2xl border border-white/8 bg-white/[0.025] px-4 py-3"
            >
              <div className="text-sm font-semibold text-white">{item.title}</div>
              <div className="mt-1 text-xs text-white/45">{item.summary}</div>
            </div>
          ))}
        </div>
      </SidebarSection>

      <SidebarSection title="Character Library" icon={<Library size={14} />}>
        <div className="space-y-3">
          <Button
            variant="outline"
            className="h-10 w-full rounded-2xl border-white/10 bg-white/[0.03] px-4 text-[11px] font-black uppercase tracking-[0.2em] text-white/70 hover:border-white/30 hover:bg-white/[0.05] hover:text-white"
            disabled={!canSaveCurrentAsset}
            onClick={onSaveCurrentAsset}
          >
            Save Current
          </Button>

          {characters.length === 0 ? (
            <div className="rounded-2xl border border-white/8 bg-white/[0.025] px-4 py-3 text-sm text-white/45">
              No assets yet
            </div>
          ) : (
            characters.map((character) => (
              <div
                key={character.id}
                className="rounded-2xl border border-white/8 bg-white/[0.025] p-3"
              >
                {character.coverImageUrl ? (
                  <img
                    src={character.coverImageUrl}
                    alt={`${character.name} cover`}
                    className="aspect-[4/3] w-full rounded-xl object-cover"
                  />
                ) : null}
                <div className="mt-3 flex items-center justify-between gap-3">
                  <div className="text-sm font-semibold text-white">{character.name}</div>
                  <div className="text-[10px] uppercase tracking-[0.24em] text-white/35">
                    {character.updatedLabel}
                  </div>
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px] uppercase tracking-[0.18em] text-white/45">
                  <span>{character.templateType.replace("_", " ")}</span>
                  <span>{character.status.replace(/_/g, " ")}</span>
                </div>
                <Button
                  variant="outline"
                  className="mt-3 h-9 w-full rounded-xl border-white/10 bg-white/[0.03] text-[11px] font-black uppercase tracking-[0.18em] text-white/70 hover:border-white/30 hover:bg-white/[0.05] hover:text-white"
                  onClick={() => onApplyCharacterAsset(character.id)}
                >
                  {`Reuse ${character.name}`}
                </Button>
              </div>
            ))
          )}
        </div>
      </SidebarSection>

      <SidebarSection title="Action Library" icon={<WandSparkles size={14} />}>
        <div className="space-y-2">
          {actions.map((action) => (
            <div
              key={action.id}
              className="rounded-2xl border border-white/8 bg-white/[0.025] px-4 py-3"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="text-sm font-semibold text-white">{action.name}</div>
                <div className="text-[10px] uppercase tracking-[0.24em] text-white/35">
                  {action.durationLabel}
                </div>
              </div>
              <div className="mt-1 text-xs text-white/45">{action.summary}</div>
            </div>
          ))}
        </div>
      </SidebarSection>
    </aside>
  );
}
