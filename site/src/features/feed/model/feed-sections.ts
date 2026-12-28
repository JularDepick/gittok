/* 信息流分区:频道取卡路由、配额复检、推荐包装与全部分区组装。 */
import type { FeedCard } from "../../../data/model/feed.ts";
import type { Collection, InteractionRecord, Preferences } from "../../../data/model/user.ts";
import {
  aiCapCaps,
  categoryChannel,
  dailyChannel,
  followingChannel,
  funCaps,
  funChannel,
  hotChannel,
  interleaveByCap,
  zoneOf as zoneOfPolicy,
} from "./channel-policy.ts";
import { applyFeedbackToFun } from "./feedback-score.ts";
import { ALL_SECTIONS, categoryOfKey, sectionZoneOf, type SectionDef } from "./channel-axes.ts";
import { buildRecommended as buildRecommendedBaseline, seenPenaltyOf } from "./recommend-baseline.ts";
import { applyFilter } from "./feed-filter.ts";
import { applyJitter } from "./feed-order.ts";

export interface FeedSection extends SectionDef {
  cards: FeedCard[];
}

/** 卡的内容分区（服务端 zone 中文四区；回退旧 category 映射；唯一实现在 channel-policy） */
const zoneOfCard = zoneOfPolicy;

/**
 * 频道取卡：**全部委托给 src/feed/channel-policy.ts**（容量/配额/价值函数的唯一实现）。
 * 本函数只剩「频道 key → 该用哪个价值函数」这一层路由 + 会话洗牌后的配额复检。
 *
 * v2.2 的四处硬编码 `60` 在这里被删除：频道容量 = CHANNEL_CAP（无限，栗子 2026-09-14 拍板），
 * 每批只决定「一次渲染多少张」（CHANNEL_PAGE_SIZE），由虚拟列表负责。
 */
export function getSectionCards(
  cards: FeedCard[],
  sectionKey: string,
  followingSet: ReadonlySet<string> = new Set(),
  seen: Record<string, number> = {},
  now = Date.now(),
  interactions: Record<string, InteractionRecord> = {},
): FeedCard[] {
  switch (sectionKey) {
    case "hot":
      // 热门（大众验证）：动量分降序 + AI ≤30% 前缀配额；容量无限
      return hotChannel(cards);
    case "daily":
      // 每日（时效，两段）：段 1=当日新入库；段 2=heatScore × 已读降权（同一份配额）
      return dailyChannel(cards, { now: new Date(now), seenPenalty: (c) => seenPenaltyOf(c, seen, now) });
    case "fun":
      // 乐趣（体验轴）：fun_score × 增长动量降序 + 创意 ≤40% 前缀配额；fun_score=0 不进（无信号不开）
      // 反馈闭环（G-B2①）：点赞/收藏加、点踩减——排序前先把互动回写进 funScore，
      // 乐趣轴因此能跟着栗子的口味走（此前互动只进推荐权重，funScore 永不修正）。
      return funChannel(applyFeedbackToFun(cards, interactions));
    case "following":
      // 关注（关系视图）：repo 发布时间降序，不掺降权、不掺配额（关系流=全量看到）
      return followingChannel(cards.filter((c) => followingSet.has(c.owner)));
    default: {
      // 分区 tab（cat:xxx）：按 zone 取该区全部卡，按 aiScore 策展排序；容量无限
      // 数据侧双兼容：有 zone 按四区判（新卡），只有旧 category 的按 category 判（存量卡）。
      const cat = categoryOfKey(sectionKey);
      const zone = sectionZoneOf(sectionKey);
      const pool = cards.filter((c) => (c.zone ? zoneOfCard(c) === (zone ?? "") : c.category === cat));
      return categoryChannel(pool, zone ?? "");
    }
  }
}

/** 洗牌后复检配额：applyJitter 按位次打分会把配额压到队尾的卡重新抖回前排，
 *  所以洗牌完再跑一次前缀配额，保证「任意前缀都满足配额」这条性质不被洗牌破坏。 */
export function recapped(cards: FeedCard[], sectionKey: string): FeedCard[] {
  if (sectionKey === "fun") {
    return interleaveByCap<FeedCard>(cards, (c) => zoneOfCard(c) ?? "工具", funCaps([]));
  }
  if (sectionKey === "hot" || sectionKey === "daily") {
    return interleaveByCap<FeedCard>(cards, (c) => zoneOfCard(c), aiCapCaps([]));
  }
  return cards;
}

// ---------------------------------------------------------------------------
// 推荐分区 v2.2（个性化四层：L0 池过滤 → L2 多因子分 → L1 已读系数 → L3 显式偏好配额 + L4 隐式微调）
// 二十二代起实现本体在 recommend-baseline.ts（构建期头片与运行时共用一份排序，
// 防「前后端两套排序」的 L8 事故复刻）；这里只留传 now 的薄包装。
// ---------------------------------------------------------------------------

export function buildRecommended(
  cards: FeedCard[],
  preferences: Preferences,
  seen: Record<string, number>,
  interactions: Record<string, InteractionRecord>,
  followingSet: ReadonlySet<string> = new Set(),
  now: number = Date.now(),
): FeedCard[] {
  return buildRecommendedBaseline(cards, preferences, seen, interactions, followingSet, now);
}

export interface BuildFeedSectionsInput {
  visibleCards: FeedCard[];
  headCards: FeedCard[] | null;
  cards: FeedCard[];
  frozenRec: FeedCard[] | null;
  preferences: Preferences;
  seen: Record<string, number>;
  interactions: Record<string, InteractionRecord>;
  followingSet: ReadonlySet<string>;
  collections: Collection[];
  seed: number;
  now: number;
}

/* 全部分区组装:推荐=个性化生成,每日/关注直出,其余频道先按语义排序再套会话洗牌与配额复检。 */
export function buildFeedSections({
  visibleCards,
  headCards,
  cards,
  frozenRec,
  preferences,
  seen,
  interactions,
  followingSet,
  collections,
  seed,
  now,
}: BuildFeedSectionsInput): FeedSection[] {
  const headOnly =
    headCards !== null && cards.length === 0
      ? applyFilter(
          headCards.filter((c) => c.reasonCn && c.reasonCn.length > 0),
          seen,
          interactions,
          collections,
        )
      : null;
  return ALL_SECTIONS.map((s) => ({
    ...s,
    cards:
      s.key === "recommended"
        ? (frozenRec ??
          headOnly ??
          applyJitter(
            buildRecommended(visibleCards, preferences, seen, interactions, followingSet),
            seed,
            seen,
            now,
            0.2,
          ))
        : s.key === "daily" || s.key === "following"
          ? getSectionCards(visibleCards, s.key, followingSet, seen, now, interactions)
          : recapped(
              applyJitter(
                getSectionCards(visibleCards, s.key, followingSet, seen, now, interactions),
                seed,
                seen,
                now,
                0.18,
              ),
              s.key,
            ),
  })).filter((s) => s.key === "following" || s.cards.length > 0);
}
