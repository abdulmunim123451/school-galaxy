const CACHE_PREFIX = "school-galaxy-offline-";

export interface OfflineMeta {
  fileId: string;
  title: string;
  sizeBytes: number;
  cachedAt: string;
  url: string;
}

function getUserCacheName(userId: string) {
  return `${CACHE_PREFIX}${userId}`;
}

function getMetaKey(userId: string) {
  return `sg_offline_meta_${userId}`;
}

export function listOfflineMeta(userId: string): OfflineMeta[] {
  if (typeof window === "undefined" || !userId) return [];
  try {
    const raw = localStorage.getItem(getMetaKey(userId));
    return raw ? (JSON.parse(raw) as OfflineMeta[]) : [];
  } catch {
    return [];
  }
}

export async function cacheFileOffline(
  userId: string,
  fileId: string,
  title: string,
  fetchUrl: string,
  fallbackText?: string
): Promise<OfflineMeta> {
  let blob: Blob;
  if (
    fetchUrl.startsWith("http://") ||
    fetchUrl.startsWith("https://") ||
    fetchUrl.startsWith("blob:")
  ) {
    const res = await fetch(fetchUrl);
    if (!res.ok) {
      throw new Error(`Download failed (${res.status})`);
    }
    blob = await res.blob();
  } else {
    blob = new Blob([fallbackText ?? title], { type: "text/plain;charset=utf-8" });
  }

  const cacheUrl = `/__offline/${encodeURIComponent(userId)}/${encodeURIComponent(fileId)}`;
  if (typeof caches !== "undefined") {
    const cache = await caches.open(getUserCacheName(userId));
    await cache.put(
      cacheUrl,
      new Response(blob, {
        headers: {
          "Content-Type": blob.type || "application/octet-stream",
          "Content-Length": String(blob.size),
        },
      })
    );
  }

  const meta: OfflineMeta = {
    fileId,
    title,
    sizeBytes: blob.size,
    cachedAt: new Date().toISOString(),
    url: cacheUrl,
  };

  const existing = listOfflineMeta(userId).filter((m) => m.fileId !== fileId);
  localStorage.setItem(getMetaKey(userId), JSON.stringify([meta, ...existing]));
  return meta;
}

export async function removeOfflineFile(userId: string, fileId: string): Promise<void> {
  const cacheUrl = `/__offline/${encodeURIComponent(userId)}/${encodeURIComponent(fileId)}`;
  if (typeof caches !== "undefined") {
    const cache = await caches.open(getUserCacheName(userId));
    await cache.delete(cacheUrl);
  }
  const next = listOfflineMeta(userId).filter((m) => m.fileId !== fileId);
  localStorage.setItem(getMetaKey(userId), JSON.stringify(next));
}

export async function getOfflineCachedBlobUrl(
  userId: string,
  fileId: string
): Promise<string | null> {
  if (typeof caches === "undefined") return null;
  const cacheUrl = `/__offline/${encodeURIComponent(userId)}/${encodeURIComponent(fileId)}`;
  const cache = await caches.open(getUserCacheName(userId));
  const match = await cache.match(cacheUrl);
  if (!match) return null;
  const blob = await match.blob();
  return URL.createObjectURL(blob);
}

export async function clearUserOfflineCache(userId: string): Promise<void> {
  if (typeof caches !== "undefined") {
    await caches.delete(getUserCacheName(userId));
  }
  if (typeof localStorage !== "undefined") {
    localStorage.removeItem(getMetaKey(userId));
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
