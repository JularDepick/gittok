/* 详情弹层状态与打开流程:即时开层、内存命中、单卡分片取数与有界重试。 */
import { useCallback, useRef, useState, type MutableRefObject } from "react";
import type { FeedCard } from "../../../data/model/feed.ts";
import { getRepoDetailIfReady, resolveRepoDetail, withRepoDetail } from "../../../data/feed/feed-payload.ts";
import { saveSeen } from "../../../data/user/user-storage.ts";
import type { DetailState } from "../components/DeepReadSlot.tsx";

/* 点击路径取数失败的重试参数:3 次退避(1.5s 间隔 ≈4.5s 覆盖窗),重试耗尽保持占位。 */
const DETAIL_RETRY_ATTEMPTS = 3;
const DETAIL_RETRY_DELAY_MS = 1500;

export function useDetailOpen(seenRef: MutableRefObject<Record<string, number>>) {
  const [detailCard, setDetailCard] = useState<FeedCard | null>(null);
  // ── 二十轮 N1「详情整体呈现」（2026-10-06，栗子：深度解读不许后到闪现）──
  // detailState 是弹层「深度解读」槽的呈现代码：pending=占位（解读加载中）、
  // ready=内容、missing=显式「暂无」。它只描述当前打开的这张卡；
  // 换卡/关闭由 detailOpenRepoRef 守卫（迟到的分片响应不许写进别人的弹层）。
  const [detailState, setDetailState] = useState<DetailState>("ready");
  const detailOpenRepoRef = useRef<string | null>(null);
  const sourceRectRef = useRef<DOMRect | null>(null);
  const sourceElRef = useRef<HTMLElement | null>(null);

  const closeDetail = useCallback(() => {
    sourceElRef.current?.classList.remove("is-open-source");
    sourceElRef.current = null;
    detailOpenRepoRef.current = null;
    setDetailCard(null);
  }, []);

  const openDetail = useCallback((card: FeedCard, sourceEl?: HTMLElement) => {
    sourceElRef.current?.classList.remove("is-open-source");
    sourceElRef.current = sourceEl ?? null;
    sourceRectRef.current = sourceEl?.getBoundingClientRect() ?? null;
    sourceEl?.classList.add("is-open-source");
    seenRef.current[card.repo] = Date.now();
    const persistSeen = () => saveSeen(seenRef.current);
    if (typeof window.requestIdleCallback === "function") {
      window.requestIdleCallback(persistSeen, { timeout: 800 });
    } else {
      window.setTimeout(persistSeen, 500);
    }
    detailOpenRepoRef.current = card.repo;
    // 快照卡（收藏夹留存）可能自带 detailCn：内容已在卡上，首帧即终态。
    if (card.detailCn) {
      setDetailState("ready");
      setDetailCard(card);
      return;
    }
    const ready = getRepoDetailIfReady(card.repo);
    if (ready !== undefined) {
      // 同步命中（内存缓存，含确认缺失）：弹层首帧就是终态，没有任何交接。
      setDetailState(ready === null ? "missing" : "ready");
      setDetailCard(ready === null ? card : withRepoDetail(card, ready));
      return;
    }
    // ── 五轮 T1（线上实测的根因就在这里）───────────────────────────────────────────
    // 症状：线上点卡片 → 卡片立刻隐形、弹层**长期不出现**、无报错。
    // 实测（`D:/tmp/gt-r5-open-live.mjs`，线上冷 profile）：弹层**确实会开**，但要等
    // **105.4 秒**——那一刻正是 `feed-details.json` 下载完的时刻；同一张卡在数据就位后再点
    // 只要 **107ms**。此前「弹层从不出现」的结论来自 3.5s 的观察窗，是探针窗口太短。
    // 所以根因不是渲染被挡住，而是：**点击路径在等一个 5.2MB 的详情表下载**，
    // 而源卡已经被标成隐形 ⇒ 用户看到的就是「点一下卡片没了，什么都没打开」。
    //
    // 修法（保序不变）：**点击立刻开弹层**（用列表卡自身的数据），任何 await 之前。
    // ── 二十轮 N1（2026-10-06，栗子「详情内容必须作为整体展现」）────────────────────
    // 五轮的取舍有个副作用：detailCn 到位后「从无到有插入」（补渲无交接）＝他说的
    // 「先加载出来其他东西，然后深度解读才闪现」。正解不是回退成「等数据才开弹层」，
    // 而是编排：**开弹层（即时）→ 深度解读槽位占位 → 数据到位整体交接（高度过渡＋淡入）**。
    // 数据侧同族件（C3）：整表 5.96MB 拆成单卡分片（p50 ≈1.7KB），点击只拉所需一片；
    // 同日 IndexedDB 分片缓存语义不变（feed-payload.ts）。缺键卡显式「暂无深度解读」，
    // 灭掉 E2 的静默缺失。呈现判据已闸化（scripts/gittok-detail-presentation-check.mjs）。
    setDetailCard(card);
    setDetailState("pending");
    // ── 二十二-2 投毒防护（2026-10-07）：resolveRepoDetail 网络失败=未知（不落内存、
    //    Promise 拒绝）。弹层保持占位 + 有界退避重试——「暂无」只留给确认缺失，
    //    网络恢复后重试链路把内容接进来（detail 闸 P13 锁行为）。
    const attemptFetch = async (left: number): Promise<void> => {
      try {
        const detailCn = await resolveRepoDetail(card.repo);
        // 迟到的响应守卫：用户可能已关闭或换看了别的卡——不许写进别人的弹层。
        if (detailOpenRepoRef.current !== card.repo) return;
        setDetailState(detailCn === null ? "missing" : "ready");
        setDetailCard((prev) => (prev && prev.repo === card.repo ? withRepoDetail(prev, detailCn) : prev));
        // G-04 可观测性（十二轮自 boot 预热处迁来，按需详情的伴生检查）：分片与整表都无此键
        // ⇒ 深度解读确认缺失；UI 有显式「暂无」态，控制台仍记账以便管道侧追查。
        if (detailCn === null) {
          console.warn(`[feed-details] ${card.repo} 缺深度解读（分片墓碑/整表均无此键）`);
        }
      } catch (err: unknown) {
        if (detailOpenRepoRef.current !== card.repo) return;
        console.warn(
          `[feed-details] ${card.repo} 取数失败（保持占位${left > 0 ? `，${Math.round(DETAIL_RETRY_DELAY_MS / 1000)}s 后重试` : "，重试窗结束"}）：`,
          err instanceof Error ? err.message : err,
        );
        if (left <= 0) return;
        await new Promise((r) => setTimeout(r, DETAIL_RETRY_DELAY_MS));
        if (detailOpenRepoRef.current !== card.repo) return;
        await attemptFetch(left - 1);
      }
    };
    void attemptFetch(DETAIL_RETRY_ATTEMPTS);
  }, []);

  return { detailCard, detailState, sourceRectRef, sourceElRef, openDetail, closeDetail };
}
