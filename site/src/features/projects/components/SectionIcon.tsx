/* 频道图标:按 SECTIONS 的 icon 字段查表渲染。 */
import { BookOpen, Bot, Flame, Gamepad2, Heart, PartyPopper, Sparkles, TrendingUp, Wrench, type LucideIcon } from "../../../shared/ui/icons.tsx";

export const CHANNEL_ICONS: Record<string, LucideIcon> = {
  sparkles: Sparkles,
  flame: Flame,
  "trending-up": TrendingUp,
  "party-popper": PartyPopper,
  heart: Heart,
  bot: Bot,
  gamepad: Gamepad2,
  wrench: Wrench,
  book: BookOpen,
};

export function SectionIcon({ icon, size = 18 }: { icon: string; size?: number }) {
  const Icon = CHANNEL_ICONS[icon];
  return Icon ? <Icon size={size} /> : null;
}
