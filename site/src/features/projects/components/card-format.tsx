/* 卡片展示格式化:徽章映射、来源徽章、数字/时间/文案清洗与语言色。 */
import type { ProjectCard as Card } from "../../../data/model/project.ts";
import {
  BookOpen,
  Bookmark,
  Bot,
  Flame,
  Gamepad2,
  Rocket,
  Search,
  TrendingUp,
  Wrench,
  type LucideIcon,
} from "../../../shared/ui/icons.tsx";

export const BADGE_ICONS: Record<string, LucideIcon> = {
  hot: Flame,
  daily: TrendingUp,
  rising: Rocket,
  ai: Bot,
  fun: Gamepad2,
  tool: Wrench,
  learning: BookOpen,
};

/** 徽章文字(badge key → 中文标签) */
export const BADGE_LABELS: Record<string, string> = {
  hot: "热门",
  daily: "每日",
  rising: "新星",
  ai: "AI",
  fun: "创意",
  tool: "工具",
  learning: "资源",
};

/* 数据来源徽章(source → 图标 + 文字)。curated 表示收录来源。 */
export const SOURCE_ICONS: Record<string, LucideIcon> = {
  trending: Flame,
  curated: Bookmark,
  search: Search,
  tier: BookOpen,
};

export const SOURCE_LABELS: Record<string, string> = {
  trending: "热门",
  curated: "收录",
  search: "搜索",
  tier: "全量",
};

function sourceLabel(src: string): string {
  return SOURCE_LABELS[src] ?? src;
}

/** 数据来源徽章(图标 + 文字) */
export function SourceBadge({ src }: { src: string }) {
  const SI = SOURCE_ICONS[src];
  return (
    <span className={`source-badge source-${src}`}>
      {SI && <SI size={12} />}
      {sourceLabel(src)}
    </span>
  );
}

export function formatStars(n: number): string {
  if (n >= 1000) return (n / 1000).toFixed(1) + "k";
  return String(n);
}

function timeAgo(ts: string): string {
  const diff = Date.now() - new Date(ts).getTime();
  const h = Math.floor(diff / 3_600_000);
  if (h < 1) return "刚刚";
  if (h < 24) return `${h}小时前`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}天前`;
  if (d < 365) return `${Math.floor(d / 30)}个月前`;
  return `${Math.floor(d / 365)}年前`;
}

/** 建仓时间显示:优先 createdAt(仓库真实创建时间,追热点语义),旧数据缺失回退 ts */
export function buildAgeText(card: Card): string {
  return timeAgo(card.createdAt ?? card.ts);
}

/** 悬停提示:有建仓时间才显示准确日期 */
export function buildAgeTitle(card: Card): string | undefined {
  return card.createdAt ? `建仓于 ${card.createdAt.slice(0, 10)}` : undefined;
}

/* 清理旧数据中的 ①②③ 序号 */
export function cleanReason(text: string): string {
  return text.replace(/[①②③④⑤⑥⑦⑧⑨⑩]/g, "");
}

export const LANG_COLORS: Record<string, string> = {
  TypeScript: "#3178c6",
  JavaScript: "#f1e05a",
  Python: "#3572A5",
  Go: "#00ADD8",
  Rust: "#dea584",
  Java: "#b07219",
  "C++": "#f34b7d",
  C: "#555555",
  "C#": "#178600",
  Ruby: "#701516",
  Swift: "#F05138",
  Kotlin: "#A97BFF",
  Dart: "#00B4AB",
  Vue: "#41b883",
  HTML: "#e34c26",
  CSS: "#563d7c",
  Shell: "#89e051",
  Jupyter: "#DA5B0B",
  PHP: "#4F5D95",
};
