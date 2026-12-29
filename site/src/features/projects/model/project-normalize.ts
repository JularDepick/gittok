/* 向后兼容:旧数据缺少 summaryCn/category 等字段时的归一化。 */
import type { ProjectCard } from "../../../data/model/project.ts";

/** AI 强特征前缀（与后端 classifyCategory 一致；用于推荐配额与分类兜底） */
const AI_PREFIXES = [
  "AI基础设施",
  "AI Agent",
  "AI应用",
  "AI搜索",
  "AI写作",
  "RAG",
  "推理引擎",
  "大语言模型",
  "多模态",
  "代码助手",
  "Agent",
  "微调",
  "提示工程",
  "向量数据库",
];

/** 学习资源关键词（学英语/学代码；大模型学习已被 ai 前置判定拿走） */
const LEARNING_RE =
  /awesome|tutorial|learn|course|guide|roadmap|interview|study|educat|english|language|leetcode|algorithms|coding|编程|英语|学习/i;

const AUTHORITATIVE_ORGS = new Set([
  "openai",
  "anthropics",
  "google",
  "google-gemini",
  "google-research",
  "microsoft",
  "meta",
  "facebookresearch",
  "huggingface",
  "nvidia",
  "stabilityai",
  "pytorch",
  "tensorflow",
  "langchain-ai",
  "ollama",
  "vllm-project",
  "ggerganov",
  "QwenLM",
  "deepseek-ai",
  "mistralai",
]);

export function normalizeCard(card: ProjectCard): ProjectCard {
  if (card.reasonCn) {
    card.reasonCn = card.reasonCn.replace(/[①②③④⑤⑥⑦⑧⑨⑩]/g, "");
  }
  if (!card.summaryCn || card.summaryCn.length === 0) {
    if (card.reasonCn) {
      const cleaned = card.reasonCn.replace(/[①②③④⑤⑥⑦⑧⑨⑩]/g, "");
      const match = cleaned.match(/^[^。！？\n]*[。！？]?/);
      card.summaryCn = match ? match[0].trim() : cleaned.slice(0, 40);
    } else {
      card.summaryCn = card.name;
    }
  }
  if (!card.detailCn) card.detailCn = "";
  // 向后兼容：补 aiDims / tags
  if (!card.aiDims || card.aiDims.length === 0) {
    card.aiDims = card.aiDim ? [card.aiDim] : [];
  }
  if (!card.tags) card.tags = [];
  // 动态标签默认值（老数据没有）：momentum 默认空；fromOfficial 按官方组织兜底
  if (!card.momentum) card.momentum = [];
  if (card.fromOfficial === undefined) {
    card.fromOfficial = AUTHORITATIVE_ORGS.has(card.owner) && card.stars >= 500;
  }
  // 固有标签兜底（与后端 classifyCategory 一致：互斥，tool 最宽兜底，全覆盖）
  if (!card.category) {
    const repoLower = card.repo.toLowerCase();
    const descLower = card.desc.toLowerCase();
    const topicsLower = card.topics.map((t) => t.toLowerCase());
    const allText = `${repoLower} ${descLower} ${topicsLower.join(" ")}`;
    const dims = card.aiDims || [];
    if (repoLower.includes("skill") || topicsLower.some((t) => t.includes("skill"))) {
      card.category = "tool";
    } else if (dims.some((d) => d === "非AI-好玩" || d === "游戏" || d === "创意工具")) {
      card.category = "fun";
    } else if (dims.some((d) => AI_PREFIXES.some((p) => d.startsWith(p) || d.includes(p)))) {
      card.category = "ai";
    } else if (LEARNING_RE.test(allText) || topicsLower.includes("awesome")) {
      card.category = "learning";
    } else {
      card.category = "tool";
    }
  }
  // 老数据兼容：旧 category 值映射到新体系（旧项目数据的值域与新类型不重叠，需 cast 判断）
  const legacyCategory = card.category as string;
  if (legacyCategory === "skill") card.category = "tool";
  if (
    legacyCategory === "rising" ||
    legacyCategory === "hot" ||
    legacyCategory === "daily" ||
    legacyCategory === "authoritative"
  ) {
    card.category = "tool";
  }
  return card;
}
