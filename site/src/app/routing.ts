/* 哈希路由与查询参数解析:先确定路由,再只读取并校验该路由需要的参数。 */
import { ALL_SECTIONS } from "../features/projects/model/channel-axes.ts";
import { ME_VIEW_DEFS, type MeViewKey } from "../features/me/model/me-views.ts";
import type { Tab } from "./types.ts";

export interface RouteState {
  tab: Tab;
  activeChannel: string;
  meView: MeViewKey;
  searchQuery: string;
}

export const DEFAULT_HOME_TAB = "recommended";
export const DEFAULT_ME_TAB: MeViewKey = "liked";

const HOME_TABS = new Set(ALL_SECTIONS.map((section) => section.key));
const ME_TABS = new Set<string>(ME_VIEW_DEFS.map((view) => view.key));

export function createDefaultRouteState(tab: Tab = "home"): RouteState {
  return { tab, activeChannel: DEFAULT_HOME_TAB, meView: DEFAULT_ME_TAB, searchQuery: "" };
}

/* 从 location 读取路由与查询参数;哈希参数优先,外层搜索参数兜底。 */
export function parseRouteLocation(hash: string, search = ""): RouteState {
  try {
    const raw = hash.startsWith("#") ? hash.slice(1) : hash;
    const queryIndex = raw.indexOf("?");
    const rawPath = queryIndex >= 0 ? raw.slice(0, queryIndex) : raw;
    const hashParams = new URLSearchParams(queryIndex >= 0 ? raw.slice(queryIndex + 1) : "");
    const outerParams = new URLSearchParams(search);
    const param = (name: string): string | null => {
      if (hashParams.has(name)) return hashParams.get(name);
      if (outerParams.has(name)) return outerParams.get(name);
      return null;
    };
    const routeKey = rawPath.replace(/^\/+|\/+$/g, "").toLowerCase();
    if (routeKey === "search") {
      return { ...createDefaultRouteState("search"), searchQuery: param("search") ?? "" };
    }
    if (routeKey === "me") {
      const value = param("tab");
      const meView = value && ME_TABS.has(value) ? (value as MeViewKey) : DEFAULT_ME_TAB;
      return { ...createDefaultRouteState("me"), meView };
    }
    if (routeKey === "" || routeKey === "home") {
      const value = param("tab");
      const activeChannel = value && HOME_TABS.has(value) ? value : DEFAULT_HOME_TAB;
      return { ...createDefaultRouteState("home"), activeChannel };
    }
    /* 未匹配路由回退到首页无参默认态。 */
    return createDefaultRouteState("home");
  } catch {
    return createDefaultRouteState("home");
  }
}

/* 只为当前路由生成需要的查询参数;默认值不写入地址,由无参兜底。 */
export function buildRouteHash(state: RouteState): string {
  const base = state.tab === "home" ? "#/home" : `#/${state.tab}`;
  const params = new URLSearchParams();
  if (state.tab === "home") {
    if (state.activeChannel !== DEFAULT_HOME_TAB) params.set("tab", state.activeChannel);
  } else if (state.tab === "me") {
    if (state.meView !== DEFAULT_ME_TAB) params.set("tab", state.meView);
  } else if (state.searchQuery !== "") {
    params.set("search", state.searchQuery);
  }
  const query = params.toString();
  return query ? `${base}?${query}` : base;
}
