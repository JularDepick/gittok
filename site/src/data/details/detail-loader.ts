/** 项目详情运行时(浏览器):单卡分片取数与同日缓存。 */

import { loadCachedText, saveCachedText } from "../../shared/cache/idb-text-cache.ts";
import { getAdapter } from "../adapters/index.ts";
import { parseDetailShard } from "./detail-shards.ts";

export { parseDetailShard, withRepoDetail } from "./detail-shards.ts";

/** 会话内存:repo → detailCn(string)|null=确认缺失;undefined=未知。 */
const memory = new Map<string, string | null>();
/** 每 repo 至多一条在飞取数;结算即清。 */
const inflight = new Map<string, Promise<string | null>>();

/** 同步命中检查:string=内容就绪,null=确认缺失,undefined=未知。 */
export function getRepoDetailIfReady(repo: string): string | null | undefined {
  return memory.get(repo);
}

/** 取单卡详情(内容|null=确认缺失)。同 repo 并发合流;网络失败不落内存。 */
export function resolveRepoDetail(repo: string): Promise<string | null> {
  const hit = memory.get(repo);
  if (hit !== undefined) return Promise.resolve(hit);
  const running = inflight.get(repo);
  if (running) return running;
  const request = (async () => {
    try {
      const detail = await fetchRepoDetail(repo);
      memory.set(repo, detail);
      return detail;
    } finally {
      inflight.delete(repo);
    }
  })();
  inflight.set(repo, request);
  return request;
}

/** 预取并发上限:分片很小,限并发避免弱网下互相挤占。 */
const PREFETCH_CONCURRENCY = 6;

/** 批量预取:跳过已在内存/在飞的 repo;失败保持未知,下次重试。 */
export function prefetchRepoDetails(repos: readonly string[]): void {
  const todo = repos.filter((repo) => memory.get(repo) === undefined && !inflight.has(repo));
  let cursor = 0;
  const workers = Array.from({ length: Math.min(PREFETCH_CONCURRENCY, todo.length) }, async () => {
    while (cursor < todo.length) {
      const repo = todo[cursor++];
      await resolveRepoDetail(repo).catch(() => null);
    }
  });
  void Promise.all(workers).catch(() => {
    /* 预取尽力而为,失败不落内存 */
  });
}

async function fetchRepoDetail(repo: string): Promise<string | null> {
  const cached = await loadCachedText(`d:${repo}`);
  if (cached !== null) {
    const detail = parseDetailShard(cached);
    if (detail !== undefined) {
      void revalidateRepoDetail(repo, cached);
      return detail;
    }
  }
  const text = await getAdapter().getDetail(repo);
  if (text === null) return null;
  const detail = parseDetailShard(text);
  if (detail === undefined) {
    console.warn(`[project-details] ${repo} 分片体畸形,视作缺失`);
    return null;
  }
  void saveCachedText(`d:${repo}`, text);
  return detail;
}

/** 后台核对最新分片:有变化只更新缓存与内存。 */
async function revalidateRepoDetail(repo: string, cached: string): Promise<void> {
  try {
    const text = await getAdapter().getDetail(repo);
    if (text === null || text === cached) return;
    void saveCachedText(`d:${repo}`, text);
    const detail = parseDetailShard(text);
    if (detail !== undefined && !inflight.has(repo)) memory.set(repo, detail);
  } catch {
    /* 核对失败静默 */
  }
}
