/* 创作者页视图:与信息流同壳(侧栏 + 内容区),内容区整页替换为创作者页。 */
import type { FeedCard } from "../../../data/model/feed.ts";
import type { OpenCardHandler } from "../../feed/components/FeedCard.tsx";
import { ChannelNav } from "../../feed/components/ChannelNav.tsx";
import type { FeedSection } from "../../feed/model/feed-sections.ts";
import { CreatorPage } from "./CreatorPage.tsx";

interface CreatorViewProps {
  sections: FeedSection[];
  feedChannel: string;
  onPickChannel: (key: string) => void;
  owner: string;
  projects: FeedCard[];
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
  feedChannel,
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
              <div className="feed-layout">
                <aside className="sidebar">
                  <ChannelNav sections={sections} activeKey={feedChannel} onPick={onPickChannel} />
                </aside>
                <div className="feed-content">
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
