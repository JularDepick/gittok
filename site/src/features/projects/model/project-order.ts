/* 会话内洗牌与新鲜度降权(与构建期头片共用同一份已读系数)。 */
import type { ProjectCard } from "../../../data/model/project.ts";
import { seenPenaltyOf as seenPenaltyBaseline } from "./recommend-baseline.ts";

/** 确定性抖动：hash(repo+seed) → [0,1)，同会话内稳定、跨会话不同 */
export function jitterRank(repo: string, seed: number): number {
  let h = 2166136261;
  const s = `${repo}:${seed}`;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}

/**
 * 会话洗牌 v4（2026-09-05 四次拍板；v2 教训：乘性抖动拿 c.score 当骨架，存量卡 score=0
 * →抖动完全失效恒序。骨架必须与数据字段无关）：
 * 骨架=位次衰减分（第 1 名 2.0 线性降到末尾 1.0）
 * × 新鲜度降权（seenPenaltyOf：看过的平滑衰减不排除）× 会话种子抖动（±strength/2）。
 * 三力合成：大秩序不破坏、看过的自然让位、每次刷新头部成员真实轮换。
 * 每日频道（热度语义）与关注频道（动态时间序）不走抖动，每日单乘降权。
 */
export function applyJitter(
  cards: ProjectCard[],
  seed: number,
  seen: Record<string, number>,
  now: number,
  strength = 0.18,
): ProjectCard[] {
  const n = cards.length;
  if (n <= 1) return cards;
  return cards
    .map((c, idx) => ({
      c,
      j: (2 - idx / n) * seenPenaltyOf(c, seen, now) * (1 + strength * (jitterRank(c.repo, seed) - 0.5)),
    }))
    .sort((a, b) => b.j - a.j)
    .map((x) => x.c);
}

/**
 * 新鲜度降权 v4（2026-09-05 四次拍板：沉底太极端，「我连点开看的卡片都没让他彻底消失」）。
 * GitTok 是策展流不是消耗流：任何内容都不被排除，看过的只降权——
 * 按看过的久远程度平滑衰减（当天 ×0.45 / 3 天内 ×0.65 / 7 天内 ×0.85），
 * 让没看过的自然排前面，看过的仍在流中随时可能回来。
 * seen 的写入点=卡片进入渲染窗口（曝光即看过）+打开详情，跨会话持久化。
 * （实现在 recommend-baseline.ts，与构建期头片共用一份——二十二代起不许再出现两套排序。）
 */
const seenPenaltyOf = seenPenaltyBaseline;
