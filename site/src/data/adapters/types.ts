/**
 * 适配层:位于前端展示与 provider 之间,把 provider 兼容格式转换为前端展示模型。
 * 展示层只依赖本接口。
 */

import type { ProjectCard } from "../model/project.ts";
import type { CategoryIndex, ProjectIndex } from "../model/project-data.ts";

export interface SiteAdapter {
  getProjects(): Promise<ProjectCard[]>;
  getFeaturedProjects?(): Promise<ProjectCard[]>;
  getProjectIndex?(): Promise<ProjectIndex>;
  getProjectPage?(page: number): Promise<ProjectCard[]>;
  getCategoryIndex?(): Promise<CategoryIndex>;
  getCategoryPage?(category: string, page: number): Promise<ProjectCard[]>;
  getDetail(repo: string): Promise<string | null>;
}
