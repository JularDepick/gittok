/**
 * 增长型用户状态(seen/interactions)的 IndexedDB 持久化与迁移。
 * localStorage 仅作为 IndexedDB 不可用时的降级存储。
 */

import { bakKey, loadSafe, saveDual } from "../../shared/storage/safe-storage.ts";
import { STORAGE_KEYS } from "../../shared/storage/keys.ts";
import { GITTOK_STORE_USER, idbGet, idbPut, idbPutMany, openGittokDb } from "../../shared/storage/idb.ts";
import type { InteractionRecord, UserState } from "../model/user.ts";

export const USER_SEEN_KEY = STORAGE_KEYS.seen;
export const USER_INTERACTIONS_KEY = STORAGE_KEYS.interactions;
const USER_STATE_MIGRATION_KEY = "gittok:user-state-migrated";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function normalizeSeen(value: unknown): Record<string, number> {
  if (!isRecord(value)) return {};
  const out: Record<string, number> = {};
  for (const [repo, ts] of Object.entries(value)) {
    if (typeof ts === "number" && Number.isFinite(ts)) out[repo] = ts;
  }
  return out;
}

export function normalizeInteractions(value: unknown): Record<string, InteractionRecord> {
  if (!isRecord(value)) return {};
  const out: Record<string, InteractionRecord> = {};
  for (const [repo, entry] of Object.entries(value)) {
    if (!isRecord(entry)) continue;
    const type = entry.type;
    const ts = entry.ts;
    if ((type === "like" || type === "dislike" || type === "bookmark") && typeof ts === "number" && Number.isFinite(ts)) {
      out[repo] = { type, ts };
    }
  }
  return out;
}

export function mergeSeen(
  current: Record<string, number>,
  incoming: Record<string, number>,
): Record<string, number> {
  const out = { ...current };
  for (const [repo, ts] of Object.entries(incoming)) {
    if (out[repo] === undefined || ts > out[repo]!) out[repo] = ts;
  }
  return out;
}

export function mergeInteractions(
  current: Record<string, InteractionRecord>,
  incoming: Record<string, InteractionRecord>,
): Record<string, InteractionRecord> {
  const out = { ...current };
  for (const [repo, record] of Object.entries(incoming)) {
    const existing = out[repo];
    if (!existing || record.ts >= existing.ts) out[repo] = record;
  }
  return out;
}

function readLocalValue(key: string): { present: boolean; value: unknown } {
  try {
    if (localStorage.getItem(key) === null) return { present: false, value: undefined };
  } catch {
    return { present: false, value: undefined };
  }
  return { present: true, value: loadSafe<unknown>(key, undefined) };
}

function clearLocalKey(key: string): void {
  try {
    localStorage.removeItem(key);
    localStorage.removeItem(bakKey(key));
  } catch {
    /* localStorage 不可用时忽略 */
  }
}

function clearLocalUserState(): void {
  clearLocalKey(USER_SEEN_KEY);
  clearLocalKey(USER_INTERACTIONS_KEY);
}

function readLocalState(): UserState {
  const seen = readLocalValue(USER_SEEN_KEY);
  const interactions = readLocalValue(USER_INTERACTIONS_KEY);
  return {
    seen: normalizeSeen(seen.value),
    interactions: normalizeInteractions(interactions.value),
  };
}

async function persistSeen(snapshot: Record<string, number>): Promise<boolean> {
  const ok = await idbPut(GITTOK_STORE_USER, USER_SEEN_KEY, snapshot);
  if (ok) clearLocalKey(USER_SEEN_KEY);
  else saveDual(USER_SEEN_KEY, snapshot);
  return ok;
}

async function persistInteractions(snapshot: Record<string, InteractionRecord>): Promise<boolean> {
  const ok = await idbPut(GITTOK_STORE_USER, USER_INTERACTIONS_KEY, snapshot);
  if (ok) clearLocalKey(USER_INTERACTIONS_KEY);
  else saveDual(USER_INTERACTIONS_KEY, snapshot);
  return ok;
}

let seenQueue: Promise<void> = Promise.resolve();
let interactionsQueue: Promise<void> = Promise.resolve();

function enqueueSeen(snapshot: Record<string, number>): Promise<boolean> {
  const run = seenQueue.then(() => persistSeen(snapshot));
  seenQueue = run.then(() => undefined, () => undefined);
  return run;
}

function enqueueInteractions(snapshot: Record<string, InteractionRecord>): Promise<boolean> {
  const run = interactionsQueue.then(() => persistInteractions(snapshot));
  interactionsQueue = run.then(() => undefined, () => undefined);
  return run;
}

/** 读取用户状态:优先 IndexedDB,并完成旧 localStorage 数据的一次性迁移。 */
export async function loadUserState(): Promise<UserState> {
  if (typeof indexedDB === "undefined") return readLocalState();
  const db = await openGittokDb();
  if (!db) return readLocalState();
  const [seenRaw, interactionsRaw, migrated] = await Promise.all([
    idbGet<unknown>(GITTOK_STORE_USER, USER_SEEN_KEY),
    idbGet<unknown>(GITTOK_STORE_USER, USER_INTERACTIONS_KEY),
    idbGet<boolean>(GITTOK_STORE_USER, USER_STATE_MIGRATION_KEY),
  ]);
  const idbSeen = normalizeSeen(seenRaw);
  const idbInteractions = normalizeInteractions(interactionsRaw);
  const localSeen = readLocalValue(USER_SEEN_KEY);
  const localInteractions = readLocalValue(USER_INTERACTIONS_KEY);
  const hasLocal = localSeen.present || localInteractions.present;

  if (hasLocal) {
    const nextSeen = migrated
      ? (localSeen.present ? normalizeSeen(localSeen.value) : idbSeen)
      : mergeSeen(idbSeen, normalizeSeen(localSeen.value));
    const nextInteractions = migrated
      ? (localInteractions.present ? normalizeInteractions(localInteractions.value) : idbInteractions)
      : mergeInteractions(idbInteractions, normalizeInteractions(localInteractions.value));
    const ok = await idbPutMany(GITTOK_STORE_USER, [
      [USER_SEEN_KEY, nextSeen],
      [USER_INTERACTIONS_KEY, nextInteractions],
      [USER_STATE_MIGRATION_KEY, true],
    ]);
    if (ok) clearLocalUserState();
    return { seen: nextSeen, interactions: nextInteractions };
  }

  if (!migrated) {
    await idbPutMany(GITTOK_STORE_USER, [
      [USER_SEEN_KEY, idbSeen],
      [USER_INTERACTIONS_KEY, idbInteractions],
      [USER_STATE_MIGRATION_KEY, true],
    ]);
  }
  return { seen: idbSeen, interactions: idbInteractions };
}

/** 保存已读记录;IndexedDB 不可用时回退到 localStorage。 */
export function saveSeen(values: Record<string, number>): void {
  void enqueueSeen(normalizeSeen(values));
}

/** 保存行为记录;IndexedDB 不可用时回退到 localStorage。 */
export function saveInteractions(values: Record<string, InteractionRecord>): void {
  void enqueueInteractions(normalizeInteractions(values));
}

/** 等待写入完成,供备份恢复等需要确认结果的场景使用。 */
export async function saveSeenAsync(values: Record<string, number>): Promise<boolean> {
  return await enqueueSeen(normalizeSeen(values));
}

export async function saveInteractionsAsync(values: Record<string, InteractionRecord>): Promise<boolean> {
  return await enqueueInteractions(normalizeInteractions(values));
}
