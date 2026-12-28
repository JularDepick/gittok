/* 次级列表与主信息流共用同一条列数反解:容器宽 → 列数与卡片形态。 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { FeedCardShape } from "../model/feed-layout.ts";
import { feedCardShapeFor, feedColsForContentWidth, feedTierMetricsFor } from "../model/feed-layout.ts";
import { shallowEqShape, useIsMobile } from "./use-feed-grid.ts";

/**
 * 二轮 G6（2026-09-23 乙2）：次级列表（搜索页热门预览、收藏夹展开）与主信息流**同一条列数规则**。
 * 旧况：它们走 `.feed-list` 兜底的 CSS auto-fill（按 min 取最多列）——同一视口主信息流 2×653、
 * 预览 3×502，两套口径并存（实测 1600/1400 两档）。改法：一样量容器宽、按 feedColsForContentWidth
 * 反解、写进同一个 `--feed-cols`；CSS 用 `.feed-list[style*="--feed-cols"]` 不行——直接给容器
 * 加 style 即可，`.feed-window >` 那条主规则继续只管虚拟列表。
 */
export function useResponsiveCols(): {
  ref: (el: HTMLElement | null) => void;
  cols: number;
  shape: FeedCardShape;
} {
  const mobile = useIsMobile();
  const { rowGap, chrome } = feedTierMetricsFor(mobile);
  const elRef = useRef<HTMLElement | null>(null);
  const [cols, setCols] = useState(1);
  // 八轮：形态与列数**同一次测量**里算出来，一起写进 CSS 变量。
  // 九轮：手机档（≤768）也走同一条反推（chrome 61），不再有「按设计收窄」那支。
  // 十二轮：形态只剩（卡宽/摘要字号/标签槽位）——卡高＝内容自然高度，不再由算式产出。
  const [shape, setShape] = useState<FeedCardShape>(() => feedCardShapeFor(0, 1, rowGap, chrome));
  // 条件渲染下（搜索空态/收藏夹展开只在特定视图存在），ref 挂上时 effect 已经跑过了——
  // 所以 ref callback 里直接触发首次测量，不能指望 effect。
  const measureRef = useRef<() => void>(() => {});
  useEffect(() => {
    measureRef.current = () => {
      const el = elRef.current;
      if (!el) return;
      const list = el.querySelector<HTMLElement>(".feed-list") ?? el;
      const w = list.clientWidth;
      const next = feedColsForContentWidth(w, rowGap);
      setCols(next);
      setShape((prev) => {
        const nextShape = feedCardShapeFor(w, next, rowGap, chrome);
        // 形状逐字段相等就还旧引用：setShape 每次都给新对象 = 永不 bail = 重渲染风暴
        //（搜索空态实测打出 React #185 整树卸载白屏，见本 hook 尾注）。
        return shallowEqShape(prev, nextShape) ? prev : nextShape;
      });
    };
    measureRef.current();
    const ro = new ResizeObserver(() => measureRef.current());
    if (elRef.current) ro.observe(elRef.current);
    const roRef = ro;
    return () => roRef.disconnect();
  }, [rowGap, chrome]);
  // ⭐ 二十轮实修（2026-10-06，线上旧 bundle 同样复现的既有生产 bug）：ref 必须 **useCallback 稳定**。
  // 旧实现每渲染返回一个新箭头 → React 每渲染 detach/reattach → 重挂即 measure → setShape(新对象)
  // → 再渲染 → 再重挂……在内联渲染的子树（搜索空态 `.search-empty-unified`）里这就是死循环，
  // 打满嵌套更新上限后 React #185 把整棵 App 卸掉（现象：点开「搜索」页整页白屏）。
  // 主信息流此前不炸只是因为它的 ref 消费者被 memo 挡住了——同一颗雷埋在全站任何内联消费者脚下。
  const ref = useCallback((el: HTMLElement | null) => {
    elRef.current = el;
    if (el) measureRef.current();
  }, []);
  return { cols, shape, ref };
}
