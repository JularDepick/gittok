/* 创作者页视图:与信息流同壳(侧栏 + 内容区),内容区整页替换为创作者页。 */
import type { ProjectCard } from "../../../data/model/project.ts";
import type { OpenCardHandler } from "../../projects/components/ProjectCard.tsx";
import { ChannelNav } from "../../projects/components/ChannelNav.tsx";
import type { ChannelSection } from "../../projects/model/channel-sections.ts";
import { CreatorPage } from "./CreatorPage.tsx";

interface CreatorViewProps {
  sections: ChannelSection[];
  activeChannel: string;
  onPickChannel: (key: string) => void;
  owner: string;
  projects: ProjectCard[];
  likedSet: ReadonlySet<string>;
  dislikedSet: ReadonlySet<string>;
  isFollowing: boolean;
  onToggleFollow: (owner: string) => void;
  onOpenDetail: OpenCardHandler;
  onOpenCreator: (owner: string) => void;
  onBack: () => void;
}

export function CreatorView({
  sections,
  activeChannel,
  onPickChannel,
  owner,
  projects,
  likedSet,
  dislikedSet,
  isFollowing,
  onToggleFollow,
  onOpenDetail,
  onOpenCreator,
  onBack,
}: CreatorViewProps) {
  return (
              <div className="project-layout">
                <aside className="sidebar">
                  <ChannelNav sections={sections} activeKey={activeChannel} onPick={onPickChannel} />
                </aside>
                <div className="project-content">
                  <CreatorPage
                    owner={owner}
                    projects={projects}
                    likedSet={likedSet}
                    dislikedSet={dislikedSet}
                    isFollowing={isFollowing}
                    onToggleFollow={onToggleFollow}
                    onOpen={onOpenDetail}
                    onOpenCreator={onOpenCreator}
                    onBack={onBack}
                  />
                </div>
              </div>
  );
}
