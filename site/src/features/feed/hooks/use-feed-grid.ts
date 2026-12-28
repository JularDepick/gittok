/* 信息流栅格 hook:手机档判定与栅格形态(列数/行距)。 */
import { useEffect, useState } from "react";
import { FEED_MOBILE_MAX_WIDTH, feedGridFromMatch, type FeedCardShape } from "../model/feed-layout.ts";

/** FeedCardShape 逐字段相等（防 setShape 新对象风暴的 bail 判据；字段集与 feed-layout 对齐）。 */
export function shallowEqShape(a: FeedCardShape, b: FeedCardShape): boolean {
  return a.cardWidth === b.cardWidth && a.summaryFontPx === b.summaryFontPx && a.tagSlots === b.tagSlots;
}

/** 手机档（≤768）的**唯一**真源：列数、行距、chrome、理由行数上限都吃它。
 *  八轮那版还在 FeedVirtualList 里自己 matchMedia 一次、secondary 列表另按 FEED_ROW_GAP 算——
 *  九轮手机档纳入自适应后，那两处会各算出一套形态（chrome 差 8px ⇒ 摘要行数/卡高都不同）。 */
export function useIsMobile(): boolean {
  const [mobile, setMobile] = useState(
    () =>
      typeof window !== "undefined" && window.matchMedia(`(max-width: ${FEED_MOBILE_MAX_WIDTH}px)`).matches,
  );
  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${FEED_MOBILE_MAX_WIDTH}px)`);
    const onChange = () => setMobile(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return mobile;
}

export function useFeedGrid() {
  const mobile = useIsMobile();
  // 十二轮：窄高档（≤560）的「卡高压 210」特例随定高一并退场——自然高度本身就是该档的正确值。
  return { ...feedGridFromMatch(mobile), mobile };
}
