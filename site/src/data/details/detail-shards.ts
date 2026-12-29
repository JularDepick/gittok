/** 详情分片路径、解析与单卡合并纯函数。 */

/** repo 键 → 详情分片相对路径(相对 data/ 目录;两段小写)。 */
export function detailShardPath(repo: string): string {
  const index = repo.indexOf("/");
  const owner = (index === -1 ? repo : repo.slice(0, index)).toLowerCase();
  const name = (index === -1 ? "index" : repo.slice(index + 1)).toLowerCase();
  return `details/${owner}/${name}.json`;
}

/** 解析分片体: string=内容, null=墓碑, undefined=畸形体。 */
export function parseDetailShard(text: string): string | null | undefined {
  try {
    const value = (JSON.parse(text) as { detailCn?: unknown }).detailCn;
    if (typeof value === "string" && value.length > 0) return value;
    if (value === null) return null;
    return undefined;
  } catch {
    return undefined;
  }
}

/** 单卡合并:已有 detailCn 不覆盖,缺失值原样返回。 */
export function withRepoDetail<T extends { repo: string; detailCn?: string }>(
  card: T,
  detailCn: string | null,
): T {
  if (card.detailCn || detailCn === null) return card;
  return { ...card, detailCn };
}
