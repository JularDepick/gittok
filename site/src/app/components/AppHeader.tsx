/* 顶部栏:品牌、主导航 tab 与移动端频道抽屉开关。 */
import { Menu } from "../../shared/ui/icons.tsx";
import { APP_TABS } from "../navigation.ts";
import type { Tab } from "../types.ts";

interface AppHeaderProps {
  tab: Tab;
  onTabChange: (tab: Tab) => void;
  onOpenDrawer?: () => void;
}

export function AppHeader({ tab, onTabChange, onOpenDrawer }: AppHeaderProps) {
  return (
      <header className="header">
        <div className="header-inner">
          <h1 className="logo">
            <img src="./favicon.svg" alt="" aria-hidden="true" className="logo-image" width={28} height={28} />
            <span className="logo-text">Gittok</span>
          </h1>
          <nav className="tabs">
            {APP_TABS.map(({ key, label, icon: Icon }) => (
              <button key={key} className={`tab${tab === key ? " active" : ""}`} onClick={() => onTabChange(key)}>
                <Icon size={16} />
                {label}
              </button>
            ))}
          </nav>
          {/* 移动端频道抽屉开关(桌面 display:none;搜索路由不提供频道导航) */}
          {onOpenDrawer && (
            <button
              className="drawer-toggle"
              onClick={() => onOpenDrawer()}
              aria-label="打开频道"
              title="频道"
            >
              <Menu size={20} />
            </button>
          )}
        </div>
      </header>
  );
}
