/* 信息流虚拟列表:列式瀑布流 + 上下垫片窗口 + 实测回填 + FLIP 补差。 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ProjectCard } from "../../../data/model/project.ts";
import { measureCards as measureCardsFlip, playCardsFlip, type FlipEntry } from "../../../shared/motion/flip.ts";
import { useIdleDetailPrefetch } from "../../detail/hooks/use-idle-detail-prefetch.ts";
import {
  GRID_REF_WIDTH,
  MOBILE_MAX_WIDTH,
  buildColumnIndex,
  estCardHeightFor,
  cardShapeFor,
  columnWindowFromPrefix,
  columnsForWidth,
  tierMetricsFor,
  viewportOf,
  nearestScrollRoot,
  sameColWindows,
  type ColumnWindow,
} from "../model/card-layout.ts";
import { useProjectGrid } from "../hooks/use-project-grid.ts";
import { ProjectCardMemo } from "./ProjectCard.tsx";

interface VirtualProjectListProps {
  cards: ProjectCard[];
  likedSet: ReadonlySet<string>;
  dislikedSet: ReadonlySet<string>;
  onOpen: (card: ProjectCard, sourceEl?: HTMLElement) => void;
  onEndHint?: string;
  channel?: string;
  onOpenCreator?: (owner: string) => void;
  entering?: boolean;
  /** 曝光回调：进入渲染窗口的卡视为「已刷过」（新鲜度降权依据），由父组件持久化 */
  onExpose?: (repos: string[]) => void;
  /** 渲染窗口接近列表末尾时触发（用于按需加载下一批数据）。 */
  onNearEnd?: () => void;
}

/** 十一轮：把「会不会改变渲染」折成一个签名——resize 的 RO 每 tick 都跑 measure，
 *  签名不变就不再 setState（防全量重渲风暴）。十二轮：卡高/行数退场（自然高度），
 *  签名只剩卡宽取整/标签槽位/摘要字号。 */
function shapeSignature(s: { cardWidth: number; tagSlots: number; summaryFontPx: number }): string {
  return `${Math.round(s.cardWidth)}|${s.tagSlots}|${s.summaryFontPx.toFixed(2)}`;
}

const EMPTY_COL_WIN: ColumnWindow = { startIdx: 0, endIdx: 0, topPad: 0, bottomPad: 0 };

export function VirtualProjectList({
  cards,
  likedSet,
  dislikedSet,
  onOpen,
  onEndHint,
  channel,
  onOpenCreator,
  entering = false,
  onExpose,
  onNearEnd,
}: VirtualProjectListProps) {
  const { cols: gridCols, rowGap, mobile } = useProjectGrid();
  // 档位常数（chrome）与列数同源：手机档换一套几何常数（见 tierMetricsFor）。
  const { chrome } = tierMetricsFor(mobile);
  const wrapRef = useRef<HTMLDivElement>(null);
  // 十一轮：形态签名缓存——resize 的 RO 每 tick 都跑 measure，签名不变就不再 setState
  //（渲染宽由 CSS 列宽算式天然跟手；state 只在卡宽/槽位/字号真变时更新）。
  const shapeSigRef = useRef("");
  // G-10 / 2026-09-23 第四版：列数是**单一真源**——由本组件量出网格可用宽、按 columnsForWidth
  // 反解（规则见 card-layout.ts：卡宽落在 [460, 793]），然后同时喂给两处：
  // ① CSS 变量 `--project-cols`（.project-list 的列宽算式）② 瀑布流入列（i%K）。
  // 二轮甲2/乙1（2026-09-23）：首帧列数**初值直接由视口宽按同一套门槛算出**——
  // 可用宽 ≈ 视口 − 侧栏(216) − 内距(48) − 滚动条槽(8)。
  // ── 2026-09-24 四轮 T3：offset 的分档**必须跟着形态走**（历史：76 是已删 icon-rail 的缩进）──
  // ── 八轮（2026-09-25）：形态与列数**同源同帧**（列数规则见 card-layout.ts 注释）──
  // ── 九轮（2026-09-25 第二轮）：**手机档也走同一算式**（首帧估算给值，防「首帧画错再跳」）──
  // ── 十轮 T1：offset 收正为 272；门槛移到网格 936 后 8px 误差会闪变，实测定案 ──
  const [contentW, setContentW] = useState(() =>
    typeof window === "undefined"
      ? 0
      : window.innerWidth <= MOBILE_MAX_WIDTH
        ? Math.max(0, window.innerWidth - 32)
        : Math.min(window.innerWidth - 272, GRID_REF_WIDTH),
  );
  const [cols, setCols] = useState(() => {
    if (typeof window === "undefined") return gridCols;
    const vw = window.innerWidth;
    if (vw <= MOBILE_MAX_WIDTH) return 1;
    return columnsForWidth(Math.min(vw - 272, GRID_REF_WIDTH), rowGap);
  });
  // FLIP 的量测根：`.project-content`（卡片在它内部的 .project-window 里，频道头/偏好条是它的直接子元素）。
  // 拿不到时退回 .project-window（只有卡片参与，退化到二轮的行为）。
  const flipRoot = (el: HTMLElement): HTMLElement => el.closest<HTMLElement>(".project-content") ?? el;
  const beforeRef = useRef<FlipEntry[] | null>(null);
  const reducedMotionRef = useRef(false);
  useEffect(() => {
    reducedMotionRef.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const measure = () => {
      const list = wrap.querySelector<HTMLElement>(".project-list");
      if (!list) return;
      const w = list.clientWidth;
      const next = columnsForWidth(w, rowGap);
      // 形态与列数同源同帧：网格宽 + 列数 ⇒ {卡宽, 摘要字号, 标签槽位}。
      // ── 2026-09-30（十一轮）：形态签名不变就不再 setState（防 resize 重渲风暴）──
      const sig = shapeSignature(cardShapeFor(w, next, rowGap, chrome));
      if (sig === shapeSigRef.current) return;
      shapeSigRef.current = sig;
      setContentW(w);
      setCols((prev) => {
        if (prev === next) return prev;
        // 列数真的要变：先把旧布局矩形量下来，等 DOM 重排后按 FLIP 补差。
        // 三轮 T1：量测根从 `.project-list` 提到 `.project-content`——频道头/偏好条与卡片同源变宽，
        // 一起补差（它们原先没人管，实测一帧跳 157px）。
        if (!reducedMotionRef.current) beforeRef.current = measureCardsFlip(flipRoot(wrap));
        return next;
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [rowGap, chrome]);
  // 列数落进 DOM 后的同一帧：用上一步量的旧矩形做 FLIP 补差（Last→Invert→Play）。
  useLayoutEffect(() => {
    const before = beforeRef.current;
    beforeRef.current = null;
    if (!before || reducedMotionRef.current) return;
    const wrap = wrapRef.current;
    if (wrap) playCardsFlip(flipRoot(wrap), before);
  });
  // ── 十二轮：列式瀑布流（Chrome 153 无 grid masonry ⇒ JS 列式）──────────────────
  // 档内形态（唯一读法）：网格宽 + 列数 ⇒ 卡宽/摘要字号/标签槽位。卡高＝内容自然高度。
  const shape = useMemo(
    () => cardShapeFor(contentW, cols, rowGap, chrome),
    [contentW, cols, rowGap, chrome],
  );
  const cardWidth = shape.cardWidth;
  // 高度缓存：渲染后实测回填（键=repo）。⭐ 十三轮改「**缩放**」不「清空」：
  //   旧版在卡宽代际切换时把整个缓存清掉 ⇒ 宽度拖动的每一 tick 都要先按**估算**渲染一帧
  //   （垫片偏差 = 视口上方各卡的估算误差累加，十几 px 级）再被实测拉回——两次渲染两次跳，
  //   正是栗子「拖动卡顿闪现」的机制之一。现在：代际切换时把每条实测高度按
  //   `est(新宽)/est(旧宽)` 等比缩放（估算器对同一张卡是可复算纯函数），垫片在切换帧
  //   就近乎正确（缩放残差 = 估算模型的非线性误差，个位 px），随后实测回填收敛。
  interface MeasuredEntry {
    h: number;
    est: number;
  }
  const measuredRef = useRef(new Map<string, MeasuredEntry>());
  const measuredGenRef = useRef(-1);
  const [heightGen, setHeightGen] = useState(0);
  // repo → card 查找表（缩放回填用；cards 换批才重建）。
  const cardByRepoLocal = useMemo(() => new Map(cards.map((c) => [c.repo, c])), [cards]);
  if (measuredGenRef.current !== Math.round(cardWidth)) {
    if (measuredGenRef.current > 0) {
      for (const [repo, entry] of measuredRef.current) {
        const card = cardByRepoLocal.get(repo);
        if (!card) continue;
        const estNew = estCardHeightFor(
          { summary: card.summaryCn ?? "", reason: card.reasonCn ?? "" },
          cardWidth,
          chrome,
        );
        if (entry.est > 0 && estNew > 0) {
          entry.h = Math.max(80, (entry.h / entry.est) * estNew);
          entry.est = estNew;
        }
      }
    }
    measuredGenRef.current = Math.round(cardWidth);
  }
  // 列式布局：i%K 轮转入列（近序性：卡 i+1 不会跑到卡 i 上方远处）+ 列内前缀和
  //（测量优先、estCardHeightFor 估算兜底；heightGen bump = 实测回填 ⇒ 前缀重算）。
  const layout = useMemo(() => {
    const colIdx = buildColumnIndex(cards.length, cols);
    const cache = measuredRef.current;
    const prefix = colIdx.map((idxs) => {
      const p = new Array<number>(idxs.length + 1);
      p[0] = 0;
      for (let k = 0; k < idxs.length; k++) {
        const card = cards[idxs[k]];
        const entry = cache.get(card.repo);
        const h =
          entry?.h ??
          estCardHeightFor({ summary: card.summaryCn ?? "", reason: card.reasonCn ?? "" }, cardWidth, chrome);
        p[k + 1] = p[k] + h + rowGap;
      }
      return p;
    });
    return { colIdx, prefix };
    // measuredRef/heightGen 故意不进 deps：cache 在 ref 里，heightGen 变化即重算（见下）。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cards, cols, cardWidth, chrome, rowGap, heightGen]);
  const listKey = `${channel ?? ""}:${cards[0]?.repo ?? ""}:${cards.length}:${cols}:${rowGap}:${Math.round(cardWidth)}`;
  const [winKey, setWinKey] = useState(listKey);
  const initWin = () =>
    layout.prefix.map((p) =>
      columnWindowFromPrefix(p, 0, typeof window !== "undefined" ? window.innerHeight : 900),
    );
  const [win, setWin] = useState<ColumnWindow[]>(initWin);
  if (winKey !== listKey) {
    // 数据/频道/列数/卡宽变了：窗口按新布局重置（滚动位置由调用方复位）。
    setWinKey(listKey);
    setWin(initWin());
  }
  // 滚动/resize → 每列对前缀和二分出窗口（overscan ≈3 屏）。
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const root = nearestScrollRoot(el);
    const update = () => {
      const wrap = wrapRef.current;
      if (!wrap) return;
      const { listTop, viewportHeight } = viewportOf(wrap, root);
      const viewTop = -listTop;
      const next = layout.prefix.map((p) => columnWindowFromPrefix(p, viewTop, viewTop + viewportHeight));
      setWin((prev) => (sameColWindows(prev, next) ? prev : next));
    };
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        update();
      });
    };
    update();
    const scrollTarget: EventTarget = root instanceof Window ? window : root;
    scrollTarget.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      scrollTarget.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [layout, listKey]);
  // ── 实测回填 + 滚动锚定（绘制前完成，肉眼无跳）────────────────────────────────
  // 每次渲染后读每张在 DOM 的卡的真实盒高；与缓存差 >0.5px 就回填并 bump heightGen。
  // 回填会改列内前缀（尤其视口上方的卡从估算换实测）⇒ 先记「视口顶压住的那张卡」为锚，
  // 下一帧用锚点新旧顶偏移的差值补偿 scrollTop。
  // ⚠ 补偿只服务「同一布局代际内的估算→实测收敛」。代际＝卡宽×列数（measuredGen×cols）：
  //   列数翻转/宽度换档时布局**合法重排**（卡片换列、位置按新算式落位），视口稳定由 FLIP
  //   逐卡补差负责，**不许**再动 scrollTop——否则翻转帧整个视口被平移一次（CI drag 闸
  //   「首卡 top 跳变 26px」的根因，2026-10-01 修：锚点带代际签名，跨代不补偿）。
  const anchorRef = useRef<{ repo: string; top: number; gen: string } | null>(null);
  const layoutGen = `${measuredGenRef.current}x${cols}`;
  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    // ① 补偿上一轮回填造成的位移（仅同代际；跨代际＝翻版重排，跳过）。
    const anchor = anchorRef.current;
    if (anchor) {
      anchorRef.current = null;
      if (anchor.gen === layoutGen) {
        let newTop: number | null = null;
        outer: for (let c = 0; c < layout.colIdx.length; c++) {
          const idxs = layout.colIdx[c];
          for (let k = 0; k < idxs.length; k++) {
            if (cards[idxs[k]].repo === anchor.repo) {
              newTop = layout.prefix[c][k];
              break outer;
            }
          }
        }
        if (newTop !== null) {
          const delta = newTop - anchor.top;
          if (Math.abs(delta) >= 0.5) {
            const root = nearestScrollRoot(wrap);
            if (root instanceof Window) window.scrollBy(0, delta);
            else root.scrollTop += delta;
          }
        }
      }
    }
    // ② 量本帧所有在 DOM 的卡（连同当时的估算值一起存，宽度代际切换时按比例缩放）。
    const els = wrap.querySelectorAll<HTMLElement>(".project-list > .project-col > .card");
    let changed = false;
    for (const el of els) {
      const repo = el.dataset.repo;
      if (!repo) continue;
      const h = el.getBoundingClientRect().height;
      const card = cardByRepoLocal.get(repo);
      const est = card
        ? estCardHeightFor({ summary: card.summaryCn ?? "", reason: card.reasonCn ?? "" }, cardWidth, chrome)
        : h;
      const prev = measuredRef.current.get(repo);
      if (prev === undefined || Math.abs(prev.h - h) > 0.5 || Math.abs(prev.est - est) > 0.5) {
        measuredRef.current.set(repo, { h, est });
        changed = true;
      }
    }
    if (!changed) return;
    // ③ 记锚卡（各列最后一张顶边 ≤ 视口顶的卡里，顶偏移最大者＝最贴近视口顶）再 bump。
    const root = nearestScrollRoot(wrap);
    const { listTop } = viewportOf(wrap, root);
    const viewTop = -listTop;
    let best: { repo: string; top: number; gen: string } | null = null;
    for (let c = 0; c < layout.colIdx.length; c++) {
      const p = layout.prefix[c];
      const n = p.length - 1;
      if (n <= 0) continue;
      let lo = 0;
      let hi = n - 1;
      let pos = 0;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if ((p[mid] ?? 0) <= viewTop) {
          pos = mid;
          lo = mid + 1;
        } else {
          hi = mid - 1;
        }
      }
      const idx = layout.colIdx[c][pos];
      if (idx === undefined) continue;
      const cand = { repo: cards[idx].repo, top: p[pos], gen: layoutGen };
      if (!best || cand.top > best.top) best = cand;
    }
    if (best) anchorRef.current = best;
    setHeightGen((g) => g + 1);
  });
  // 数据换了：清掉不在新数据里的缓存条目（防长会话内存涨）。
  useEffect(() => {
    const keep = new Set(cards.map((c) => c.repo));
    const m = measuredRef.current;
    for (const key of Array.from(m.keys())) if (!keep.has(key)) m.delete(key);
  }, [cards]);

  const visibleWin = layout.colIdx.map((_, c) => win[c] ?? EMPTY_COL_WIN);
  // 窗口内卡的并集（列内切片按列游走，rank 序 = 各列拼起来排序）。
  const visibleIdx: number[] = [];
  layout.colIdx.forEach((idxs, c) => {
    const w = visibleWin[c];
    for (const idx of idxs.slice(w.startIdx, w.endIdx)) visibleIdx.push(idx);
  });
  visibleIdx.sort((a, b) => a - b);

  // 曝光即看过：渲染窗口内的卡上报父组件记 seen（降权依据）。
  // key=窗口位次+频道+首卡：滚动/切频道/数据变化时增量触发，不依赖 onExpose 引用稳定。
  const exposedKey = `${listKey}:${visibleWin.map((w) => `${w.startIdx}:${w.endIdx}`).join("|")}`;
  const onExposeRef = useRef(onExpose);
  onExposeRef.current = onExpose;
  const onNearEndRef = useRef(onNearEnd);
  onNearEndRef.current = onNearEnd;
  useEffect(() => {
    if (!onExposeRef.current || visibleIdx.length === 0) return;
    onExposeRef.current(visibleIdx.map((idx) => cards[idx].repo));
    // visibleIdx 每渲染重算（内容不变时同值），以 exposedKey 为触发键。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exposedKey]);
  useEffect(() => {
    const cb = onNearEndRef.current;
    if (!cb || cards.length === 0) return;
    const nearEnd = layout.colIdx.some((idxs, c) => {
      const w = visibleWin[c];
      return idxs.length > 0 && w.endIdx >= Math.max(0, idxs.length - 2);
    });
    if (nearEnd) cb();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exposedKey]);

  // ── 可视即可取（二十一轮 N6，栗子「点开卡片不能才加载」）────────────────────────
  // 预取清单＝虚拟化渲染窗口（visibleIdx），不需要任何观察器 API（open-regression 锁兼容）。
  // idle 调度保证 boot 关键路径零详情请求（detail 闸 P1 钉「首卡绘制前 0 请求」）；
  // 单片 p50≈1.7KB、首屏 24 卡≈42KB，boot 载荷不变。预取落定后点击可视卡：内存同步命中
  // ⇒ 弹层首帧即完整内容；占位只兜底「预取未及」的竞态路径（detail 闸 P3）。
  // 二十二-1：idle 调度抽成通用通道 useIdleDetailPrefetch——收藏夹/创作者页/热门预览
  // 三处直接 markup 卡面走同一通道补齐覆盖面。
  useIdleDetailPrefetch(visibleIdx.map((idx) => cards[idx].repo));

  return (
    <div ref={wrapRef} className={entering ? "project-window channel-entering" : "project-window"}>
      {/* data-cols：列数分流用**显式属性**（CSS 侧 `[data-cols="1"]` 读它）。
          `--project-cols` 保留：它是 CSS 变量，.project-col 的列宽算式按它取列数，JS 入列也读它。
          十三轮：摘要字号恒定 0.98rem（CSS 字面量），JS 不再写任何形态变量。 */}
      <div className="project-list" data-cols={cols} style={{ "--project-cols": cols } as React.CSSProperties}>
        {layout.colIdx.map((idxs, c) => {
          const w = visibleWin[c];
          return (
            <div className="project-col" key={c}>
              {w.topPad > 0 && (
                <div className="project-window-pad" style={{ height: w.topPad }} aria-hidden="true" />
              )}
              {idxs.slice(w.startIdx, w.endIdx).map((idx) => (
                <ProjectCardMemo
                  key={cards[idx].repo}
                  card={cards[idx]}
                  liked={likedSet.has(cards[idx].repo)}
                  ignored={dislikedSet.has(cards[idx].repo)}
                  onOpen={onOpen}
                  channel={channel}
                  onOpenCreator={onOpenCreator}
                  tagSlots={shape.tagSlots}
                />
              ))}
              {w.bottomPad > 0 && (
                <div className="project-window-pad" style={{ height: w.bottomPad }} aria-hidden="true" />
              )}
            </div>
          );
        })}
      </div>
      {onEndHint && <div className="section-end-hint">{onEndHint}</div>}
    </div>
  );
}
