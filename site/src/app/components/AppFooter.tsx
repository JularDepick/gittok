/* 页脚:项目/分区统计与点赞/点踩计数。 */
import { ThumbsDown, ThumbsUp } from "../../shared/ui/icons.tsx";

interface AppFooterProps {
  total: number;
  sectionCount: number;
  likeCount: number;
  dislikeCount: number;
}

export function AppFooter({ total, sectionCount, likeCount, dislikeCount }: AppFooterProps) {
  return (
        <footer className="footer">
          <span>
            {total} 个项目 · {sectionCount} 个分区 ·{" "}
          </span>
          <span>
            <ThumbsUp size={14} className="icon" /> {likeCount} ·{" "}
            <ThumbsDown size={14} className="icon" /> {dislikeCount}
          </span>
        </footer>
  );
}
