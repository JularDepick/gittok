/* 页脚:站点更新时间、仓库与数据来源信息。 */
import { SITE_BUILD_INFO } from "../../shared/build-info.ts";

interface AppFooterProps {
  total: number;
}

export function AppFooter({ total }: AppFooterProps) {
  return (
    <footer className="footer" aria-label="站点信息">
      <span className="footer-updated">更新时间: {SITE_BUILD_INFO.updatedAtText}</span>
      <span className="footer-sep footer-updated-sep" aria-hidden="true">·</span>
      <div className="footer-details">
        <a href={SITE_BUILD_INFO.repositoryUrl} target="_blank" rel="noopener noreferrer">仓库地址</a>
        <span className="footer-sep" aria-hidden="true">·</span>
        <a href={SITE_BUILD_INFO.dataSourceUrl} target="_blank" rel="noopener noreferrer">数据来源</a>
        <span className="footer-sep" aria-hidden="true">·</span>
        <span className="footer-count">{total}个项目</span>
      </div>
    </footer>
  );
}
