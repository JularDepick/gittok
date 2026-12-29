/* 应用根组件:状态编排与视图组合。 */
import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import type { ProjectCard } from "../data/model/project.ts";
import type { ProjectIndex } from "../data/model/project-data.ts";
import type {
  Collection,
  Feedback,
  InteractionRecord,
  InteractionType,
  Preferences,
  UserState,
} from "../data/model/user.ts";
import { SNAPSHOT_CAP } from "../data/model/user.ts";
import {
  loadCollections,
  loadFeedback,
  loadFollowing,
  loadPreferences,
  saveCollections,
  saveFeedback,
  saveFollowing,
  savePreferences,
} from "../data/user/user-storage.ts";
import { saveInteractions, saveSeen } from "../data/user/user-state.ts";
import { getAdapter } from "../data/adapters/index.ts";
import { loadCachedText, saveCachedText } from "../shared/cache/idb-text-cache.ts";
import { ErrorBoundary } from "../shared/ui/ErrorBoundary.tsx";
import { useTheme } from "../shared/theme/use-theme.ts";
import type { SnapshotMaps } from "../shared/storage/snapshots.ts";
import type { DataDateInfo } from "../shared/data-date.ts";
import { CreatorView } from "../features/creator/components/CreatorView.tsx";
import { DetailOverlay } from "../features/detail/components/DetailOverlay.tsx";
import { useDetailOpen } from "../features/detail/hooks/use-detail-open.ts";
import { useIdleDetailPrefetch } from "../features/detail/hooks/use-idle-detail-prefetch.ts";
import { ProjectListView } from "../features/projects/components/ProjectListView.tsx";
import { useResponsiveCols } from "../features/projects/hooks/use-responsive-cols.ts";
import { applyFilter } from "../features/projects/model/project-filter.ts";
import { isScrollableOverflow } from "../features/projects/model/card-layout.ts";
import { normalizeCard } from "../features/projects/model/project-normalize.ts";
import { buildRecommended, buildChannelSections, getSectionCards, recapped } from "../features/projects/model/channel-sections.ts";
import { CATEGORY_SECTIONS, categoryOfKey } from "../features/projects/model/channel-axes.ts";
import { applyJitter } from "../features/projects/model/project-order.ts";
import { MeView, type MeViewKey } from "../features/me/components/MeView.tsx";
import { useUserBackup } from "../features/me/hooks/use-user-backup.ts";
import { SearchView } from "../features/search/components/SearchView.tsx";
import { weightedSearch } from "../features/search/model/search.ts";
import { AppFooter } from "./components/AppFooter.tsx";
import { AppHeader } from "./components/AppHeader.tsx";
import { BottomNav } from "./components/BottomNav.tsx";
import { ChannelDrawer } from "./components/ChannelDrawer.tsx";
import type { Tab } from "./types.ts";
import {
  buildRouteHash,
  createDefaultRouteState,
  parseRouteLocation,
  type RouteState,
} from "./routing.ts";
import "../styles/main.css";

export default function App({
  initialSnapshots,
  initialUserState,
  dataDateInfo,
}: {
  initialSnapshots?: SnapshotMaps;
  initialUserState?: UserState;
  dataDateInfo: DataDateInfo;
}) {

  const [routeState, setRouteState] = useState<RouteState>(() =>
    typeof window === "undefined"
      ? createDefaultRouteState("home")
      : parseRouteLocation(window.location.hash, window.location.search),
  );
  const routeRef = useRef(routeState);
  routeRef.current = routeState;
  const navigateRoute = useCallback((patch: Partial<RouteState>, options?: { replace?: boolean }) => {
    const next = { ...routeRef.current, ...patch };
    const hash = buildRouteHash(next);
    try {
      const url = `${window.location.pathname}${hash}`;
      if (options?.replace) history.replaceState(null, "", url);
      else history.pushState(null, "", url);
    } catch {
      /* 非浏览器/受限环境不报错,仅状态切换 */
    }
    const resolved = parseRouteLocation(hash);
    routeRef.current = resolved;
    setRouteState(resolved);
  }, []);
  const tab = routeState.tab;
  const meView = routeState.meView;
  const searchQuery = routeState.searchQuery;
  const activeChannel = routeState.activeChannel;
  const [drawerOpen, setDrawerOpen] = useState(false);
  useEffect(() => {
    const labels: Record<Tab, string> = { home: "首页", search: "搜索", me: "我的" };
    document.title = `Gittok · ${labels[tab]}`;
  }, [tab]);
  const { preference: themePreference, resolved: resolvedTheme, setPreference: setThemePreference } = useTheme();
  const [cards, setCards] = useState<ProjectCard[]>([]);
  // ── 冻结式头片（二十二-0，2026-10-07）────────────────────────────────────────
  // featuredProjects＝冷启动先到的 baseline top-256（构建期与运行时同一份排序实现产出）。
  // frozenOrder＝全量到货时安装的「头片冻结序 + 尾部 append」：本会话推荐频道定序就此冻结，
  // 不再随 memo 重算洗牌——硬不变量＝全量到货零已渲染区重排（会话内定序字面保全）。
  // 用户主动改偏好/关注时清空 frozenOrder（回到原重算管线——那是用户动作，不是数据到货热替换）。
  const [featuredProjects, setFeaturedProjects] = useState<ProjectCard[] | null>(null);
  const featuredProjectsRef = useRef<ProjectCard[] | null>(null);
  const [frozenOrder, setFrozenOrder] = useState<ProjectCard[] | null>(null);
  const frozenOrderRef = useRef<ProjectCard[] | null>(null);
  frozenOrderRef.current = frozenOrder;
  const [projectIndex, setProjectIndex] = useState<ProjectIndex | null>(null);
  const projectIndexRef = useRef<ProjectIndex | null>(null);
  const [loadedPageCount, setLoadedPageCount] = useState(0);
  const loadedPageCountRef = useRef(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const loadingMoreRef = useRef(false);
  const [allProjectsLoaded, setAllProjectsLoaded] = useState(false);
  const allProjectsLoadedRef = useRef(false);
  const tailRef = useRef<ProjectCard[]>([]);
  const [categoryProjects, setCategoryProjects] = useState<Record<string, ProjectCard[]>>({});
  const [categoryLoading, setCategoryLoading] = useState<string | null>(null);
  const categoryRequestedRef = useRef<Set<string>>(new Set());
  const [allProjectsRequested, setAllProjectsRequested] = useState(false);
  const requestAllProjects = useCallback(() => setAllProjectsRequested(true), []);
  const cardByRepo = useMemo(() => {
    const map = new Map<string, ProjectCard>();
    for (const c of cards) map.set(c.repo, c);
    return map;
  }, [cards]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback>(() => ({
    ...loadFeedback(),
    likedSnapshots: initialSnapshots?.liked ?? {},
  }));
  // 已点赞集合（供卡片 ❤️ 标记；点赞不重排，仅此集合驱动小图标）
  const likedSet = useMemo(() => new Set(feedback.likes), [feedback.likes]);
  const dislikedSet = useMemo(() => new Set(feedback.dislikes), [feedback.dislikes]);
  // 权重/交互只写本地存储，不触发重渲染（交互零重排核心：点赞/点踩不重算 sections）
  const [preferences, setPreferences] = useState<Preferences>(loadPreferences);
  const prefsRef = useRef(preferences);
  // 首屏三选一引导（个性化 v2.2 L3 显式偏好）：preferredCategory 未设置（首次/未跳过）时显示
  const [showPrefPrompt, setShowPrefPrompt] = useState<boolean>(
    () => preferences.preferredCategory === undefined,
  );
  const pickPreferredCategory = (categoryLabel: string | null) => {
    const next = { ...prefsRef.current, preferredCategory: categoryLabel, lastUpdateTs: new Date().toISOString() };
    prefsRef.current = next;
    savePreferences(next);
    setPreferences(next);
    // 冻结式头片：用户主动改偏好 → 解除冻结（回到原重算管线）。这是用户动作，
    // 不是数据到货热替换，与「全量到货零重排」硬不变量不冲突。
    setFrozenOrder(null);
    setShowPrefPrompt(false);
  };
  const [interactions] = useState<Record<string, InteractionRecord>>(() => initialUserState?.interactions ?? {});
  const interactionsRef = useRef(interactions);
  const [collections, setCollections] = useState<Collection[]>(() =>
    loadCollections().map((col) => ({
      ...col,
      snapshots: initialSnapshots?.collections?.[col.id] ?? {},
    })),
  );
  // 到货时刻冻结序计算用的现行值（ref 渲染期同步，与 prefsRef 同一纪律）
  const collectionsRef = useRef(collections);
  collectionsRef.current = collections;
  // 关注列表（纯前端，localStorage 持久化；只影响关注频道/我的-关注）
  // 2026-09-01 关注解耦：关注集只认本机 localStorage（不再并入 data/following.json，
  // 路人打开关注为空）；2026-09-05：关注频道只认 owner 匹配，旧收录来源已退役
  const [following, setFollowing] = useState<string[]>(loadFollowing);
  const followingSet = useMemo(() => new Set(following), [following]);
  const followingSetRef = useRef(followingSet);
  followingSetRef.current = followingSet;
  const backup = useUserBackup({ feedback, collections, following });
  // 创作者页栈（整页替换式子页面：push 进入更深层级，pop 逐级返回；
  // 栈顶即当前创作者页；pop 到空数组回原 tab 原频道——tab/activeChannel 状态不动）
  const [viewStack, setViewStack] = useState<{ owner: string }[]>([]);
  const currentCreator = viewStack.length > 0 ? viewStack[viewStack.length - 1].owner : null;
  useEffect(() => {
    const onLocationChange = () => {
      const next = parseRouteLocation(window.location.hash, window.location.search);
      routeRef.current = next;
      setRouteState(next);
      setViewStack([]);
      setDrawerOpen(false);
    };
    window.addEventListener("popstate", onLocationChange);
    window.addEventListener("hashchange", onLocationChange);
    return () => {
      window.removeEventListener("popstate", onLocationChange);
      window.removeEventListener("hashchange", onLocationChange);
    };
  }, []);
  const handleTabChange = useCallback(
    (nextTab: Tab) => {
      setViewStack([]);
      setDrawerOpen(false);
      if (routeRef.current.tab === nextTab) return;
      navigateRoute(createDefaultRouteState(nextTab));
    },
    [navigateRoute],
  );
  const [seen] = useState<Record<string, number>>(() => initialUserState?.seen ?? {});
  const seenRef = useRef(seen);
  const { detailCard, detailState, sourceRectRef, sourceElRef, openDetail: handleOpenDetail, closeDetail } =
    useDetailOpen(seenRef);
  const [expandedCols, setExpandedCols] = useState<Record<string, boolean>>({});
  // 二轮 G6：收藏夹展开的卡片网格与主信息流同一条列数反解。多个收藏夹共用同一容器宽
  // （.folder-cards 全宽），列数相同——一个 hook 量「我的页内容区」即可。
  const { cols: folderCols, shape: folderShape, ref: folderColsRef } = useResponsiveCols();

  const appBodyRef = useRef<HTMLDivElement>(null);
  const [channelEnter, setChannelEnter] = useState(false);
  // 会话随机种子：每次打开应用重新生成——同一次会话内各卡相对顺序稳定（滚动不跳变），
  // 刷新/重开后顺序在相关性骨架内重新洗牌（TikTok 式新鲜感，2026-09-05 拍板：刷新不能每次都一模一样）
  const sessionSeedRef = useRef<number>(Math.floor(Math.random() * 2 ** 31));
  // 搜索结果创作者折叠：默认只展开前 4 位，防几十个创作者把项目卡挤没（2026-09-05）
  const [showAllCreators, setShowAllCreators] = useState(false);
  useEffect(() => {
    setShowAllCreators(false);
  }, [searchQuery]);

  /* 追加项目分片:保持已展示推荐序,只把新出现的卡按推荐序补到尾部。 */
  const appendProjects = useCallback((incoming: ProjectCard[]) => {
    const list = (Array.isArray(incoming) ? incoming : []).map(normalizeCard);
    if (list.length === 0) return;
    setCards((prev) => [...prev, ...list]);
    tailRef.current = [...tailRef.current, ...list];
    const featured = featuredProjectsRef.current ?? [];
    const now = Date.now();
    const recommended = applyJitter(
      buildRecommended(
        applyFilter(
          tailRef.current.filter((c) => c.reasonCn && c.reasonCn.length > 0),
          seenRef.current,
          interactionsRef.current,
          collectionsRef.current,
        ),
        prefsRef.current,
        seenRef.current,
        interactionsRef.current,
        followingSetRef.current,
        now,
      ),
      sessionSeedRef.current,
      seenRef.current,
      now,
      0.2,
    );
    const current = frozenOrderRef.current ?? featured;
    const existing = new Set(current.map((c) => c.repo));
    const next = [...current, ...recommended.filter((c) => !existing.has(c.repo))];
    frozenOrderRef.current = next;
    setFrozenOrder(next);
  }, []);

  const requestNextPage = useCallback(async () => {
    const index = projectIndexRef.current;
    if (!index || loadingMoreRef.current || allProjectsLoadedRef.current) return;
    const page = loadedPageCountRef.current;
    if (page >= index.pages.length) {
      allProjectsLoadedRef.current = true;
      setAllProjectsLoaded(true);
      return;
    }
    loadingMoreRef.current = true;
    setLoadingMore(true);
    try {
      const list = (await getAdapter().getProjectPage?.(page)) ?? [];
      loadedPageCountRef.current = page + 1;
      setLoadedPageCount(loadedPageCountRef.current);
      appendProjects(list);
      if (loadedPageCountRef.current >= index.pages.length) {
        allProjectsLoadedRef.current = true;
        setAllProjectsLoaded(true);
      }
    } catch (err: unknown) {
      console.warn("[projects] 加载下一页失败", err instanceof Error ? err.message : err);
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  }, [appendProjects]);

  /* 首屏:同日缓存 + 特色项目 + 项目索引;全量项目仅在需要时加载。 */
  useEffect(() => {
    let cancelled = false;
    let hadCache = false;
    const source = getAdapter();
    const applyFeatured = (data: ProjectCard[]) => {
      if (!Array.isArray(data) || data.length === 0) return;
      const list = data.map(normalizeCard);
      featuredProjectsRef.current = list;
      setFeaturedProjects(list);
      setCards((prev) => (prev.length === 0 ? list : prev));
      if (tailRef.current.length === 0) {
        frozenOrderRef.current = list;
        setFrozenOrder(list);
      }
      setLoading(false);
    };
    (async () => {
      try {
        const cachedFeatured = await loadCachedText("projects:featured");
        if (cancelled) return;
        if (cachedFeatured) {
          try {
            applyFeatured(JSON.parse(cachedFeatured) as ProjectCard[]);
            hadCache = true;
          } catch {
            /* 缓存损坏走网络 */
          }
        }
        const [featured, index] = await Promise.all([
          source.getFeaturedProjects ? source.getFeaturedProjects() : source.getProjects(),
          source.getProjectIndex ? source.getProjectIndex().catch(() => null) : Promise.resolve(null),
        ]);
        if (cancelled) return;
        if (index) {
          projectIndexRef.current = index;
          setProjectIndex(index);
          if (index.pages.length === 0) {
            allProjectsLoadedRef.current = true;
            setAllProjectsLoaded(true);
          }
        }
        applyFeatured(featured);
        if (Array.isArray(featured) && featured.length > 0) {
          void saveCachedText("projects:featured", JSON.stringify(featured));
        }
      } catch (err: unknown) {
        if (cancelled || hadCache) return;
        setError(err instanceof Error ? err.message : String(err));
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  /* 搜索或非推荐频道按需加载全量项目;分类频道走分类索引与分类分片。 */
  useEffect(() => {
    if (!allProjectsRequested) return;
    let cancelled = false;
    (async () => {
      try {
        const list = await getAdapter().getProjects();
        if (cancelled) return;
        const normalized = (Array.isArray(list) ? list : []).map(normalizeCard);
        const featured = featuredProjectsRef.current ?? [];
        const featuredSet = new Set(featured.map((c) => c.repo));
        const tail = normalized.filter((c) => !featuredSet.has(c.repo));
        tailRef.current = tail;
        setCards(normalized);
        const now = Date.now();
        const recommended = applyJitter(
          buildRecommended(
            applyFilter(
              tail.filter((c) => c.reasonCn && c.reasonCn.length > 0),
              seenRef.current,
              interactionsRef.current,
              collectionsRef.current,
            ),
            prefsRef.current,
            seenRef.current,
            interactionsRef.current,
            followingSetRef.current,
            now,
          ),
          sessionSeedRef.current,
          seenRef.current,
          now,
          0.2,
        );
        const next = [...featured, ...recommended.filter((c) => !featuredSet.has(c.repo))];
        frozenOrderRef.current = next;
        setFrozenOrder(next);
        const index = projectIndexRef.current;
        if (index) {
          loadedPageCountRef.current = index.pages.length;
          setLoadedPageCount(index.pages.length);
        }
        allProjectsLoadedRef.current = true;
        setAllProjectsLoaded(true);
        setLoading(false);
      } catch (err: unknown) {
        if (cancelled) return;
        if (!featuredProjectsRef.current) {
          setError(err instanceof Error ? err.message : String(err));
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [allProjectsRequested]);

  useEffect(() => {
    if (tab === "search") requestAllProjects();
    else if (activeChannel !== "recommended" && !categoryOfKey(activeChannel)) requestAllProjects();
  }, [tab, activeChannel, requestAllProjects]);

  useEffect(() => {
    const category = categoryOfKey(activeChannel);
    if (!category || categoryRequestedRef.current.has(category)) return;
    categoryRequestedRef.current.add(category);
    setCategoryLoading(category);
    setCategoryProjects((prev) => ({ ...prev, [category]: [] }));
    (async () => {
      try {
        const index = await getAdapter().getCategoryIndex?.();
        const entry = index?.categories.find((item) => item.key === category);
        if (!entry) throw new Error(`分类索引缺少 ${category}`);
        const pageLists = await Promise.all(
          entry.pages.map((_, page) => getAdapter().getCategoryPage?.(category, page) ?? Promise.resolve([])),
        );
        setCategoryProjects((prev) => ({ ...prev, [category]: pageLists.flat().map(normalizeCard) }));
      } catch (err: unknown) {
        console.warn(`[projects] 加载分类 ${category} 失败`, err instanceof Error ? err.message : err);
        categoryRequestedRef.current.delete(category);
      } finally {
        setCategoryLoading((prev) => (prev === category ? null : prev));
      }
    })();
  }, [activeChannel]);

  const activeCategory = categoryOfKey(activeChannel);
  const featuredOnly = !loading && !error && featuredProjects !== null && loadedPageCount === 0 && !allProjectsLoaded;
  const activeAllLoaded = activeCategory
    ? categoryLoading === null && (categoryProjects[activeCategory]?.length ?? 0) > 0
    : allProjectsLoaded;
  const handleRequestMore = useCallback(() => {
    if (activeCategory) return;
    if (activeChannel === "recommended") void requestNextPage();
    else requestAllProjects();
  }, [activeCategory, activeChannel, requestNextPage, requestAllProjects]);

  // Esc 的关闭已移进 CardDetail（四轮 T8②）：Esc / 点 X / 点遮罩 对用户是同一件事
  // 「关掉它回列表」，三条路径必须走同一条退场，否则会被读成「有的地方卡一下」。
  // 溯源：这里原先那条「ESC 立刻关弹窗，不播反向收回」是 b55bca5 描述「当时没有退场动画」的状态，
  // 不是裁决（该提交同时把 setDetailCard(null) 换成了 closeDetail()）。

  // G-14：键盘逐行刷（A11Y-01：此前全站只有 Escape 一个键能用）
  useEffect(() => {
    if (detailCard) return;
    const STEP: Record<string, number> = {
      ArrowDown: 1,
      ArrowUp: -1,
      PageDown: 3,
      PageUp: -3,
      " ": 1,
    };
    const handler = (e: KeyboardEvent) => {
      const rows = STEP[e.key];
      if (!rows || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      const body = document.querySelector<HTMLElement>(".app-body");
      const scroller =
        body && isScrollableOverflow(getComputedStyle(body).overflowY)
          ? body
          : (document.scrollingElement as HTMLElement | null);
      if (!scroller) return;
      e.preventDefault();
      // 十二轮：卡高自然化后「行高」不再是真源——按滚动口实际高度翻页（PageDown=3 屏、空格=1 屏）。
      scroller.scrollBy({ top: rows * scroller.clientHeight * 0.85, behavior: "auto" });
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [detailCard]);

  // 反馈操作 — 更新标签权重（只写 localStorage + ref，不触发重渲染）
  const updateTagWeights = useCallback(
    (repos: string[], delta: number) => {
      const tw = { ...prefsRef.current.tagWeights };
      for (const repo of repos) {
        const card = cardByRepo.get(repo);
        if (!card) continue;
        for (const tag of card.tags || []) {
          const factor = tag.source === "llm" ? 1.0 : 0.5;
          tw[tag.name] = Math.max(0.01, Math.min(1.0, (tw[tag.name] ?? 0.15) + delta * factor));
        }
      }
      const next = { ...prefsRef.current, tagWeights: tw, lastUpdateTs: new Date().toISOString() };
      prefsRef.current = next;
      savePreferences(next);
    },
    [cardByRepo],
  );

  const handleLike = useCallback(
    (repo: string) => {
      setFeedback((prev) => {
        const likes = prev.likes.includes(repo)
          ? prev.likes.filter((r) => r !== repo)
          : [...prev.likes, repo];
        const dislikes = prev.dislikes.filter((r) => r !== repo);
        // 点赞时留存卡片快照（列表展示不依赖当天数据）；超容量上限则只记 repo 名
        const likedSnapshots = { ...(prev.likedSnapshots ?? {}) };
        if (likes.includes(repo) && !likedSnapshots[repo]) {
          const card = cardByRepo.get(repo) ?? (detailCard?.repo === repo ? detailCard : undefined);
          if (card && Object.keys(likedSnapshots).length < SNAPSHOT_CAP) {
            likedSnapshots[repo] = card;
          }
        }
        const next = { likes, dislikes, likedSnapshots };
        saveFeedback(next);
        return next;
      });
      // 记录交互（只写 localStorage + ref，不触发重渲染/重排）
      interactionsRef.current = {
        ...interactionsRef.current,
        [repo]: { type: "like" as InteractionType, ts: Date.now() },
      };
      saveInteractions(interactionsRef.current);
      // 权重累加（原逻辑保留），排序在下次页面加载/刷新时生效 —— 不触发 sections 重算
      updateTagWeights([repo], 0.03);
    },
    [updateTagWeights, cardByRepo, detailCard],
  );

  const handleDislike = useCallback(
    (repo: string) => {
      let addedDislike = false;
      setFeedback((prev) => {
        const undoing = prev.dislikes.includes(repo);
        const dislikes = undoing ? prev.dislikes.filter((r) => r !== repo) : [...prev.dislikes, repo];
        const likes = prev.likes.filter((r) => r !== repo);
        if (undoing) {
          const ints = { ...interactionsRef.current };
          delete ints[repo];
          interactionsRef.current = ints;
        } else {
          addedDislike = true;
          interactionsRef.current = {
            ...interactionsRef.current,
            [repo]: { type: "dislike" as InteractionType, ts: Date.now() },
          };
        }
        saveInteractions(interactionsRef.current);
        const next = { likes, dislikes, likedSnapshots: prev.likedSnapshots ?? {} };
        saveFeedback(next);
        return next;
      });
      if (addedDislike) updateTagWeights([repo], -0.05);
    },
    [updateTagWeights],
  );

  const handleUpdateCollections = useCallback(
    (newCols: Collection[]) => {
      const prevBookmarked = detailCard ? collections.some((c) => c.repos.includes(detailCard.repo)) : false;
      const newBookmarked = detailCard ? newCols.some((c) => c.repos.includes(detailCard.repo)) : false;
      // 收藏时留存卡片快照（收藏夹展示不依赖当天数据；超容量上限则只记 repo 名）
      let colsWithSnapshots = newCols;
      if (detailCard && !prevBookmarked && newBookmarked) {
        colsWithSnapshots = newCols.map((c) => {
          if (!c.repos.includes(detailCard.repo)) return c;
          const snapshots = { ...(c.snapshots ?? {}) };
          if (!snapshots[detailCard.repo] && Object.keys(snapshots).length < SNAPSHOT_CAP) {
            snapshots[detailCard.repo] = detailCard;
          }
          return { ...c, snapshots };
        });
      }
      setCollections(colsWithSnapshots);
      saveCollections(colsWithSnapshots);
      if (detailCard && newBookmarked !== prevBookmarked) {
        updateTagWeights([detailCard.repo], newBookmarked ? 0.05 : -0.05);
      }
    },
    [collections, detailCard, updateTagWeights],
  );

  // 曝光即看过（2026-09-05）：渲染窗口内的卡记 seen 并持久化（idle 节流）。
  // seen 是不可变 state——本会话流不重排，下次刷新这些卡按新鲜度降权（不排除）。
  const handleExpose = useCallback((repos: string[]) => {
    let changed = false;
    for (const repo of repos) {
      if (!seenRef.current[repo]) {
        seenRef.current[repo] = Date.now();
        changed = true;
      }
    }
    if (!changed) return;
    const persist = () => saveSeen(seenRef.current);
    if (typeof window.requestIdleCallback === "function") {
      window.requestIdleCallback(persist, { timeout: 1500 });
    } else {
      window.setTimeout(persist, 800);
    }
  }, []);

  const handleCreateCollection = useCallback(() => {
    const name = prompt("收藏夹名称：");
    if (!name?.trim()) return;
    const newCol: Collection = {
      id: crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      name: name.trim(),
      repos: [],
      createdAt: new Date().toISOString(),
      isAuto: false,
    };
    setCollections((prev) => {
      const next = [...prev, newCol];
      saveCollections(next);
      return next;
    });
    setExpandedCols((prev) => ({ ...prev, [newCol.id]: true }));
  }, []);

  const handleDeleteCollection = useCallback((colId: string) => {
    if (!confirm("确定删除这个收藏夹？")) return;
    setCollections((prev) => {
      const next = prev.filter((c) => c.id !== colId);
      saveCollections(next);
      return next;
    });
  }, []);

  const handleRemoveFromCollection = useCallback((colId: string, repo: string) => {
    setCollections((prev) => {
      const next = prev.map((c) => {
        if (c.id !== colId) return c;
        const snapshots = c.snapshots ? { ...c.snapshots } : undefined;
        if (snapshots) delete snapshots[repo];
        return { ...c, repos: c.repos.filter((r) => r !== repo), snapshots };
      });
      saveCollections(next);
      return next;
    });
  }, []);

  // 关注/取关（影响关注频道与我的-关注；推荐序里 followBoost 随关注集重算）
  const toggleFollow = useCallback((owner: string) => {
    setFollowing((prev) => {
      const next = prev.includes(owner) ? prev.filter((o) => o !== owner) : [...prev, owner];
      saveFollowing(next);
      return next;
    });
    // 冻结式头片：关注影响推荐序（followBoost）→ 用户动作解除冻结，与改偏好同理
    setFrozenOrder(null);
  }, []);

  const openCreator = useCallback(
    (owner: string) => {
      // 关详情弹窗（overlay 与页面栈独立；从弹窗进入创作者页时先收起弹窗）
      closeDetail();
      // push：创作者页内点其他 owner 会叠第二层，返回逐级回退
      setViewStack((prev) => [...prev, { owner }]);
      appBodyRef.current?.scrollTo(0, 0);
    },
    [closeDetail],
  );

  const closeCreator = useCallback(() => {
    setViewStack((prev) => prev.slice(0, -1));
  }, []);

  // 历史数据迁移：项目数据加载完成后——
  // 1) 为旧的 likes/收藏（只有 repo 名）补快照：repo 还在当天数据里的自动补上
  // 2) 不自动删除找不到快照的喜欢/收藏记录,避免数据源暂时缺失时丢失用户数据
  useEffect(() => {
    if (cards.length === 0) return;
    setFeedback((prev) => {
      let changed = false;
      const likedSnapshots = { ...(prev.likedSnapshots ?? {}) };
      // 1) 补快照
      for (const repo of prev.likes) {
        if (!likedSnapshots[repo] && Object.keys(likedSnapshots).length < SNAPSHOT_CAP) {
          const card = cardByRepo.get(repo);
          if (card) {
            likedSnapshots[repo] = card;
            changed = true;
          }
        }
      }
      if (!changed) return prev;
      const next = { ...prev, likedSnapshots };
      saveFeedback(next);
      return next;
    });
    setCollections((prev) => {
      let changed = false;
      const next = prev.map((col) => {
        const snapshots = { ...(col.snapshots ?? {}) };
        // 1) 补快照
        for (const repo of col.repos) {
          if (!snapshots[repo] && Object.keys(snapshots).length < SNAPSHOT_CAP) {
            const card = cardByRepo.get(repo);
            if (card) {
              snapshots[repo] = card;
              changed = true;
            }
          }
        }
        return { ...col, snapshots };
      });
      if (!changed) return prev;
      saveCollections(next);
      return next;
    });
  }, [cardByRepo]);

  // 过滤不感兴趣 + 过滤无中文描述的卡片 + 内容淘汰
  const visibleCards = useMemo(() => {
    const withContent = cards.filter((c) => c.reasonCn && c.reasonCn.length > 0);
    if (tab === "search") return withContent;
    return applyFilter(withContent, seen, interactions, collections);
  }, [cards, tab, seen, interactions, collections]);

  const sections = useMemo(
    () =>
      buildChannelSections({
        visibleCards,
        featuredProjects,
        cards,
        frozenOrder,
        preferences,
        seen,
        interactions,
        followingSet,
        collections,
        seed: sessionSeedRef.current,
        now: Date.now(),
      }),
    [visibleCards, preferences, seen, interactions, followingSet, frozenOrder, featuredProjects, cards, collections],
  );

  // 当前频道内容（单频道独立渲染；点踩消失的卡不再渲染）
  const activeSection = useMemo(() => {
    const category = categoryOfKey(activeChannel);
    if (category) {
      const def = CATEGORY_SECTIONS.find((section) => section.key === activeChannel);
      const list = categoryProjects[category];
      if (!def || !list || list.length === 0) return null;
      const now = Date.now();
      const categoryCards = recapped(
        applyJitter(
          getSectionCards(list, activeChannel, followingSet, seen, now, interactions),
          sessionSeedRef.current,
          seen,
          now,
          0.18,
        ),
        activeChannel,
      );
      return { ...def, cards: categoryCards };
    }
    const section = sections.find((item) => item.key === activeChannel);
    if (!section || section.cards.length === 0) return null;
    return section;
  }, [sections, activeChannel, categoryProjects, followingSet, seen, interactions]);

  const activeSectionWithDate = useMemo(() => {
    if (!activeSection || activeSection.key !== "daily") return activeSection;
    const dataDate = dataDateInfo.dataDateText.replace(/\(UTC\)$/, "");
    const title = dataDate ? `每日 ${dataDate}` : activeSection.title;
    return { ...activeSection, title, desc: title };
  }, [activeSection, dataDateInfo.dataDateText]);

  const activeTotalCount = activeCategory
    ? (categoryProjects[activeCategory]?.length ?? 0)
    : activeChannel === "recommended"
      ? (projectIndex?.totalCount ?? activeSection?.cards.length ?? 0)
      : (activeSection?.cards.length ?? 0);

  // 喜欢的卡片（快照优先，其次匹配当天数据；快照缺失且当天数据也没有的——旧记录无法找回）
  const likedCards = useMemo(() => {
    const snapshots = feedback.likedSnapshots ?? {};
    return feedback.likes
      .map((repo) => snapshots[repo] ?? cardByRepo.get(repo))
      .filter((c): c is ProjectCard => !!c);
  }, [feedback.likes, feedback.likedSnapshots, cardByRepo]);

  // 搜索结果（加权 AND：多词必须全命中，repo/name/owner 权重优先；owner 命中进创作者组）
  const { results: searchResults, creators: searchCreators } = useMemo(
    () => weightedSearch(visibleCards, searchQuery),
    [visibleCards, searchQuery],
  );

  // 搜索空状态：推荐搜索词 chips（cards 统计 topics 频率 top 12，去重过滤空）
  const topicChips = useMemo(() => {
    const freq = new Map<string, number>();
    for (const c of cards) {
      for (const t of c.topics ?? []) {
        const k = t.trim();
        if (!k) continue;
        freq.set(k, (freq.get(k) ?? 0) + 1);
      }
    }
    return [...freq.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12)
      .map(([t]) => t);
  }, [cards]);

  // 搜索空状态：热门项目预览（momentum 含 hot，score 降序前 8）
  const hotPreview = useMemo(
    () =>
      cards
        .filter((c) => c.momentum?.includes("hot"))
        .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
        .slice(0, 8),
    [cards],
  );
  // 二轮 G6：热门预览与主信息流同一条列数反解（不再是 CSS auto-fill 的另一套口径）
  const { cols: hotCols, shape: hotShape, ref: hotColsRef } = useResponsiveCols();

  // ── 二十二-1 预取覆盖面（2026-10-07）────────────────────────────────────────
  // 三处「直接 markup」卡面接入通用 idle 预取通道（不可见时传空数组=零请求，
  // detail 闸 P1「预取 ⊆ 可视卡集合」同样约束这些卡面）。
  // ① 搜索空态热门预览（仅搜索 tab 且空 query 时在场上）
  useIdleDetailPrefetch(tab === "search" && !searchQuery ? hotPreview.map((c) => c.repo) : []);
  // ② 收藏夹展开网格（我的-收藏 且夹子展开时在场上）
  const expandedFolderRepos = useMemo(() => {
    if (tab !== "me" || meView !== "collections") return [];
    const out: string[] = [];
    for (const col of collections) {
      if (!(expandedCols[col.id] ?? false)) continue;
      for (const repo of col.repos) {
        // 与渲染口径一致：快照或当天数据里有卡才会上屏，才值得预取
        if (col.snapshots?.[repo] || cardByRepo.has(repo)) out.push(repo);
      }
    }
    return out;
  }, [tab, meView, collections, expandedCols, cardByRepo]);
  useIdleDetailPrefetch(expandedFolderRepos);

  // 创作者页项目列表（栈顶 owner 过滤，score 降序）
  const creatorCards = useMemo(() => {
    if (!currentCreator) return [];
    return cards.filter((c) => c.owner === currentCreator).sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  }, [cards, currentCreator]);

  // 我的-关注：关注的创作者（只认本机 localStorage）；count = TA 的项目数
  // （旧 starCount「TA star 过的库内项目」已随旧收录来源退役移除，2026-09-05）
  const followedCreators = useMemo(() => {
    const ownerCount = new Map<string, number>();
    for (const c of cards) {
      ownerCount.set(c.owner, (ownerCount.get(c.owner) ?? 0) + 1);
    }
    return following
      .map((owner) => ({ owner, count: ownerCount.get(owner) ?? 0 }))
      .sort((a, b) => b.count - a.count);
  }, [following, cards]);

  // 频道切换（侧边栏目的地导航，无取消态）
  const switchChannel = useCallback(
    (key: string) => {
      const current = routeRef.current;
      if (current.tab === "home" && current.activeChannel === key) {
        appBodyRef.current?.scrollTo(0, 0);
        return;
      }
      if (current.tab !== "home" || key !== current.activeChannel) setChannelEnter(true);
      navigateRoute({ tab: "home", activeChannel: key });
      appBodyRef.current?.scrollTo(0, 0);
    },
    [navigateRoute],
  );

  useEffect(() => {
    if (!channelEnter) return;
    const t = window.setTimeout(() => setChannelEnter(false), 400);
    return () => window.clearTimeout(t);
  }, [channelEnter]);

  // 非首页上下文点频道（搜索/Agent/创作者页的常驻侧栏、移动端抽屉）：先回首页再切频道
  const pickChannelGoHome = useCallback(
    (key: string) => {
      setViewStack([]);
      switchChannel(key);
    },
    [switchChannel],
  );

  const selectMeView = useCallback(
    (view: MeViewKey) => {
      if (routeRef.current.tab === "me" && routeRef.current.meView === view) return;
      navigateRoute({ tab: "me", meView: view });
    },
    [navigateRoute],
  );

  const changeSearchQuery = useCallback(
    (value: string) => {
      if (routeRef.current.tab === "search" && routeRef.current.searchQuery === value) return;
      navigateRoute({ tab: "search", searchQuery: value }, { replace: true });
    },
    [navigateRoute],
  );

  const toggleFolder = useCallback((colId: string) => {
    setExpandedCols((prev) => ({ ...prev, [colId]: !prev[colId] }));
  }, []);

  return (
    <div className="app">
      <AppHeader
        tab={tab}
        onTabChange={handleTabChange}
        onOpenDrawer={tab === "search" ? undefined : () => setDrawerOpen(true)}
      />

      <div className="app-body" ref={appBodyRef}>
        {/* N5:主内容区边界——信息流/搜索/创作者页任何渲染崩溃都落进可恢复错误 UI。 */}
        <ErrorBoundary label="主内容区">
          <main className="main main-projects">
            {viewStack.length > 0 && currentCreator ? (
              <CreatorView
                sections={sections}
                activeChannel={activeChannel}
                onPickChannel={pickChannelGoHome}
                owner={currentCreator}
                projects={creatorCards}
                likedSet={likedSet}
                dislikedSet={dislikedSet}
                isFollowing={followingSet.has(currentCreator)}
                onToggleFollow={toggleFollow}
                onOpenDetail={handleOpenDetail}
                onOpenCreator={openCreator}
                onBack={closeCreator}
              />
            ) : (
              <>
                {tab === "home" && (
                  <ProjectListView
                    sections={sections}
                    activeSection={activeSectionWithDate}
                    activeChannel={activeChannel}
                    loading={loading}
                    error={error}
                    featuredOnly={featuredOnly}
                    showPrefPrompt={showPrefPrompt}
                    channelEnter={channelEnter}
                    likedSet={likedSet}
                    dislikedSet={dislikedSet}
                    onPickChannel={switchChannel}
                    onPickPreferredCategory={pickPreferredCategory}
                    onRequestMore={handleRequestMore}
                    loadingMore={loadingMore}
                    allLoaded={activeAllLoaded}
                    channelLoading={activeCategory !== null && categoryLoading === activeCategory}
                    totalCount={activeTotalCount}
                    onOpenDetail={handleOpenDetail}
                    onOpenCreator={openCreator}
                    onExpose={handleExpose}
                  />
                )}
                {tab === "me" && (
                  <MeView
                    meView={meView}
                    onSelectView={selectMeView}
                    likedCount={likedCards.length}
                    likedCards={likedCards}
                    likedSet={likedSet}
                    dislikedSet={dislikedSet}
                    collections={collections}
                    expandedCols={expandedCols}
                    onToggleFolder={toggleFolder}
                    folderCols={folderCols}
                    folderShape={folderShape}
                    folderColsRef={folderColsRef}
                    cardByRepo={cardByRepo}
                    following={following}
                    followedCreators={followedCreators}
                    onOpenDetail={handleOpenDetail}
                    onOpenCreator={openCreator}
                    onToggleFollow={toggleFollow}
                    onDeleteCollection={handleDeleteCollection}
                    onCreateCollection={handleCreateCollection}
                    onRemoveFromCollection={handleRemoveFromCollection}
                    backup={backup}
                    themePreference={themePreference}
                    resolvedTheme={resolvedTheme}
                    onThemeChange={setThemePreference}
                    preferredCategory={preferences.preferredCategory ?? null}
                    onPreferredCategoryChange={pickPreferredCategory}
                  />
                )}
                {tab === "search" && (
                  <SearchView
                    onPickChannel={pickChannelGoHome}
                    query={searchQuery}
                    onQueryChange={changeSearchQuery}
                    featuredOnly={featuredOnly}
                    topicChips={topicChips}
                    hotPreview={hotPreview}
                    hotCols={hotCols}
                    hotShape={hotShape}
                    hotColsRef={hotColsRef}
                    searchResults={searchResults}
                    searchCreators={searchCreators}
                    showAllCreators={showAllCreators}
                    onToggleCreators={() => setShowAllCreators((v) => !v)}
                    likedSet={likedSet}
                    dislikedSet={dislikedSet}
                    onOpenDetail={handleOpenDetail}
                    onOpenCreator={openCreator}
                  />
                )}
              </>
            )}
          </main>
        </ErrorBoundary>

        <AppFooter total={cards.length} />
      </div>

      {tab !== "search" && (
        <ChannelDrawer
          open={drawerOpen}
          sections={sections}
          activeKey={activeChannel}
          onPick={(key) => {
            pickChannelGoHome(key);
            setDrawerOpen(false);
          }}
          onClose={() => setDrawerOpen(false)}
        />
      )}

      <BottomNav tab={tab} onTabChange={handleTabChange} />

      {detailCard && (
        <DetailOverlay
          card={detailCard}
          detailState={detailState}
          liked={feedback.likes.includes(detailCard.repo)}
          disliked={feedback.dislikes.includes(detailCard.repo)}
          collections={collections}
          sourceRect={sourceRectRef.current}
          sourceEl={sourceElRef.current}
          onLike={handleLike}
          onDislike={handleDislike}
          onUpdateCollections={handleUpdateCollections}
          onClose={closeDetail}
          onOpenCreator={openCreator}
        />
      )}
    </div>
  );
}
