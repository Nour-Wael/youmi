import type {BootstrapPayload} from '../types/planner.ts';

export interface QueuedMutation {
  id: string;
  url: string;
  method: string;
  body?: string;
  createdAt: number;
}

const CACHE_PREFIX = 'youmi_offline_bootstrap_';
const QUEUE_PREFIX = 'youmi_offline_queue_';
const MAX_QUEUE_ITEMS = 50;

function cacheKey(uid: string): string {
  return `${CACHE_PREFIX}${uid}`;
}

function queueKey(uid: string): string {
  return `${QUEUE_PREFIX}${uid}`;
}

export function saveCachedBootstrap(uid: string, payload: BootstrapPayload): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    window.localStorage.setItem(cacheKey(uid), JSON.stringify(payload));
  } catch {
    // Storage quota exceeded — ignore gracefully without breaking online writes
  }
}

export function loadCachedBootstrap(uid: string): BootstrapPayload | null {
  if (typeof window === 'undefined' || !uid) return null;
  try {
    const raw = window.localStorage.getItem(cacheKey(uid));
    if (!raw) return null;
    return JSON.parse(raw) as BootstrapPayload;
  } catch {
    return null;
  }
}

export function loadOfflineQueue(uid: string): QueuedMutation[] {
  if (typeof window === 'undefined' || !uid) return [];
  try {
    const raw = window.localStorage.getItem(queueKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as QueuedMutation[]) : [];
  } catch {
    return [];
  }
}

function saveOfflineQueue(uid: string, items: QueuedMutation[]): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    window.localStorage.setItem(queueKey(uid), JSON.stringify(items.slice(-MAX_QUEUE_ITEMS)));
    window.dispatchEvent(new CustomEvent('youmi-offline-queue-change', {detail: items.length}));
  } catch {
    // Ignore storage quota errors
  }
}

function isSafeRelativeApiUrl(url: string): boolean {
  return typeof url === 'string' && url.startsWith('/api/') && !url.includes('..') && !url.startsWith('//');
}

export function enqueueOfflineMutation(
  uid: string,
  url: string,
  init: RequestInit,
): boolean {
  if (typeof window === 'undefined' || !uid) return false;
  if (!isSafeRelativeApiUrl(url)) return false;
  const method = (init.method ?? 'GET').toUpperCase();
  if (method === 'GET' || method === 'HEAD') return false;
  // Avoid queuing huge base64 image uploads into localStorage
  if (typeof init.body === 'string' && init.body.length > 500_000) return false;

  const existing = loadOfflineQueue(uid);
  const nextItem: QueuedMutation = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    url,
    method,
    body: typeof init.body === 'string' ? init.body : undefined,
    createdAt: Date.now(),
  };

  // Coalesce repeated PATCH/PUT to the exact same URL (e.g. journal page autosave or preferences)
  const isCoalesceable = method === 'PATCH' || method === 'PUT';
  const updated = isCoalesceable
    ? [...existing.filter((item) => !(item.url === url && item.method === method)), nextItem]
    : [...existing, nextItem];

  saveOfflineQueue(uid, updated);
  return true;
}

export async function flushOfflineQueue(
  uid: string,
  send: (url: string, init: RequestInit) => Promise<Response>,
): Promise<{synced: number; remaining: number}> {
  const items = loadOfflineQueue(uid);
  if (items.length === 0) return {synced: 0, remaining: 0};

  let synced = 0;
  const remaining: QueuedMutation[] = [];

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (!isSafeRelativeApiUrl(item.url)) continue;
    try {
      const res = await send(item.url, {
        method: item.method,
        body: item.body,
      });
      if (res.ok || (res.status >= 400 && res.status < 500 && res.status !== 429 && res.status !== 401)) {
        // Done (or permanently invalid 4xx — drop to avoid stuck infinite queue)
        if (res.ok) synced += 1;
      } else {
        remaining.push(...items.slice(i));
        break;
      }
    } catch {
      // Still offline or network error — stop and retry later
      remaining.push(...items.slice(i));
      break;
    }
  }

  saveOfflineQueue(uid, remaining);
  return {synced, remaining: remaining.length};
}

export function clearOfflineData(uid?: string): void {
  if (typeof window === 'undefined') return;
  try {
    if (uid) {
      window.localStorage.removeItem(cacheKey(uid));
      window.localStorage.removeItem(queueKey(uid));
    } else {
      Object.keys(window.localStorage).forEach((k) => {
        if (k.startsWith(CACHE_PREFIX) || k.startsWith(QUEUE_PREFIX)) {
          window.localStorage.removeItem(k);
        }
      });
    }
    window.dispatchEvent(new CustomEvent('youmi-offline-queue-change', {detail: 0}));
  } catch {
    // Ignore storage errors
  }
}
