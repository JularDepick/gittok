/* 我的页入口登记表:侧栏与移动端子视图标签共用。 */
import { Heart, Settings, Star, ThumbsUp, type LucideIcon } from "../../../shared/ui/icons.tsx";

export type MeViewKey = "liked" | "collections" | "following" | "settings";

export interface MeViewDef {
  key: MeViewKey;
  label: string;
  icon: LucideIcon;
}

export const ME_VIEW_DEFS: MeViewDef[] = [
  { key: "liked", label: "喜欢", icon: ThumbsUp },
  { key: "collections", label: "收藏", icon: Star },
  { key: "following", label: "关注", icon: Heart },
  { key: "settings", label: "设置", icon: Settings },
];
