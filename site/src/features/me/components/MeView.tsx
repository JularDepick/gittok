/* 我的视图:喜欢/收藏/关注子视图与数据备份工具区。 */
import type { ProjectCard } from "../../../data/model/project.ts";
import type { Collection } from "../../../data/model/user.ts";
import {
  ChevronRight,
  ExternalLink,
  Folder,
  Heart,
  Inbox,
  ThumbsUp,
  Trash2,
  UserMinus,
  X,
} from "../../../shared/ui/icons.tsx";
import { GithubAvatar } from "../../../shared/ui/GithubAvatar.tsx";
import { SITE_BUILD_INFO } from "../../../shared/build-info.ts";
import { ProjectCardMemo, type OpenCardHandler } from "../../projects/components/ProjectCard.tsx";
import { VirtualProjectList } from "../../projects/components/VirtualProjectList.tsx";
import { buildColumnIndex, type CardShape } from "../../projects/model/card-layout.ts";
import { CATEGORY_CHANNELS } from "../../projects/model/channel-axes.ts";
import type { UserBackup } from "../hooks/use-user-backup.ts";
import { ME_VIEW_DEFS, type MeViewKey } from "../model/me-views.ts";
import type { ResolvedTheme, ThemePreference } from "../../../shared/theme/theme.ts";

export type { MeViewKey } from "../model/me-views.ts";

const THEME_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: "system", label: "跟随系统" },
  { value: "light", label: "亮色" },
  { value: "dark", label: "暗色" },
];

const PREFERENCE_OPTIONS: { value: string | null; label: string }[] = [
  { value: null, label: "不指定" },
  ...CATEGORY_CHANNELS.map((channel) => ({ value: channel.categoryLabel, label: channel.title })),
];

interface MeViewProps {
  meView: MeViewKey;
  onSelectView: (view: MeViewKey) => void;
  likedCount: number;
  likedCards: ProjectCard[];
  likedSet: ReadonlySet<string>;
  dislikedSet: ReadonlySet<string>;
  collections: Collection[];
  expandedCols: Record<string, boolean>;
  onToggleFolder: (colId: string) => void;
  folderCols: number;
  folderShape: CardShape;
  folderColsRef: (el: HTMLElement | null) => void;
  cardByRepo: Map<string, ProjectCard>;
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
  preferredCategory?: string | null;
  onPreferredCategoryChange: (categoryLabel: string | null) => void;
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
  preferredCategory,
  onPreferredCategoryChange,
}: MeViewProps) {
  return (
    <>
      <div className="me-layout">
                    <aside className="sidebar me-sidebar">
                      <div className="side-group-box">
                        {ME_VIEW_DEFS.map(({ key, label, icon: Icon }) => (
                          <button
                            key={key}
                            className={`side-item${meView === key ? " active" : ""}`}
                            onClick={() => onSelectView(key)}
                            aria-label={label}
                            title={label}
                          >
                            <span className="side-icon">
                              <Icon size={18} />
                            </span>
                            <span className="side-text">{label}</span>
                          </button>
                        ))}
                      </div>
                    </aside>
                    <div className="me-content project-content">
                      {/* 移动端我的页子视图标签（桌面隐藏；替代 me-sidebar） */}
                      <div className="me-tabs">
                        {ME_VIEW_DEFS.map(({ key, label, icon: Icon }) => (
                          <button
                            key={key}
                            className={`me-tab${meView === key ? " active" : ""}`}
                            onClick={() => onSelectView(key)}
                          >
                            <Icon size={15} />
                            {label}
                          </button>
                        ))}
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
                            <VirtualProjectList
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
                                    .filter((c): c is ProjectCard => !!c)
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
                                          className="project-list"
                                          data-cols={folderCols}
                                          style={{ "--project-cols": folderCols } as React.CSSProperties}
                                          data-cols-root="folder"
                                        >
                                          {/* 十二轮：列式容器——i%K 轮转入列（与主信息流同构） */}
                                          {buildColumnIndex(colCards.length, folderCols).map((idxs, c) => (
                                            <div className="project-col" key={c}>
                                              {idxs.map((i) => {
                                                const card = colCards[i];
                                                return (
                                                  <div key={card.repo} className="folder-card-wrapper">
                                                    <ProjectCardMemo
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

                      {meView === "settings" && (
                        <>
                          <div className="settings-panel">
                            <div className="settings-header">
                              <h2 className="settings-title">主题色</h2>
                              <p className="settings-hint">
                                当前生效:{resolvedTheme === "light" ? "亮色" : "暗色"}。跟随系统时会随系统外观自动切换。
                              </p>
                            </div>
                            <div className="settings-options" role="radiogroup" aria-label="主题色">
                              {THEME_OPTIONS.map((option) => (
                                <button
                                  key={option.value}
                                  type="button"
                                  role="radio"
                                  aria-checked={themePreference === option.value}
                                  className={`settings-option${themePreference === option.value ? " active" : ""}`}
                                  onClick={() => onThemeChange(option.value)}
                                >
                                  {option.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="settings-panel">
                            <div className="settings-header">
                              <h2 className="settings-title">推荐偏好</h2>
                              <p className="settings-hint">
                                选择更想看的类别后,推荐频道会提高该类别的比例。当前:{preferredCategory ?? "不指定"}。
                              </p>
                            </div>
                            <div className="settings-options" role="radiogroup" aria-label="推荐偏好">
                              {PREFERENCE_OPTIONS.map((option) => (
                                <button
                                  key={option.label}
                                  type="button"
                                  role="radio"
                                  aria-checked={(preferredCategory ?? null) === option.value}
                                  className={`settings-option${(preferredCategory ?? null) === option.value ? " active" : ""}`}
                                  onClick={() => onPreferredCategoryChange(option.value)}
                                >
                                  {option.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          {/* === 数据备份/恢复工具区 === */}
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
                        </>
                      )}
                    </div>
                  </div>
      <footer className="me-meta" aria-label="站点信息">
        <span>更新时间：{SITE_BUILD_INFO.updatedAtText}</span>
        <span className="me-meta-sep" aria-hidden="true">·</span>
        <a href={SITE_BUILD_INFO.repositoryUrl} target="_blank" rel="noopener noreferrer">
          仓库：{SITE_BUILD_INFO.repositoryLabel}
        </a>
        <span className="me-meta-sep" aria-hidden="true">·</span>
        <a href={SITE_BUILD_INFO.dataSourceUrl} target="_blank" rel="noopener noreferrer">
          数据来源：{SITE_BUILD_INFO.dataSourceLabel}
        </a>
      </footer>
    </>
  );
}
