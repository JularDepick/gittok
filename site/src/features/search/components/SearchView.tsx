/* 搜索视图:搜索框、推荐词、分类直达、热门预览、创作者与项目结果。 */
import type { ProjectCard } from "../../../data/model/project.ts";
import { Search, X } from "../../../shared/ui/icons.tsx";
import { GithubAvatar } from "../../../shared/ui/GithubAvatar.tsx";
import type { OpenCardHandler } from "../../projects/components/ProjectCard.tsx";
import { ProjectCardMemo } from "../../projects/components/ProjectCard.tsx";
import { VirtualProjectList } from "../../projects/components/VirtualProjectList.tsx";
import { ChannelNav } from "../../projects/components/ChannelNav.tsx";
import { SectionIcon } from "../../projects/components/SectionIcon.tsx";
import { CATEGORY_SECTIONS } from "../../projects/model/channel-axes.ts";
import { buildColumnIndex, type CardShape } from "../../projects/model/card-layout.ts";
import type { ChannelSection } from "../../projects/model/channel-sections.ts";
import type { SearchCreator } from "../model/search.ts";

interface SearchViewProps {
  sections: ChannelSection[];
  activeChannel: string;
  onPickChannel: (key: string) => void;
  query: string;
  onQueryChange: (value: string) => void;
  featuredOnly: boolean;
  topicChips: string[];
  hotPreview: ProjectCard[];
  hotCols: number;
  hotShape: CardShape;
  hotColsRef: (el: HTMLElement | null) => void;
  searchResults: ProjectCard[];
  searchCreators: SearchCreator[];
  showAllCreators: boolean;
  onToggleCreators: () => void;
  likedSet: ReadonlySet<string>;
  dislikedSet: ReadonlySet<string>;
  onOpenDetail: OpenCardHandler;
  onOpenCreator: (owner: string) => void;
}

export function SearchView({
  sections,
  activeChannel,
  onPickChannel,
  query,
  onQueryChange,
  featuredOnly,
  topicChips,
  hotPreview,
  hotCols,
  hotShape,
  hotColsRef,
  searchResults,
  searchCreators,
  showAllCreators,
  onToggleCreators,
  likedSet,
  dislikedSet,
  onOpenDetail,
  onOpenCreator,
}: SearchViewProps) {
  return (
                  <div className="project-layout">
                    <aside className="sidebar">
                      <ChannelNav sections={sections} activeKey={activeChannel} onPick={onPickChannel} />
                    </aside>
                    <div className="project-content">
                      <div className="search-bar">
                        <input
                          type="text"
                          className="search-input"
                          placeholder="搜项目名、描述、标签…"
                          value={query}
                          onChange={(e) => onQueryChange(e.target.value)}
                          autoFocus
                        />
                        {/* 二轮 G6：搜索空态的热门预览套进与主信息流**同一个内容容器**
                        （.project-content 同宽）——同视口下预览与主信息流的列数/卡宽从机制上一致，
                        而不是「同一规则、不同容器宽」的貌合神离（预览容器没有侧栏，1600 档会多出一列）。 */}
                        {query && (
                          <button className="search-clear" onClick={() => onQueryChange("")}>
                            <X size={16} />
                          </button>
                        )}
                      </div>

                      {featuredOnly ? (
                        /* 冻结式头片冷窗：搜索吃全量数据——到货前保持加载态，不渲染残缺序 */
                        <div className="status">
                          <div className="spinner" />
                          <p>正在加载好项目…</p>
                        </div>
                      ) : (
                        <>
                          {/* 空状态：推荐搜索词 + 分类直达 + 热门项目预览（G6：与主信息流同一内容容器与内距口径） */}
                          {!query && (
                            <div className="search-empty search-empty-unified">
                              <div className="search-chips">
                                <div className="search-empty-title">试试搜索</div>
                                <div className="chip-row">
                                  {topicChips.map((t) => (
                                    <button key={t} className="search-chip" onClick={() => onQueryChange(t)}>
                                      {t}
                                    </button>
                                  ))}
                                </div>
                              </div>

                              <div className="search-cats">
                                <div className="search-empty-title">分类直达</div>
                                <div className="cat-row">
                                  {CATEGORY_SECTIONS.map((s) => (
                                    <button
                                      key={s.key}
                                      className="search-cat"
                                      onClick={() => onPickChannel(s.key)}
                                    >
                                      <span className="cat-icon">
                                        <SectionIcon icon={s.icon} size={18} />
                                      </span>
                                      <span className="cat-text">{s.title}</span>
                                    </button>
                                  ))}
                                </div>
                              </div>

                              <div className="search-hot">
                                <div className="search-empty-title">热门项目</div>
                                <div
                                  className="project-list"
                                  ref={hotColsRef}
                                  data-cols={hotCols}
                                  style={{ "--project-cols": hotCols } as React.CSSProperties}
                                >
                                  {/* 十二轮：列式容器——i%K 轮转入列（与主信息流同构） */}
                                  {buildColumnIndex(hotPreview.length, hotCols).map((idxs, c) => (
                                    <div className="project-col" key={c}>
                                      {idxs.map((i) => {
                                        const card = hotPreview[i];
                                        return (
                                          <ProjectCardMemo
                                            key={card.repo}
                                            card={card}
                                            liked={likedSet.has(card.repo)}
                                            ignored={dislikedSet.has(card.repo)}
                                            onOpen={onOpenDetail}
                                            onOpenCreator={onOpenCreator}
                                            tagSlots={hotShape.tagSlots}
                                          />
                                        );
                                      })}
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </div>
                          )}

                          {/* 创作者分组（结果顶部；默认只展开前 4 位防霸屏，点卡片打开创作者页） */}
                          {query && searchCreators.length > 0 && (
                            <div className="search-creators">
                              <div className="search-group-title">创作者</div>
                              <div className="creator-list">
                                {(showAllCreators ? searchCreators : searchCreators.slice(0, 4)).map(
                                  ({ owner, count }) => (
                                    <div
                                      key={owner}
                                      className="creator-item"
                                      title={`查看 ${owner} 的创作者页`}
                                      onClick={() => onOpenCreator(owner)}
                                    >
                                      <GithubAvatar owner={owner} size={56} className="creator-item-avatar" />
                                      <span className="creator-item-name">{owner}</span>
                                      <span className="creator-item-count">{count} 个项目</span>
                                    </div>
                                  ),
                                )}
                              </div>
                              {searchCreators.length > 4 && (
                                <button
                                  className="creator-toggle"
                                  onClick={onToggleCreators}
                                >
                                  {showAllCreators
                                    ? "收起创作者"
                                    : `展开其余 ${searchCreators.length - 4} 位创作者`}
                                </button>
                              )}
                            </div>
                          )}

                          {/* 项目分组 */}
                          {query && searchResults.length > 0 && (
                            <>
                              <div className="search-group-title">项目</div>
                              <VirtualProjectList
                                cards={searchResults}
                                likedSet={likedSet}
                                dislikedSet={dislikedSet}
                                onOpen={onOpenDetail}
                                onOpenCreator={onOpenCreator}
                              />
                            </>
                          )}

                          {query && searchResults.length === 0 && searchCreators.length === 0 && (
                            <div className="status">
                              <p>
                                <Search size={16} className="icon" />
                                没搜到，换个关键词试试？
                              </p>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </div>
  );
}
