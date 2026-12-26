import {registerSW} from 'virtual:pwa-register';

export type PWAUpdateCheckStatus =
  | 'idle'
  | 'checking'
  | 'up-to-date'
  | 'update-available'
  | 'offline'
  | 'unsupported'
  | 'error';

export interface PWAUpdateSnapshot {
  needRefresh: boolean;
  offlineReady: boolean;
  isUpdating: boolean;
  isChecking: boolean;
  dismissed: boolean;
  isEditing: boolean;
  hasUnsavedEdits: boolean;
  lastCheckedAt: number | null;
  checkStatus: PWAUpdateCheckStatus;
  errorMessage: string | null;
}

export const PREPARE_UPDATE_EVENT = 'youmi-prepare-update';

interface PrepareUpdateDetail {
  promises: Promise<unknown>[];
}

type Listener = (snapshot: PWAUpdateSnapshot) => void;

const CHECK_INTERVAL_MS = 60 * 60 * 1000; // Gentle hourly check while app stays open
const MIN_AUTO_CHECK_GAP_MS = 30 * 1000; // Avoid hammering network on rapid tab switches
const RELOAD_FALLBACK_MS = 4500; // Fallback for older iOS Home Screen Safari builds

let initialized = false;
let registrationRef: ServiceWorkerRegistration | null = null;
let updateSWFn: ((reloadPage?: boolean) => Promise<void>) | null = null;
let userRequestedReload = false;
let didReload = false;
let lastAutoCheckAt = 0;
let intervalId: number | null = null;
let fallbackTimerId: number | null = null;

// Active editing & unsaved edit locks (never force-update mid-edit)
const editLocks = new Map<string, number>();
const unsavedLocks = new Map<string, number>();

const listeners = new Set<Listener>();

let state: PWAUpdateSnapshot = {
  needRefresh: false,
  offlineReady: false,
  isUpdating: false,
  isChecking: false,
  dismissed: false,
  isEditing: false,
  hasUnsavedEdits: false,
  lastCheckedAt: null,
  checkStatus: 'idle',
  errorMessage: null,
};

function emit() {
  const nextEditing = computeIsEditing();
  const nextUnsaved = unsavedLocks.size > 0;
  state = {
    ...state,
    isEditing: nextEditing,
    hasUnsavedEdits: nextUnsaved,
  };
  listeners.forEach((listener) => listener(state));
}

function setState(patch: Partial<PWAUpdateSnapshot>) {
  state = {...state, ...patch};
  emit();
}

function isFocusedInTextEditor(): boolean {
  if (typeof document === 'undefined') return false;
  const el = document.activeElement as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  if (tag === 'TEXTAREA') return true;
  if (tag === 'INPUT') {
    const input = el as HTMLInputElement;
    const type = (input.type || 'text').toLowerCase();
    return ['text', 'search', 'email', 'url', 'tel', 'number', 'password'].includes(type);
  }
  return el.isContentEditable;
}

function computeIsEditing(): boolean {
  return editLocks.size > 0 || isFocusedInTextEditor();
}

export function getPWAUpdateSnapshot(): PWAUpdateSnapshot {
  return {
    ...state,
    isEditing: computeIsEditing(),
    hasUnsavedEdits: unsavedLocks.size > 0,
  };
}

export function subscribePWAUpdate(listener: Listener): () => void {
  listeners.add(listener);
  listener(getPWAUpdateSnapshot());
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Mark a view/editor as actively open for editing (e.g. Journal Cover Studio,
 * open Scrapbook page, note composer) so updates wait politely until the user
 * chooses to save & apply them.
 */
export function setEditLock(key: string, active: boolean): void {
  const prev = editLocks.has(key);
  if (active) editLocks.set(key, Date.now());
  else editLocks.delete(key);
  if (prev !== active) emit();
}

/**
 * Mark that an editor currently has debounced changes not yet flushed to IndexedDB.
 */
export function setUnsavedEditLock(key: string, dirty: boolean): void {
  const prev = unsavedLocks.has(key);
  if (dirty) unsavedLocks.set(key, Date.now());
  else unsavedLocks.delete(key);
  if (prev !== dirty) emit();
}

export function dismissUpdatePrompt(): void {
  setState({dismissed: true});
}

export function reopenUpdatePrompt(): void {
  if (state.needRefresh) {
    setState({dismissed: false});
  }
}

/**
 * Ask all mounted editors (Journal, Cover Studio, etc.) to flush pending
 * debounced saves immediately before activating a new service worker and reloading.
 * Never clears IndexedDB, localStorage, profiles, or user caches.
 */
export async function flushPendingEditsBeforeUpdate(): Promise<void> {
  if (typeof window === 'undefined') return;
  const detail: PrepareUpdateDetail = {promises: []};
  window.dispatchEvent(new CustomEvent<PrepareUpdateDetail>(PREPARE_UPDATE_EVENT, {detail}));

  if (detail.promises.length > 0) {
    try {
      await Promise.race([
        Promise.allSettled(detail.promises),
        new Promise((resolve) => window.setTimeout(resolve, 2500)),
      ]);
    } catch {
      // Individual editors report save errors; proceed only after settling
    }
  }
  // Small settle window for IndexedDB commit transactions on mobile WebKit/Chromium
  await new Promise((resolve) => window.setTimeout(resolve, 180));
}

function performSafeReload(): void {
  if (typeof window === 'undefined' || didReload) return;
  didReload = true;
  if (fallbackTimerId !== null) {
    window.clearTimeout(fallbackTimerId);
    fallbackTimerId = null;
  }
  window.location.reload();
}

async function runUpdateCheck(manual: boolean): Promise<PWAUpdateCheckStatus> {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return 'unsupported';
  }
  if (!('serviceWorker' in navigator)) {
    setState({checkStatus: 'unsupported', isChecking: false});
    return 'unsupported';
  }
  if (!navigator.onLine) {
    setState({checkStatus: 'offline', isChecking: false});
    return 'offline';
  }

  const now = Date.now();
  if (!manual && now - lastAutoCheckAt < MIN_AUTO_CHECK_GAP_MS) {
    return state.needRefresh ? 'update-available' : state.checkStatus;
  }
  lastAutoCheckAt = now;

  setState({isChecking: true, checkStatus: 'checking', errorMessage: null});

  try {
    const reg = registrationRef ?? (await navigator.serviceWorker.getRegistration());
    if (!reg) {
      setState({isChecking: false, lastCheckedAt: now, checkStatus: 'unsupported'});
      return 'unsupported';
    }
    registrationRef = reg;

    // If a waiting worker already exists, surface the prompt immediately
    if (reg.waiting && navigator.serviceWorker.controller) {
      setState({
        needRefresh: true,
        dismissed: manual ? false : state.dismissed,
        isChecking: false,
        lastCheckedAt: now,
        checkStatus: 'update-available',
      });
      return 'update-available';
    }

    await reg.update();

    // Wait briefly so newly discovered worker can move into waiting on iOS/Android
    if (reg.installing) {
      await new Promise<void>((resolve) => {
        const installing = reg.installing;
        if (!installing) {
          resolve();
          return;
        }
        const timer = window.setTimeout(resolve, 2000);
        installing.addEventListener('statechange', () => {
          if (installing.state === 'installed' || installing.state === 'redundant' || installing.state === 'activated') {
            window.clearTimeout(timer);
            resolve();
          }
        });
      });
    }

    const hasWaiting = Boolean(reg.waiting && navigator.serviceWorker.controller);
    if (hasWaiting || state.needRefresh) {
      setState({
        needRefresh: true,
        dismissed: manual ? false : state.dismissed,
        isChecking: false,
        lastCheckedAt: now,
        checkStatus: 'update-available',
      });
      return 'update-available';
    }

    setState({
      isChecking: false,
      lastCheckedAt: now,
      checkStatus: 'up-to-date',
    });
    return 'up-to-date';
  } catch {
    setState({
      isChecking: false,
      lastCheckedAt: now,
      checkStatus: 'error',
    });
    return 'error';
  }
}

export async function checkForPWAUpdate(manual = true): Promise<PWAUpdateCheckStatus> {
  return runUpdateCheck(manual);
}

/**
 * Safely activates the waiting service worker after flushing all active editor
 * saves, waits for the new worker to take control, and reloads cleanly.
 */
export async function applyPWAUpdate(): Promise<void> {
  if (state.isUpdating || typeof window === 'undefined') return;
  setState({isUpdating: true, errorMessage: null});

  try {
    // 1. Flush pending journal / cover / editor writes to IndexedDB first
    await flushPendingEditsBeforeUpdate();

    // 2. Mark that the user explicitly requested this reload (never force-reload unexpectedly)
    userRequestedReload = true;

    // 3. Fallback timer in case older iOS Safari Home Screen WebKit skips controllerchange
    if (fallbackTimerId !== null) window.clearTimeout(fallbackTimerId);
    fallbackTimerId = window.setTimeout(() => {
      if (userRequestedReload && !didReload) {
        if (!registrationRef?.waiting) {
          performSafeReload();
        } else {
          // Worker still waiting — allow user to retry without getting stuck
          userRequestedReload = false;
          setState({isUpdating: false, errorMessage: 'retry'});
        }
      }
    }, RELOAD_FALLBACK_MS);

    // 4. Ask the waiting service worker to skip waiting via vite-plugin-pwa helper
    if (updateSWFn) {
      await updateSWFn(false);
    }
    // Also send SKIP_WAITING directly if a waiting worker is still present (belt-and-suspenders for iOS/Android)
    const reg = registrationRef ?? (await navigator.serviceWorker.getRegistration());
    if (reg?.waiting) {
      reg.waiting.postMessage({type: 'SKIP_WAITING'});
    } else if (!reg?.installing) {
      // Waiting worker already promoted — reload safely now
      performSafeReload();
    }
  } catch {
    userRequestedReload = false;
    if (fallbackTimerId !== null) {
      window.clearTimeout(fallbackTimerId);
      fallbackTimerId = null;
    }
    setState({isUpdating: false, errorMessage: 'retry'});
  }
}

export function initPWAUpdateManager(): void {
  if (initialized || typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return;
  }
  initialized = true;

  // Listen for the new service worker taking control ONLY after explicit user confirmation
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (userRequestedReload) {
      performSafeReload();
    }
  });

  // Track text-input focus transitions so we politely notice active typing
  const notifyFocusChange = () => emit();
  document.addEventListener('focusin', notifyFocusChange, true);
  document.addEventListener('focusout', notifyFocusChange, true);

  updateSWFn = registerSW({
    immediate: true,
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      registrationRef = registration;

      // Handle a waiting worker already present when reopening an installed PWA
      if (registration.waiting && navigator.serviceWorker.controller) {
        setState({
          needRefresh: true,
          dismissed: false,
          checkStatus: 'update-available',
        });
      }

      // Check shortly after launch (non-blocking)
      window.setTimeout(() => {
        void runUpdateCheck(false);
      }, 3000);

      // Gentle hourly check for long-running sessions / desktop PWAs
      if (intervalId !== null) window.clearInterval(intervalId);
      intervalId = window.setInterval(() => {
        if (document.visibilityState === 'visible') {
          void runUpdateCheck(false);
        }
      }, CHECK_INTERVAL_MS);
    },
    onNeedRefresh() {
      // Never auto-reload: wait politely for user to tap Update Now
      setState({
        needRefresh: true,
        dismissed: false,
        checkStatus: 'update-available',
      });
    },
    onOfflineReady() {
      setState({offlineReady: true});
    },
    onRegisterError() {
      setState({checkStatus: 'error'});
    },
  });

  // Critical for iOS Home Screen & Android PWAs: check for updates when resuming from background
  const onVisibilityOrFocus = () => {
    if (document.visibilityState === 'visible') {
      void runUpdateCheck(false);
    }
  };
  document.addEventListener('visibilitychange', onVisibilityOrFocus);
  window.addEventListener('focus', onVisibilityOrFocus);
  window.addEventListener('online', () => {
    void runUpdateCheck(false);
  });
}
