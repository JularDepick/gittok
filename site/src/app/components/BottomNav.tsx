/* 移动端底部导航:由应用级导航登记表生成。 */
import { APP_TABS } from "../navigation.ts";
import type { Tab } from "../types.ts";

interface BottomNavProps {
  tab: Tab;
  onTabChange: (tab: Tab) => void;
}

export function BottomNav({ tab, onTabChange }: BottomNavProps) {
  return (
      <nav className="bottom-bar">
        {APP_TABS.map(({ key, label, icon: Icon }) => (
          <button key={key} className={`bottom-item${tab === key ? " active" : ""}`} onClick={() => onTabChange(key)}>
            <Icon size={18} />
            <span>{label}</span>
          </button>
        ))}
      </nav>
  );
}
