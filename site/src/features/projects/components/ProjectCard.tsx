/* 信息流卡片组件(紧凑卡片,两列网格用)。 */
import { memo } from "react";
import type { ProjectCard as Card } from "../../../data/model/project.ts";
import { Heart, Star, TrendingUp } from "../../../shared/ui/icons.tsx";
import { GithubAvatar } from "../../../shared/ui/GithubAvatar.tsx";
import {
  BADGE_ICONS,
  BADGE_LABELS,
  LANG_COLORS,
  SourceBadge,
  buildAgeText,
  buildAgeTitle,
  cleanReason,
  formatStars,
} from "./card-format.tsx";

export type OpenCardHandler = (card: Card, sourceEl?: HTMLElement) => void;

/* 频道徽章:显示「当前频道之外它还属于谁」(一个项目有多个标签显性化)。 */
const DYNAMIC_CHANNEL_KEYS = new Set(["hot", "daily", "following"]);

/** 徽章 = 当前频道之外的归属，badges 存 key（渲染时查 BADGE_ICONS/BADGE_LABELS）。
 *  channel 为空（喜欢/收藏等场景）不显示徽章。 */
function channelBadges(card: Card, channel?: string): string[] {
  if (!channel) return [];
  const badges: string[] = [];
  const pushDynamic = () => {
    if (card.momentum?.includes("hot")) badges.push("hot");
    if (card.momentum?.includes("daily")) badges.push("daily");
    if (card.momentum?.includes("rising")) badges.push("rising");
  };
  if (channel === "recommended" || !DYNAMIC_CHANNEL_KEYS.has(channel)) {
    // 推荐流：全部动态徽章；分类频道：显示动态徽章（分类本身就是当前频道，不重复显示）
    pushDynamic();
  } else {
    // 动态频道：显示固有分类徽章
    badges.push(card.category);
  }
  return badges;
}

// ---------------------------------------------------------------------------
// 紧凑卡片组件（两列网格用）
// ---------------------------------------------------------------------------

interface Props {
  card: Card;
  liked: boolean;
  ignored?: boolean;
  dismissing?: boolean;
  onOpen: OpenCardHandler;
  channel?: string;
  onOpenCreator?: (owner: string) => void;
  /** 标签槽位（八轮）：本档卡宽下**整行**放得下的 chip 数，由 `tagSlotsForCard` 反推后传下来。
   *  为什么要有它：`.card-tags` 是 26px 定高 + overflow:hidden，chip 一旦换行就会被切出
   *  2px 残片（观感上就是「排版坏了」）。按槽位截断 + 余量折进 `+N` ⇒ 永不换行、且计数诚实。
   *  ⚠ 九轮订正：**`+N` 片本身也要占一个槽位**。八轮把槽位全给了标签、再额外补一片 `+N`
   *    ⇒ 实际渲染 slots+1 片，全库扫描实测 9/837 张（1343 档）因此换行（`D:/tmp/gt-layout/r9/slot-tag-*.json`：
   *    6 片合计 467–539px vs 容器 486px）。九轮改成「要出 `+N` 就先让出一个槽位」⇒ 渲染片数恒 ≤ 槽位。 */
  tagSlots?: number;
}

function ProjectCardComponent({
  card,
  liked,
  ignored = false,
  dismissing = false,
  onOpen,
  channel,
  onOpenCreator,
  tagSlots = 8,
}: Props) {
  const langColor = LANG_COLORS[card.language] ?? "#666";
  const reason = cleanReason(card.reasonCn);
  // 九轮：末片若是 `+N`，标签只能占 slots−1 片（否则整行 chips = slots+1 片，超出估算预算）。
  const truncated = card.tags.length > tagSlots;
  const shownTags = card.tags.slice(0, truncated ? Math.max(0, tagSlots - 1) : tagSlots);
  const badges = channelBadges(card, channel);

  return (
    <article
      className={`card${dismissing ? " dismissing" : ""}${ignored ? " ignored" : ""}`}
      role="button"
      tabIndex={0}
      aria-label={`打开 ${card.repo} 详情`}
      data-repo={card.repo}
      onClick={(e) => onOpen(card, e.currentTarget)}
      onKeyDown={(e) => {
        // G-14：键盘也能刷卡（空格要挡住默认的页面滚动）
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen(card, e.currentTarget);
        }
      }}
    >
      {liked && (
        <span className="card-liked" title="已点赞">
          <Heart size={14} fill="currentColor" />
        </span>
      )}
      <div className="card-header">
        <GithubAvatar owner={card.owner} size={40} className="avatar" />
        <div className="card-title">
          <span className="repo-link">
            {onOpenCreator ? (
              <button
                className="repo-owner repo-owner-btn"
                title={`查看 ${card.owner} 的创作者页`}
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenCreator(card.owner);
                }}
              >
                {card.owner}
              </button>
            ) : (
              <span className="repo-owner">{card.owner}</span>
            )}
            <span className="repo-sep">/</span>
            <span className="repo-name">{card.name}</span>
          </span>
          <div className="card-subtitle">
            <SourceBadge src={card.source} />
            <span title={buildAgeTitle(card)}>{buildAgeText(card)}</span>
            {badges.map((b) => {
              const BI = BADGE_ICONS[b];
              return (
                <span key={b} className="card-badge">
                  {BI && <BI size={12} />}
                  {BADGE_LABELS[b] ?? b}
                </span>
              );
            })}
          </div>
        </div>
      </div>

      {/* 十二轮（块八）：摘要/理由全文自然流——槽位（min/max-height）、clamp、.clamp-text 内层
          全部退场，「该几行就几行」；0 截由内容契约（摘要 ≤35 字 / 理由 100–150 字）+ 自然换行保证。 */}
      <p className="summary">{card.summaryCn}</p>

      {reason && <p className="reason-clamped">{reason}</p>}

      <div className="card-meta">
        <span className="meta-item stars" title={`${card.stars} stars`}>
          <Star size={14} />
          {formatStars(card.stars)}
        </span>
        {card.starGrowth > 0 && (
          <span className="meta-item growth">
            <TrendingUp size={14} />+{card.starGrowth}
          </span>
        )}
        {card.language && (
          <span className="meta-item">
            <span className="lang-dot" style={{ background: langColor }} />
            {card.language}
          </span>
        )}
      </div>

      {card.tags && card.tags.length > 0 && (
        <div className="card-tags">
          {shownTags.map((tag) => (
            <span key={tag.name} className={`tag-chip tag-${tag.source}`}>
              {tag.name}
            </span>
          ))}
          {truncated && <span className="tag-chip tag-more">+{card.tags.length - shownTags.length}</span>}
        </div>
      )}
    </article>
  );
}

export const ProjectCardMemo = memo(ProjectCardComponent);
