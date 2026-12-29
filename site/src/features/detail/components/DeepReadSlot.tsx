/* 深度解读槽:占位与整体交接编排(二十轮 N1)。 */
import { useLayoutEffect, useRef } from "react";

export type DetailState = "ready" | "pending" | "missing";

export function DeepReadSlot({ text, state }: { text?: string; state: DetailState }) {
  const showContent = state === "ready" && typeof text === "string" && text.length > 0;
  // 本挂载周期里出现过占位吗？出现过 ⇒ 内容是「交接而来」，要动画；首帧就有 ⇒ 静态。
  const sawPendingRef = useRef(false);
  if (state === "pending") sawPendingRef.current = true;
  const viaSwap = sawPendingRef.current;
  const slotRef = useRef<HTMLDivElement>(null);
  const pendingHeightRef = useRef<number | null>(null);
  const contentRef = useRef<HTMLParagraphElement>(null);

  // 占位期间每笔提交记下骨架实时高度（交接动画的起点）。
  useLayoutEffect(() => {
    if (state !== "pending") return;
    pendingHeightRef.current = slotRef.current?.offsetHeight ?? null;
  }, [state, showContent]);

  // 交接：槽高从骨架高过渡到内容实测高（内容经由 swap 到位且确实更高才需要）。
  useLayoutEffect(() => {
    if (!showContent || !viaSwap) return;
    const slot = slotRef.current;
    const content = contentRef.current;
    if (!slot || !content) return;
    const from = pendingHeightRef.current;
    const to = content.offsetHeight;
    if (from == null || !(to > from)) return;
    slot.style.height = `${from}px`;
    void slot.offsetHeight; // 把 from 锁进布局，height 过渡才有起点
    slot.style.transition = "height 200ms cubic-bezier(0.22, 0.61, 0.36, 1)";
    const raf = requestAnimationFrame(() => {
      slot.style.height = `${to}px`;
    });
    const settle = setTimeout(() => {
      slot.style.transition = "";
      slot.style.height = ""; // 归还 auto：之后的字号/折行变化仍自然重排
    }, 240);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(settle);
      slot.style.transition = "";
      slot.style.height = "";
    };
  }, [showContent, viaSwap]);

  return (
    <div ref={slotRef} className="detail-deep-slot">
      {showContent ? (
        <p ref={contentRef} className={`detail-detail${viaSwap ? " detail-swap-in" : ""}`}>
          {text}
        </p>
      ) : state === "missing" ? (
        <p className={`detail-detail-empty${viaSwap ? " detail-swap-in" : ""}`} title="暂无深度解读">—</p>
      ) : (
        <div className="detail-detail-loading" role="status" aria-live="polite">
          <span className="detail-loading-dot" aria-hidden="true" />
          解读加载中…
        </div>
      )}
    </div>
  );
}
