/* 移动端底部导航:首页/搜索/我的。 */
import { Home, Search, User } from "../../shared/ui/icons.tsx";
import type { Tab } from "../types.ts";

interface BottomNavProps {
  tab: Tab;
  onTabChange: (tab: Tab) => void;
}

export function BottomNav({ tab, onTabChange }: BottomNavProps) {
  return (
      <nav className="bottom-bar">
        <button className={`bottom-item${tab === "feed" ? " active" : ""}`} onClick={() => onTabChange("feed")}>
          <Home size={18} />
          <span>首页</span>
        </button>
        <button
          className={`bottom-item${tab === "search" ? " active" : ""}`}
          onClick={() => onTabChange("search")}
        >
          <Search size={18} />
          <span>搜索</span>
        </button>
        <button className={`bottom-item${tab === "me" ? " active" : ""}`} onClick={() => onTabChange("me")}>
          <User size={18} />
          <span>我的</span>
        </button>
      </nav>
  );
}
