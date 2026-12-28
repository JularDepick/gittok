/* 首页信息流视图:发现/分类侧栏、频道头、偏好引导与虚拟列表。 */
import {
  AlertTriangle,
  BookOpen,
  Bot,
  Gamepad2,
  Heart,
  Inbox,
  Wrench,
} from "../../../shared/ui/icons.tsx";
import { zoneForCategory } from "../model/channel-axes.ts";
import type { FeedSection } from "../model/feed-sections.ts";
import type { OpenCardHandler } from "./FeedCard.tsx";
import { ChannelNav } from "./ChannelNav.tsx";
import { FeedVirtualList } from "./FeedVirtualList.tsx";
import { SectionIcon } from "./SectionIcon.tsx";

interface FeedViewProps {
  sections: FeedSection[];
  activeSection: FeedSection | null;
  feedChannel: string;
  loading: boolean;
  error: string | null;
  coldHeadOnly: boolean;
  showPrefPrompt: boolean;
  channelEnter: boolean;
  likedSet: ReadonlySet<string>;
  dislikedSet: ReadonlySet<string>;
  onPickChannel: (key: string) => void;
  onPickPreferredZone: (zone: string | null) => void;
  onOpenDetail: OpenCardHandler;
  onOpenCreator: (owner: string) => void;
  onExpose: (repos: string[]) => void;
}

export function FeedView({
  sections,
  activeSection,
  feedChannel,
  loading,
  error,
  coldHeadOnly,
  showPrefPrompt,
  channelEnter,
  likedSet,
  dislikedSet,
  onPickChannel,
  onPickPreferredZone,
  onOpenDetail,
  onOpenCreator,
  onExpose,
}: FeedViewProps) {
  return (
                  <div className="feed-layout">
                    {/* 左侧边栏：目的地导航（发现组 + 分类组；移动端移入抽屉，桌面保持现状） */}
                    <aside className="sidebar">
                      <ChannelNav sections={sections} activeKey={feedChannel} onPick={onPickChannel} />
                    </aside>
                    <div className="feed-content">
                      {loading && (
                        <div className="status">
                          <div className="spinner" />
                          <p>正在加载好项目…</p>
                        </div>
                      )}
                      {error && (
                        <div className="status error">
                          <p>
                            <AlertTriangle size={16} className="icon" />
                            加载失败: {error}
                          </p>
                        </div>
                      )}
                      {!loading && !error && sections.length === 0 && (
                        <div className="status">
                          <p>
                            <Inbox size={16} className="icon" />
                            暂无内容
                          </p>
                        </div>
                      )}
                      {!loading && !error && sections.length > 0 && (
                        <>
                          {showPrefPrompt && feedChannel === "recommended" && (
                            <div className="pref-prompt">
                              <p className="pref-title">
                                想让推荐更懂你？选一个更想看的类别（随时可在设置里改）
                              </p>
                              <div className="pref-options">
                                <button onClick={() => onPickPreferredZone(zoneForCategory("ai"))}>
                                  <Bot size={16} /> AI
                                </button>
                                <button onClick={() => onPickPreferredZone(zoneForCategory("fun"))}>
                                  <Gamepad2 size={16} /> 创意
                                </button>
                                <button onClick={() => onPickPreferredZone(zoneForCategory("tool"))}>
                                  <Wrench size={16} /> 工具
                                </button>
                                <button onClick={() => onPickPreferredZone(zoneForCategory("learning"))}>
                                  <BookOpen size={16} /> 资源
                                </button>
                              </div>
                              <button className="pref-skip" onClick={() => onPickPreferredZone(null)}>
                                先随便看看
                              </button>
                            </div>
                          )}
                          {feedChannel === "following" && !activeSection && (
                            <div className="status">
                              <p>
                                <Heart size={16} className="icon" />
                                还没有关注任何人
                              </p>
                              <p className="hint">
                                去项目卡片上点创作者名即可关注；关注保存在这台浏览器，TA 的项目和 TA star
                                过的库内项目会出现在关注频道
                              </p>
                            </div>
                          )}
                          {/* 冻结式头片冷窗：切到尚无数据的频道 = 加载态（不渲染残缺序） */}
                          {coldHeadOnly && !activeSection && (
                            <div className="status">
                              <div className="spinner" />
                              <p>正在加载好项目…</p>
                            </div>
                          )}
                          {activeSection && (
                            <>
                              {/* 频道头：**每个频道都显示**（含推荐）。张数 = 这个频道里真实可看的张数
                            （池子长度），不是本批渲染数——栗子 2026-09-14：「现在都写 60 张会让
                            用户觉得这个频道只有六十张，这是欺骗」。无限滚动 + 真实张数缺一不可。 */}
                              <div className="channel-head">
                                <span className="ch-icon">
                                  <SectionIcon icon={activeSection.icon} size={18} />
                                </span>
                                <span className="ch-title">{activeSection.title}</span>
                                <span className="ch-count">
                                  共 {activeSection.cards.length} 张 · {activeSection.desc}
                                </span>
                              </div>
                              <FeedVirtualList
                                cards={activeSection.cards}
                                likedSet={likedSet}
                                dislikedSet={dislikedSet}
                                onOpen={onOpenDetail}
                                channel={feedChannel}
                                onOpenCreator={onOpenCreator}
                                entering={channelEnter}
                                onExpose={onExpose}
                                onEndHint={`已加载全部 ${activeSection.cards.length} 个项目`}
                              />
                            </>
                          )}
                        </>
                      )}
                    </div>
                  </div>
  );
}
