/* 项目详情弹层:开合飞行、深度解读槽、点赞/点踩/收藏与创作者入口。 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ProjectCard as Card } from "../../../data/model/project.ts";
import type { Collection } from "../../../data/model/user.ts";
import {
  ExternalLink,
  Star,
  ThumbsDown,
  ThumbsUp,
  TrendingUp,
  UserRound,
  X,
} from "../../../shared/ui/icons.tsx";
import { GithubAvatar } from "../../../shared/ui/GithubAvatar.tsx";
import {
  LANG_COLORS,
  SourceBadge,
  buildAgeText,
  buildAgeTitle,
  cleanReason,
  formatStars,
} from "../../projects/components/card-format.tsx";
import {
  CLOSE_DURATION,
  CLOSE_EASING,
  CLOSE_INPLACE_DURATION,
  closeContainerMotion,
  closeInPlaceMotion,
  closeToCardMotion,
  destBoxFromElement,
  isVisibleOpenMotion,
  liveBoxIfUsable,
  openFromCard,
  playCloseGhostMotion,
  playCloseMotion,
  playOpenMotion,
  type CloseContainerMotion,
} from "../motion/open-motion.ts";
import { DeepReadSlot, type DetailState } from "./DeepReadSlot.tsx";

interface DetailProps {
  card: Card;
  /** 深度解读槽呈现代码（二十轮 N1）：ready=内容在场、pending=占位（解读加载中）、
   *  missing=显式「暂无深度解读」。card.detailCn 在场时恒为 ready（App 侧已保证）。 */
  detailState: DetailState;
  liked: boolean;
  disliked: boolean;
  collections: Collection[];
  sourceRect?: DOMRect | null;
  /** 源卡 DOM 元素（退场要飞回它，且必须**实时**量它的矩形——快照会过期）。 */
  sourceEl?: HTMLElement | null;
  onLike: (repo: string) => void;
  onDislike: (repo: string) => void;
  onUpdateCollections: (collections: Collection[]) => void;
  onClose: () => void;
  onOpenCreator?: (owner: string) => void;
}

export function CardDetail({
  card,
  detailState,
  liked,
  disliked,
  collections,
  sourceRect = null,
  sourceEl = null,
  onLike,
  onDislike,
  onUpdateCollections,
  onClose,
  onOpenCreator,
}: DetailProps) {
  const langColor = LANG_COLORS[card.language] ?? "#666";
  const reason = cleanReason(card.reasonCn);

  const [showPicker, setShowPicker] = useState(false);
  const [newName, setNewName] = useState("");
  const prevLiked = useRef(liked);
  const [likeFlashGen, setLikeFlashGen] = useState(0);

  useEffect(() => {
    if (liked && !prevLiked.current) {
      setLikeFlashGen((n) => n + 1);
    }
    prevLiked.current = liked;
  }, [liked]);

  const overlayRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  // G-14：弹层焦点收拢 + 关闭后归还给来源卡片
  useEffect(() => {
    const panel = panelRef.current;
    const opener = document.activeElement as HTMLElement | null;
    panel?.querySelector<HTMLElement>(".detail-close")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Tab" || !panel) return;
      const items = Array.from(
        panel.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.offsetParent !== null);
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement as HTMLElement | null;
      const outside = !active || !panel.contains(active);
      if (e.shiftKey && (outside || active === first)) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && (outside || active === last)) {
        e.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      opener?.focus?.();
    };
  }, [card.repo]);
  const fromCard = Boolean(sourceRect);
  const reduceMotion =
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /**
   * 退场（四轮 T8②，规格见 detail-open.ts 的「退场」注释块）：
   * 所有「关掉它回到列表」的路径都走这里——先播退场，再真卸 DOM。
   * 为什么不再让关闭瞬时：栗子 09-24 认可「每个元素都有路径」这条判据，而弹层原先没有退场路径
   * （点 X / 点遮罩 / 按 Esc 都是"啪"一下消失）。**只改 dismiss 类关闭**：进创作者页那种
   * 「离开去别处」的关闭仍走瞬时（见 App.tsx 的 openCreator）——那时飞回卡片是谎话。
   * 连点只跑一次（closingRef）；`prefers-reduced-motion` 或环境不支持 WAAPI 时保持瞬时。
   * ⚠ 读当前可见盒必须在 `cancel()` **之前**，否则读到的是布局盒（没有在飞 transform 的位置）。
   */
  const closingRef = useRef(false);
  // ⭐ 十四轮 container-transform：关闭时飞回去的「那一块」是一张**真卡片**（ProjectCard 同源
  // 渲染），从面板矩形布局动画收敛到源卡矩形——末帧像素=卡片像素，交接不再可感知
  //（规格见 detail-open.ts 的 closeContainerMotion 注释；v1~v3 的「缩小的全景+交接」全部退役）。
  const [replicaMotion, setReplicaMotion] = useState<CloseContainerMotion | null>(null);
  const replicaRef = useRef<HTMLDivElement>(null);
  const replicaAnimRef = useRef<Animation | null>(null);
  const requestClose = useCallback(() => {
    const panel = panelRef.current;
    if (closingRef.current) return;
    if (!panel || reduceMotion || typeof panel.animate !== "function") {
      onClose();
      return;
    }
    closingRef.current = true;
    const current = panel.getBoundingClientRect(); // 含可能还在飞的 transform
    const layout = destBoxFromElement(panel); // 无 transform 的布局盒（所有位移都相对它表达）
    const live = liveBoxIfUsable(sourceEl, window.innerWidth, window.innerHeight);
    panel.getAnimations().forEach((a) => a.cancel());
    overlayRef.current?.getAnimations().forEach((a) => a.cancel());
    const cardEl = panel.querySelector(".detail-card");
    panel.classList.add("is-flying");
    cardEl?.classList.add("is-flying");
    if (!live) {
      // 回退案（源卡已被卸载/移出视口）：原地收束——没有可交接的对象，replica 无从落地。
      const inplace = closeInPlaceMotion(current, layout);
      if (!inplace) {
        onClose();
        return;
      }
      const {
        card: anim,
        fade,
        dim,
      } = playCloseMotion(panel, overlayRef.current, inplace, CLOSE_INPLACE_DURATION);
      void anim.finished.then(onClose, onClose);
      void fade.finished.catch(() => {});
      void dim?.finished.catch(() => {});
      return;
    }
    // 主路径：container-transform（十六轮乙路线）。①replica（真卡片）布局一步落在源卡盒、
    // 以 transform 从面板可见盒飞回 identity（零重排）；②面板降级为背景
    // 幽灵（transform 继续收缩 + 全程匀权淡出）；③replica finished ⇒ onClose——同一次
    // 提交里 overlay（含 replica）卸载、源卡摘掉 is-open-source 显形，像素连续。
    const cm = closeContainerMotion(current, live);
    const ghost = closeToCardMotion(current, layout, live);
    if (!cm || !ghost) {
      onClose();
      return;
    }
    setReplicaMotion(cm);
    const { card: gh, fade, dim } = playCloseGhostMotion(panel, overlayRef.current, ghost, CLOSE_DURATION);
    void gh.finished.catch(() => {});
    void fade.finished.catch(() => {});
    void dim?.finished.catch(() => {});
  }, [onClose, reduceMotion, sourceEl]);

  // replica 飞行动画（十六轮乙路线：**只动 transform**——布局一步落在源卡盒、内容只按卡宽
  // 折一次行，动画窗零重排 ⇒ 不再有「字因卡片变化不停移动」；规格见 detail-open.ts）。
  // ⚠ 交给 rAF 起跑：setReplicaMotion 的 commit 里 replica 首帧必须先以 from 变换静态落位
  //（内联 style 即 from 值），下一帧再起 WAAPI——否则首帧直接跳 to（fill:forwards 的 from 不保险）。
  useLayoutEffect(() => {
    if (!replicaMotion || !replicaRef.current) return;
    const el = replicaRef.current;
    // ⭐ 十八轮：副本＝**源卡 DOM 快照克隆**（cloneNode → 剥 is-open-source 隐形态＋根内联
    // style 残留 → replaceChildren），不再人工枚举 props 重渲染——枚举必漏（十七轮探针实锤：
    // 漏 channel/onOpenCreator、ignored 硬编码 false ⇒ 频道徽章/owner 按钮交接后才「闪现」，
    // 复验问题①根因）。源卡本就按卡宽渲染 ⇒ 克隆的 tagSlots/徽章/owner 天然与真卡一致，
    // ε（副本==真卡）由构造保证。必须在 rAF 起跑前同步注入：commit 后首帧绘制即完整卡内容。
    const snap = sourceEl?.cloneNode(true) as HTMLElement | null;
    if (snap) {
      snap.classList.remove("is-open-source");
      snap.removeAttribute("style");
      el.replaceChildren(snap);
    }
    let anim: Animation | null = null;
    const raf = requestAnimationFrame(() => {
      anim = el.animate([{ transform: replicaMotion.from }, { transform: replicaMotion.to }], {
        duration: CLOSE_DURATION,
        easing: CLOSE_EASING,
        fill: "forwards",
      });
      replicaAnimRef.current = anim;
      void anim.finished.then(
        () => {
          // t=1：replica 像素 == 真卡像素。onClose 同一次提交里卸 overlay + 源卡显形
          //（closeDetail 先摘 class 再 setState，同步），交接在像素上不可感知。
          onClose();
        },
        () => {},
      );
    });
    return () => {
      cancelAnimationFrame(raf);
      anim?.cancel();
    };
  }, [replicaMotion, onClose, sourceEl]);

  // Esc ＝「关掉它回列表」，与点 X、点遮罩同一条路径（同一条退场）。
  // 四轮溯源：App.tsx 原先那条「ESC 立刻关弹窗，不播反向收回」的注释是 b55bca5 描述
  // 「当时确实没有退场动画」的状态，不是裁决（那次提交同时把 setDetailCard(null) 换成 closeDetail()）。
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") requestClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [requestClose]);

  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!panel || !sourceRect) return;
    if (reduceMotion || typeof panel.animate !== "function") return;
    // 终态盒读实测布局位。带飞行 transform 再量会把源卡视觉盒当成终点。
    const destRect = destBoxFromElement(panel);
    const motion = openFromCard(
      {
        left: sourceRect.left,
        top: sourceRect.top,
        width: sourceRect.width,
        height: sourceRect.height,
      },
      destRect,
    );
    if (!motion || !isVisibleOpenMotion(motion)) return;

    let cancelled = false;
    const card = panel.querySelector(".detail-card");
    panel.classList.add("is-flying");
    card?.classList.add("is-flying");
    const { card: anim, dim } = playOpenMotion(panel, overlayRef.current, motion);
    const done = () => {
      if (cancelled) return;
      requestAnimationFrame(() => {
        if (cancelled) return;
        panel.classList.remove("is-flying");
        card?.classList.remove("is-flying");
      });
    };
    void anim.finished.then(done, done);
    return () => {
      cancelled = true;
      anim.cancel();
      dim?.cancel();
      panel.style.transform = "";
    };
  }, [sourceRect, reduceMotion]);

  const inCollections = collections.filter((c) => c.repos.includes(card.repo));

  const toggleCollection = (colId: string) => {
    const next = collections.map((c) => {
      if (c.id !== colId) return c;
      const has = c.repos.includes(card.repo);
      return { ...c, repos: has ? c.repos.filter((r) => r !== card.repo) : [...c.repos, card.repo] };
    });
    onUpdateCollections(next);
  };

  const createAndAdd = () => {
    const name = newName.trim();
    if (!name) return;
    const newCol: Collection = {
      id: crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      name,
      repos: [card.repo],
      createdAt: new Date().toISOString(),
      isAuto: false,
    };
    onUpdateCollections([...collections, newCol]);
    setNewName("");
  };

  const content = (
    <>
      {likeFlashGen > 0 && <span key={likeFlashGen} className="like-flash-bar" aria-hidden="true" />}
      <button className="detail-close" onClick={requestClose} aria-label="关闭详情">
        <X size={18} />
      </button>

      <div className="detail-header">
        <GithubAvatar owner={card.owner} size={40} className="detail-avatar" eager />
        <div>
          <div className="detail-repo">
            <span className="repo-owner">{card.owner}</span>
            <span className="repo-sep"> / </span>
            <span className="repo-name">{card.name}</span>
          </div>
          <div className="detail-subtitle">
            <SourceBadge src={card.source} />
            <span title={buildAgeTitle(card)}>建仓 {buildAgeText(card)}</span>
          </div>
        </div>
      </div>

      {card.summaryCn && <p className="detail-summary">{card.summaryCn}</p>}

      {reason && (
        <>
          <div className="detail-label">简要介绍</div>
          <p className="detail-reason">{reason}</p>
        </>
      )}

      <div className="detail-label">深度解读</div>
      <DeepReadSlot text={card.detailCn} state={card.detailCn ? "ready" : detailState} />

      <div className="detail-meta">
        <span className="meta-item stars" title={`${card.stars} stars`}>
          <Star size={14} />
          {formatStars(card.stars)} stars
        </span>
        {card.starGrowth > 0 && (
          <span className="meta-item growth">
            <TrendingUp size={14} />+{card.starGrowth} 今日增长
          </span>
        )}
        {card.language && (
          <span className="meta-item">
            <span className="lang-dot" style={{ background: langColor }} />
            {card.language}
          </span>
        )}
        {(card.aiDim ?? card.aiDims?.[0]) && (
          <span className="dim-badge">{card.aiDim ?? card.aiDims?.[0]}</span>
        )}
      </div>

      {card.topics.length > 0 && (
        <div className="detail-topics">
          {card.topics.map((t) => (
            <span key={t} className="topic-tag">
              {t}
            </span>
          ))}
        </div>
      )}

      <div className="detail-actions">
        <button className={`action-btn like-btn${liked ? " active" : ""}`} onClick={() => onLike(card.repo)}>
          <ThumbsUp size={20} />
        </button>
        <button
          className={`action-btn dislike-btn${disliked ? " active" : ""}`}
          onClick={() => onDislike(card.repo)}
        >
          <ThumbsDown size={20} />
        </button>
        <button
          className={`action-btn bookmark-btn${inCollections.length > 0 ? " active" : ""}`}
          onClick={() => setShowPicker(!showPicker)}
          title={
            inCollections.length > 0 ? `已收藏到 ${inCollections.map((c) => c.name).join("、")}` : "收藏"
          }
        >
          <Star size={20} />
        </button>
        {onOpenCreator && (
          <button
            className="action-btn creator-btn"
            onClick={() => onOpenCreator(card.owner)}
            title={`查看 ${card.owner} 的创作者页`}
          >
            <UserRound size={16} />
            查看创作者
          </button>
        )}
        <a href={card.url} target="_blank" rel="noopener noreferrer" className="action-btn open-btn">
          <ExternalLink size={18} />
          GitHub 主页
        </a>
      </div>

      {/* 收藏夹选择器：居中小模态（遮罩+居中卡片，不再挂在动作条附近乱飘） */}
      {showPicker && (
        <div className="picker-backdrop" onClick={() => setShowPicker(false)}>
          <div className="collection-picker" onClick={(e) => e.stopPropagation()}>
            <div className="picker-header">
              <span>选择收藏夹</span>
              <button className="picker-close" onClick={() => setShowPicker(false)}>
                <X size={16} />
              </button>
            </div>
            <div className="picker-list">
              {collections.length === 0 && <p className="picker-empty">暂无收藏夹，在下方创建</p>}
              {collections.map((col) => {
                const checked = col.repos.includes(card.repo);
                return (
                  <label key={col.id} className="picker-item">
                    <input type="checkbox" checked={checked} onChange={() => toggleCollection(col.id)} />
                    <span className="picker-item-name">{col.name}</span>
                    <span className="picker-item-count">({col.repos.length}个)</span>
                  </label>
                );
              })}
            </div>
            <div className="picker-create">
              <input
                type="text"
                className="picker-input"
                placeholder="新建收藏夹…"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") createAndAdd();
                }}
              />
              <button className="picker-create-btn" onClick={createAndAdd} disabled={!newName.trim()}>
                + 创建
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );

  return (
    <div
      ref={overlayRef}
      className={`detail-overlay${fromCard ? " is-from-card" : ""}`}
      onClick={requestClose}
    >
      <div
        ref={panelRef}
        className={`detail-mover${fromCard ? " is-from-card" : ""}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`detail-card${fromCard ? " is-from-card" : ""}`}
          role="dialog"
          aria-modal="true"
          aria-label={`${card.repo} 详情`}
        >
          {content}
        </div>
      </div>
      {/* ⭐ 十四轮 container-transform＋十六轮乙路线：关闭时飞回卡片的「那一块」＝真卡片 replica。
          ⭐ 十八轮改版：容器内**不**再渲染 ProjectCardMemo（人工枚举 props 必漏——十七轮实锤漏
          channel/onOpenCreator、ignored 硬编码 false，频道徽章交接后才闪现）；改为上面的
          useLayoutEffect 里注入**源卡 DOM 快照克隆**，像素级同源。乙路线机制零改动：
          布局一步落在源卡盒（box=卡位卡宽），飞行只动 transform——动画窗零重排。 */}
      {replicaMotion && (
        <div
          ref={replicaRef}
          className="close-replica"
          style={{
            left: `${replicaMotion.box.left}px`,
            top: `${replicaMotion.box.top}px`,
            width: `${replicaMotion.box.width}px`,
            transform: replicaMotion.from,
          }}
          onClick={(e) => e.stopPropagation()}
          aria-hidden="true"
        />
      )}
    </div>
  );
}
