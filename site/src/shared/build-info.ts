/** 构建期注入的站点信息。 */

export interface SiteBuildInfo {
  updatedAt: string;
  updatedAtText: string;
  updatedAtDateText: string;
  repositoryUrl: string;
  repositoryLabel: string;
  dataSourceUrl: string;
  dataSourceLabel: string;
}

declare const __SITE_BUILD_INFO__: SiteBuildInfo;

export const SITE_BUILD_INFO: SiteBuildInfo = __SITE_BUILD_INFO__;
