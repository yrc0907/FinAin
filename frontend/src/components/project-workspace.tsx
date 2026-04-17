import type { ProjectItem } from "../types/project";
import { ProjectWorkspaceShell } from "../features/workspace/project-workspace-shell";

type ProjectWorkspaceProps = {
  project: ProjectItem | null;
  onBack: () => void;
};

export function ProjectWorkspace({ project, onBack }: ProjectWorkspaceProps) {
  return <ProjectWorkspaceShell project={project} onBack={onBack} />;
}
