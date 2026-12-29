/**
 * 卡片快照存储(IndexedDB):喜欢与收藏夹的快照属于中大体量数据。
 */

import type { ProjectCard } from "../../data/model/project.ts";
import { GITTOK_STORE_DATA, idbGet, idbPut } from "./idb.ts";

export type SnapshotMap = Record<string, ProjectCard>;
export type CollectionSnapshotMap = Record<string, SnapshotMap>;
export interface SnapshotMaps {
  liked: SnapshotMap;
  collections: CollectionSnapshotMap;
}

const LIKED_SNAPSHOTS_KEY = "gittok:snapshots:liked";
const COLLECTION_SNAPSHOTS_KEY = "gittok:snapshots:collections";
let likedWrite: Promise<boolean> = Promise.resolve(true);
let collectionWrite: Promise<boolean> = Promise.resolve(true);

export async function loadLikedSnapshots(): Promise<SnapshotMap> {
  return (await idbGet<SnapshotMap>(GITTOK_STORE_DATA, LIKED_SNAPSHOTS_KEY)) ?? {};
}

export async function saveLikedSnapshots(snapshots: SnapshotMap): Promise<boolean> {
  likedWrite = likedWrite.then(() => idbPut(GITTOK_STORE_DATA, LIKED_SNAPSHOTS_KEY, snapshots));
  return await likedWrite;
}

export async function loadCollectionSnapshots(): Promise<CollectionSnapshotMap> {
  return (await idbGet<CollectionSnapshotMap>(GITTOK_STORE_DATA, COLLECTION_SNAPSHOTS_KEY)) ?? {};
}

export async function saveCollectionSnapshots(snapshots: CollectionSnapshotMap): Promise<boolean> {
  collectionWrite = collectionWrite.then(() => idbPut(GITTOK_STORE_DATA, COLLECTION_SNAPSHOTS_KEY, snapshots));
  return await collectionWrite;
}

export async function loadAllSnapshots(): Promise<SnapshotMaps> {
  const [liked, collections] = await Promise.all([loadLikedSnapshots(), loadCollectionSnapshots()]);
  return { liked, collections };
}

export async function saveAllSnapshots(snapshots: SnapshotMaps): Promise<boolean> {
  const [likedOk, collectionsOk] = await Promise.all([
    saveLikedSnapshots(snapshots.liked ?? {}),
    saveCollectionSnapshots(snapshots.collections ?? {}),
  ]);
  return likedOk && collectionsOk;
}
