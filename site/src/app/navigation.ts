/* 应用级导航登记表:顶部与底部主导航共用。 */
import { Home, Search, User, type LucideIcon } from "../shared/ui/icons.tsx";
import type { Tab } from "./types.ts";

export interface AppTabDef {
  key: Tab;
  label: string;
  icon: LucideIcon;
}

export const APP_TABS: AppTabDef[] = [
  { key: "home", label: "首页", icon: Home },
  { key: "search", label: "搜索", icon: Search },
  { key: "me", label: "我的", icon: User },
];
