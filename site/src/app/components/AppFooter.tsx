/* 页脚:站点更新时间、仓库与数据来源信息。 */
import { useEffect, useState } from "react";
import { SITE_BUILD_INFO } from "../../shared/build-info.ts";

interface AppFooterProps {
  total: number;
}

export function AppFooter({ total }: AppFooterProps) {
  const [narrow, setNarrow] = useState(() =>
    typeof window !== "undefined" && window.matchMedia("(max-width: 768px)").matches,
  );
  useEffect(() => {
    const media = window.matchMedia("(max-width: 768px)");
    const onChange = () => setNarrow(media.matches);
    onChange();
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  const updated = `更新时间: ${SITE_BUILD_INFO.updatedAtText}`;
  const details = (
    <>
      <a href={SITE_BUILD_INFO.repositoryUrl} target="_blank" rel="noopener noreferrer">仓库地址</a> ·{" "}
      <a href={SITE_BUILD_INFO.dataSourceUrl} target="_blank" rel="noopener noreferrer">数据来源</a> · {total}个项目
    </>
  );
  return (
    <footer className="footer" aria-label="站点信息">
      {narrow ? (
        <>
          <p className="footer-line">{updated}</p>
          <p className="footer-line">{details}</p>
        </>
      ) : (
        <p className="footer-line">{updated} · {details}</p>
      )}
    </footer>
  );
}
