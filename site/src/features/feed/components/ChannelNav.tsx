/* 频道导航列表:发现组 + 分类组,桌面侧栏与移动端抽屉共用。 */
import type { FeedCard } from "../../../data/model/feed.ts";
import { CATEGORY_SECTIONS, DYNAMIC_SECTIONS } from "../model/channel-axes.ts";
import { SectionIcon } from "./SectionIcon.tsx";

/**
 * 频道导航列表（发现组 + 分类组）：桌面侧栏与移动端抽屉共用。
 * 渲染结构与原侧栏内联版完全一致（side-group-box/side-group/side-item），
 * 避免双份维护漂移。onPick 由调用方决定是否附带额外动作（如关抽屉）。
 */
export function ChannelNav({
  sections,
  activeKey,
  onPick,
}: {
  sections: { key: string; icon: string; title: string; desc: string; cards: FeedCard[] }[];
  activeKey: string;
  onPick: (key: string) => void;
}) {
  return (
    <>
      <div className="side-group-box">
        <div className="side-group">发现</div>
        {DYNAMIC_SECTIONS.filter((s) => s.key === "following" || sections.some((x) => x.key === s.key)).map(
          (s) => (
            <button
              key={s.key}
              className={`side-item${activeKey === s.key ? " active" : ""}`}
              onClick={() => onPick(s.key)}
              aria-label={s.title}
              title={s.title}
            >
              <span className="side-icon">
                <SectionIcon icon={s.icon} size={18} />
              </span>
              <span className="side-text">{s.title}</span>
            </button>
          ),
        )}
      </div>
      <div className="side-group-box">
        <div className="side-group">分类</div>
        {CATEGORY_SECTIONS.filter((s) => sections.some((x) => x.key === s.key)).map((s) => (
          <button
            key={s.key}
            className={`side-item${activeKey === s.key ? " active" : ""}`}
            onClick={() => onPick(s.key)}
            aria-label={s.title}
            title={s.title}
          >
            <span className="side-icon">
              <SectionIcon icon={s.icon} size={18} />
            </span>
            <span className="side-text">{s.title}</span>
          </button>
        ))}
      </div>
    </>
  );
}
