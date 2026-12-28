/* 我的视图:喜欢/收藏/关注子视图与数据备份工具区。 */
import type { FeedCard } from "../../../data/model/feed.ts";
import type { Collection } from "../../../data/model/user.ts";
import {
  ChevronRight,
  ExternalLink,
  Folder,
  Heart,
  Inbox,
  Settings,
  Star,
  ThumbsUp,
  Trash2,
  UserMinus,
  X,
} from "../../../shared/ui/icons.tsx";
import { GithubAvatar } from "../../../shared/ui/GithubAvatar.tsx";
import { FeedCardMemo, type OpenCardHandler } from "../../feed/components/FeedCard.tsx";
import { FeedVirtualList } from "../../feed/components/FeedVirtualList.tsx";
import { buildColumnIndex, type FeedCardShape } from "../../feed/model/feed-layout.ts";
import type { UserBackup } from "../hooks/use-user-backup.ts";
import type { ResolvedTheme, ThemePreference } from "../../../shared/theme/theme.ts";

export type MeViewKey = "liked" | "collections" | "following" | "settings";

const THEME_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: "system", label: "跟随系统" },
  { value: "light", label: "亮色" },
  { value: "dark", label: "暗色" },
];

interface MeViewProps {
  meView: MeViewKey;
  onSelectView: (view: MeViewKey) => void;
  likedCount: number;
  likedCards: FeedCard[];
  likedSet: ReadonlySet<string>;
  dislikedSet: ReadonlySet<string>;
  collections: Collection[];
  expandedCols: Record<string, boolean>;
  onToggleFolder: (colId: string) => void;
  folderCols: number;
  folderShape: FeedCardShape;
  folderColsRef: (el: HTMLElement | null) => void;
  cardByRepo: Map<string, FeedCard>;
  following: string[];
  followedCreators: { owner: string; count: number }[];
  onOpenDetail: OpenCardHandler;
  onOpenCreator: (owner: string) => void;
  onToggleFollow: (owner: string) => void;
  onDeleteCollection: (colId: string) => void;
  onCreateCollection: () => void;
  onRemoveFromCollection: (colId: string, repo: string) => void;
  backup: UserBackup;
  themePreference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  onThemeChange: (preference: ThemePreference) => void;
}

export function MeView({
  meView,
  onSelectView,
  likedCount,
  likedCards,
  likedSet,
  dislikedSet,
  collections,
  expandedCols,
  onToggleFolder,
  folderCols,
  folderShape,
  folderColsRef,
  cardByRepo,
  following,
  followedCreators,
  onOpenDetail,
  onOpenCreator,
  onToggleFollow,
  onDeleteCollection,
  onCreateCollection,
  onRemoveFromCollection,
  backup,
  themePreference,
  resolvedTheme,
  onThemeChange,
}: MeViewProps) {
  return (
                  <div className="me-layout">
                    <aside className="sidebar me-sidebar">
                      <div className="side-group-box">
                        <button
                          className={`side-item${meView === "liked" ? " active" : ""}`}
                          onClick={() => onSelectView("liked")}
                          aria-label="喜欢"
                          title="喜欢"
                        >
                          <span className="side-icon">
                            <ThumbsUp size={18} />
                          </span>
                          <span className="side-text">喜欢</span>
                        </button>
                        <button
                          className={`side-item${meView === "collections" ? " active" : ""}`}
                          onClick={() => onSelectView("collections")}
                          aria-label="收藏"
                          title="收藏"
                        >
                          <span className="side-icon">
                            <Star size={18} />
                          </span>
                          <span className="side-text">收藏</span>
                        </button>
                        <button
                          className={`side-item${meView === "following" ? " active" : ""}`}
                          onClick={() => onSelectView("following")}
                          aria-label="关注"
                          title="关注"
                        >
                          <span className="side-icon">
                            <Heart size={18} />
                          </span>
                          <span className="side-text">关注</span>
                        </button>
                        <button
                          className={`side-item${meView === "settings" ? " active" : ""}`}
                          onClick={() => onSelectView("settings")}
                          aria-label="设置"
                          title="设置"
                        >
                          <span className="side-icon">
                            <Settings size={18} />
                          </span>
                          <span className="side-text">设置</span>
                        </button>
                      </div>
                    </aside>
                    <div className="me-content feed-content">
                      {/* 移动端我的页子视图标签（桌面隐藏；替代 me-sidebar） */}
                      <div className="me-tabs">
                        <button
                          className={`me-tab${meView === "liked" ? " active" : ""}`}
                          onClick={() => onSelectView("liked")}
                        >
                          <ThumbsUp size={15} />
                          喜欢
                        </button>
                        <button
                          className={`me-tab${meView === "collections" ? " active" : ""}`}
                          onClick={() => onSelectView("collections")}
                        >
                          <Star size={15} />
                          收藏
                        </button>
                        <button
                          className={`me-tab${meView === "following" ? " active" : ""}`}
                          onClick={() => onSelectView("following")}
                        >
                          <Heart size={15} />
                          关注
                        </button>
                        <button
                          className={`me-tab${meView === "settings" ? " active" : ""}`}
                          onClick={() => onSelectView("settings")}
                        >
                          <Settings size={15} />
                          设置
                        </button>
                      </div>
                      {meView === "liked" && (
                        <>
                          <div className="collections-header">
                            <span className="collections-stats">
                              <ThumbsUp size={14} className="icon" />共 {likedCount} 个喜欢的项目
                            </span>
                          </div>
                          {likedCards.length === 0 ? (
                            <div className="status">
                              <p>
                                <Inbox size={16} className="icon" />
                                还没有喜欢的项目
                              </p>
                              <p className="hint">在项目详情中点赞即可开始喜欢</p>
                            </div>
                          ) : (
                            <FeedVirtualList
                              cards={likedCards}
                              likedSet={likedSet}
                              dislikedSet={dislikedSet}
                              onOpen={onOpenDetail}
                              onOpenCreator={onOpenCreator}
                            />
                          )}
                        </>
                      )}

                      {meView === "collections" && (
                        <>
                          <div className="collections-header">
                            <span className="collections-stats">
                              <Folder size={14} className="icon" />共 {collections.length} 个收藏夹 ·{" "}
                              {collections.reduce((sum, c) => sum + c.repos.length, 0)} 个项目
                            </span>
                          </div>

                          {collections.length === 0 && (
                            <div className="status">
                              <p>
                                <Inbox size={16} className="icon" />
                                还没有收藏夹
                              </p>
                              <p className="hint">在项目详情中点击收藏按钮即可收藏</p>
                            </div>
                          )}

                          <div ref={folderColsRef} data-cols-root="folders">
                            {collections.map((col) => {
                              const expanded = expandedCols[col.id] ?? false;
                              const colCards = expanded
                                ? col.repos
                                    .map((repo) => col.snapshots?.[repo] ?? cardByRepo.get(repo))
                                    .filter((c): c is FeedCard => !!c)
                                : [];
                              return (
                                <div key={col.id} className="collection-folder">
                                  <div
                                    className="folder-header"
                                    onClick={() =>
                                      onToggleFolder(col.id)
                                    }
                                  >
                                    <span className={`folder-chevron${expanded ? " open" : ""}`}>
                                      <ChevronRight size={14} />
                                    </span>
                                    <span className="folder-icon">
                                      <Folder size={18} />
                                    </span>
                                    <span className="folder-name">{col.name}</span>
                                    <span className="folder-count">({col.repos.length}个)</span>
                                    <button
                                      className="folder-delete"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onDeleteCollection(col.id);
                                      }}
                                      title="删除收藏夹"
                                    >
                                      <Trash2 size={16} />
                                    </button>
                                  </div>
                                  {expanded && (
                                    <div className="folder-cards">
                                      {colCards.length === 0 && (
                                        <p className="folder-empty">暂未匹配到项目卡片（数据可能已更新）</p>
                                      )}
                                      {colCards.length > 0 && (
                                        <div
                                          className="feed-list"
                                          data-cols={folderCols}
                                          style={{ "--feed-cols": folderCols } as React.CSSProperties}
                                          data-cols-root="folder"
                                        >
                                          {/* 十二轮：列式容器——i%K 轮转入列（与主信息流同构） */}
                                          {buildColumnIndex(colCards.length, folderCols).map((idxs, c) => (
                                            <div className="feed-col" key={c}>
                                              {idxs.map((i) => {
                                                const card = colCards[i];
                                                return (
                                                  <div key={card.repo} className="folder-card-wrapper">
                                                    <FeedCardMemo
                                                      card={card}
                                                      liked={likedSet.has(card.repo)}
                                                      ignored={dislikedSet.has(card.repo)}
                                                      onOpen={onOpenDetail}
                                                      onOpenCreator={onOpenCreator}
                                                      tagSlots={folderShape.tagSlots}
                                                    />
                                                    <button
                                                      className="folder-card-remove"
                                                      onClick={() =>
                                                        onRemoveFromCollection(col.id, card.repo)
                                                      }
                                                      title="移出收藏夹"
                                                    >
                                                      <X size={16} />
                                                    </button>
                                                  </div>
                                                );
                                              })}
                                            </div>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>

                          <button className="collection-create-btn" onClick={onCreateCollection}>
                            + 新建收藏夹
                          </button>
                        </>
                      )}

                      {meView === "following" && (
                        <>
                          <div className="collections-header">
                            <span className="collections-stats">
                              <Heart size={14} className="icon" />共 {following.length} 位关注的创作者
                            </span>
                          </div>
                          {following.length === 0 ? (
                            <div className="status">
                              <p>还没有关注任何人</p>
                              <p className="hint">
                                去项目卡片上点创作者名即可关注；关注保存在这台浏览器，TA
                                之后的新项目会出现在关注频道
                              </p>
                            </div>
                          ) : (
                            <div className="creator-list">
                              {followedCreators.map(({ owner, count }) => (
                                <div
                                  key={owner}
                                  className="creator-item"
                                  title={`查看 ${owner} 的创作者页`}
                                  onClick={() => onOpenCreator(owner)}
                                >
                                  <GithubAvatar owner={owner} size={56} className="creator-item-avatar" />
                                  <span className="creator-item-name">{owner}</span>
                                  <span className="creator-item-count">{count} 个项目</span>
                                  <a
                                    className="creator-item-github"
                                    href={`https://github.com/${owner}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title="GitHub 主页"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <ExternalLink size={16} />
                                  </a>
                                  <button
                                    className="creator-item-unfollow"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onToggleFollow(owner);
                                    }}
                                  >
                                    <UserMinus size={14} />
                                    取关
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </>
                      )}

                      {/* === P0b 数据备份/恢复工具区 === */}
                      {meView === "settings" && (
                        <div className="settings-panel">
                          <div className="settings-header">
                            <h2 className="settings-title">主题色</h2>
                            <p className="settings-hint">
                              当前生效:{resolvedTheme === "light" ? "亮色" : "暗色"}。跟随系统时会随系统外观自动切换。
                            </p>
                          </div>
                          <div className="theme-options" role="radiogroup" aria-label="主题色">
                            {THEME_OPTIONS.map((option) => (
                              <button
                                key={option.value}
                                type="button"
                                role="radio"
                                aria-checked={themePreference === option.value}
                                className={`theme-option${themePreference === option.value ? " active" : ""}`}
                                onClick={() => onThemeChange(option.value)}
                              >
                                {option.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="storage-tools">
                        <div className="storage-tools-header">
                          <span className="storage-tools-title">数据备份</span>
                        </div>
                        <p className="storage-tools-hint">
                          收藏 / 点赞 /
                          关注数据保存在本浏览器。换浏览器或清理缓存前先备份；「恢复数据」可把备份迁移到新设备。
                        </p>
                        <div className="storage-tools-buttons">
                          <button className="storage-tool-btn" onClick={backup.exportBackup}>
                            备份数据
                          </button>
                          <label className="storage-tool-btn storage-tool-btn-secondary">
                            恢复数据
                            <input
                              type="file"
                              accept="application/json,.json"
                              className="storage-tool-file-input"
                              onChange={backup.handleImportFile}
                            />
                          </label>
                        </div>
                        {backup.pendingImport && (
                          <div className="storage-import-panel">
                            <p className="storage-import-info">
                              已读取备份文件
                              {backup.pendingImport.exportedAt ? `（导出时间 ${backup.pendingImport.exportedAt}）` : ""}
                              ，请选择导入方式：
                            </p>
                            <div className="storage-import-actions">
                              <button className="storage-tool-btn" onClick={() => backup.applyImport("merge")}>
                                合并导入（默认）
                              </button>
                              <button
                                className="storage-tool-btn storage-tool-btn-danger"
                                onClick={() => backup.applyImport("restore")}
                              >
                                完全恢复
                              </button>
                              <button
                                className="storage-tool-btn storage-tool-btn-ghost"
                                onClick={() => backup.cancelImport}
                              >
                                取消
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
  );
}
