/** 站点静态数据格式:清单、项目索引、分类索引与分片元数据。 */

export interface ProjectPageMeta {
  file: string;
  count: number;
  bytes: number;
  firstRepo: string | null;
  lastRepo: string | null;
}

export interface ProjectIndex {
  featured: { file: string; count: number };
  pageSize: number;
  pageMaxBytes: number;
  totalCount: number;
  tailCount: number;
  pages: ProjectPageMeta[];
}

export interface CategoryIndexEntry {
  key: string;
  label: string;
  count: number;
  pages: ProjectPageMeta[];
}

export interface CategoryIndex {
  categories: CategoryIndexEntry[];
}

export interface ProjectManifest {
  schemaVersion: number;
  format: string;
  generatedAt: string;
  dataDateText: string;
  source: string;
  counts: {
    projects: number;
    featured: number;
    pages: number;
    categories: number;
    categoryPages: number;
    details: number;
  };
  layout: {
    featured: string;
    projectIndex: string;
    categoryIndex: string;
    stats: string;
    meta: string;
    details: string;
  };
  pageSize: number;
  pageMaxBytes: number;
}
