/* 移动端频道抽屉:遮罩 + 抽屉内的频道导航。 */
import { ChannelNav } from "../../features/feed/components/ChannelNav.tsx";
import type { FeedSection } from "../../features/feed/model/feed-sections.ts";

interface ChannelDrawerProps {
  open: boolean;
  sections: FeedSection[];
  activeKey: string;
  onPick: (key: string) => void;
  onClose: () => void;
}

export function ChannelDrawer({ open, sections, activeKey, onPick, onClose }: ChannelDrawerProps) {
  return (
    <>
      {open && <div className="drawer-mask" onClick={onClose} />}
      <div className={`drawer${open ? " open" : ""}`}>
        <ChannelNav sections={sections} activeKey={activeKey} onPick={onPick} />
      </div>
    </>
  );
}
