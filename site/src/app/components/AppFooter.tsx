/* 页脚:站点更新时间、仓库与数据来源信息。 */
import { SITE_BUILD_INFO } from "../../shared/build-info.ts";

interface AppFooterProps {
  total: number;
}

export function AppFooter({ total }: AppFooterProps) {
  return (
    <footer className="footer" aria-label="站点信息">
      <span>更新时间：{SITE_BUILD_INFO.updatedAtText}</span>
      <span className="footer-sep" aria-hidden="true">·</span>
      <a href={SITE_BUILD_INFO.repositoryUrl} target="_blank" rel="noopener noreferrer">
        仓库：{SITE_BUILD_INFO.repositoryLabel}
      </a>
      <span className="footer-sep" aria-hidden="true">·</span>
      <span className="footer-source">
        <a href={SITE_BUILD_INFO.dataSourceUrl} target="_blank" rel="noopener noreferrer">
          数据来源：{SITE_BUILD_INFO.dataSourceLabel}
        </a>{" "}
        <span className="footer-count">({total} 个项目)</span>
      </span>
    </footer>
  );
}
