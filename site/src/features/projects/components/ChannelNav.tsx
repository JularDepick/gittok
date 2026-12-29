/* 频道导航列表:由运行期 sections 生成,发现组与分类组共用同一份数据。 */
import type { ProjectCard } from "../../../data/model/project.ts";
import { CAT_KEY_PREFIX } from "../model/channel-axes.ts";
import { SectionIcon } from "./SectionIcon.tsx";

export function ChannelNav({
  sections,
  activeKey,
  onPick,
}: {
  sections: { key: string; icon: string; title: string; desc: string; cards: ProjectCard[] }[];
  activeKey: string;
  onPick: (key: string) => void;
}) {
  const discover = sections.filter((s) => !s.key.startsWith(CAT_KEY_PREFIX));
  const categories = sections.filter((s) => s.key.startsWith(CAT_KEY_PREFIX));
  return (
    <>
      <div className="side-group-box">
        <div className="side-group">发现</div>
        {discover.map((s) => (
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
      {categories.length > 0 && (
        <div className="side-group-box">
          <div className="side-group">分类</div>
          {categories.map((s) => (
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
      )}
    </>
  );
}
