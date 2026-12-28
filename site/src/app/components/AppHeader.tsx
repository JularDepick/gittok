/* 顶部栏:品牌、主导航 tab 与移动端频道抽屉开关。 */
import { GitTokLogo, Home, Menu, Search, User } from "../../shared/ui/icons.tsx";
import type { Tab } from "../types.ts";

interface AppHeaderProps {
  tab: Tab;
  onTabChange: (tab: Tab) => void;
  onOpenDrawer: () => void;
}

export function AppHeader({ tab, onTabChange, onOpenDrawer }: AppHeaderProps) {
  return (
      <header className="header">
        <div className="header-inner">
          <h1 className="logo">
            <GitTokLogo />
          </h1>
          <nav className="tabs">
            <button className={`tab${tab === "feed" ? " active" : ""}`} onClick={() => onTabChange("feed")}>
              <Home size={16} />
              首页
            </button>
            <button className={`tab${tab === "search" ? " active" : ""}`} onClick={() => onTabChange("search")}>
              <Search size={16} />
              搜索
            </button>
            <button className={`tab${tab === "me" ? " active" : ""}`} onClick={() => onTabChange("me")}>
              <User size={16} />
              我的
            </button>
          </nav>
          {/* 移动端频道抽屉开关（桌面 display:none；桌面 grid 第三列自动落位） */}
          <button
            className="drawer-toggle"
            onClick={() => onOpenDrawer()}
            aria-label="打开频道"
            title="频道"
          >
            <Menu size={20} />
          </button>
        </div>
      </header>
  );
}
