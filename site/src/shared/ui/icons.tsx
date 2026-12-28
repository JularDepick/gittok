/* 通用图标门面:统一从 lucide-react 引入并 re-export,业务图标映射由各特性模块定义。 */
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Bookmark,
  Bot,
  Check,
  ChevronRight,
  ExternalLink,
  Flame,
  Folder,
  Gamepad2,
  Heart,
  Home,
  Inbox,
  LoaderCircle,
  Menu,
  PartyPopper,
  Rocket,
  Search,
  Settings,
  Sparkles,
  Star,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  TrendingUp,
  User,
  UserMinus,
  UserRound,
  Users,
  Wrench,
  X,
  type LucideIcon,
} from "lucide-react";

export {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Bookmark,
  Bot,
  Check,
  ChevronRight,
  ExternalLink,
  Flame,
  Folder,
  Gamepad2,
  Heart,
  Home,
  Inbox,
  LoaderCircle,
  Menu,
  PartyPopper,
  Rocket,
  Search,
  Settings,
  Sparkles,
  Star,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  TrendingUp,
  User,
  UserMinus,
  UserRound,
  Users,
  Wrench,
  X,
};

export type { LucideIcon };

/* GitTokLogo:accent 渐变(135deg #8B6CC7→#A78BFA)圆角方块 + 白色信号波纹。 */
export function GitTokLogo({ size = 28 }: { size?: number }) {
  return (
    <span className="logo-mark">
      <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="gittok-logo-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#A78BFA" />
            <stop offset="100%" stopColor="#7A5CC0" />
          </linearGradient>
        </defs>
        <path
          d="M13 2.5 L4.5 13.5 H10.5 L8.8 21.5 L19 10.5 H12.8 Z"
          fill="url(#gittok-logo-grad)"
          stroke="url(#gittok-logo-grad)"
          strokeWidth="0.8"
          strokeLinejoin="round"
        />
      </svg>
      <span className="logo-text">Gitok</span>
    </span>
  );
}
