/**
 * provider:适配层接受的数据来源实例。
 * provider 兼容格式:适配层支持的数据格式;当前仅支持 gitok 格式(本站默认格式)。
 */

export type ProviderFormat = "gitok";

export interface Provider {
  /** 数据来源标识,与数据来源登记表中的 id 对应。 */
  id: string;
  /** 该 provider 返回数据所使用的 provider 兼容格式。 */
  format: ProviderFormat;
  /** 原始列表数据(provider 兼容格式)。 */
  getFeed(): Promise<unknown>;
  getHeadFeed?(): Promise<unknown>;
  /** 原始详情分片文本,404 时返回 null。 */
  getDetail(repo: string): Promise<string | null>;
  /** 原始详情表文本。 */
  getDetailCardTable(): Promise<string>;
}

/** 数据来源登记表条目:开发期声明一个可用 provider 及其兼容格式。 */
export interface ProviderEntry {
  id: string;
  name: string;
  format: ProviderFormat;
  create(): Provider;
}
