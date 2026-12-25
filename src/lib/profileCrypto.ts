// Web Crypto helpers for local guest profiles and optional salted PIN protection.
// PINs are never stored in plaintext and never compared in plaintext.

export const PIN_ITERATIONS = 120_000;
export const PIN_MIN_LENGTH = 4;
export const PIN_MAX_LENGTH = 8;

const PIN_RE = /^\d{4,8}$/;

export function generateProfileId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `prof_${crypto.randomUUID()}`;
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `prof_${hex}`;
}

export function validatePinFormat(pin: string): string | null {
  const trimmed = pin.trim();
  if (!PIN_RE.test(trimmed)) {
    return 'PIN must be 4 to 8 digits.';
  }
  return null;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function derivePinBytes(pin: string, saltBytes: Uint8Array, iterations: number): Promise<Uint8Array> {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('Secure PIN encryption is not available in this browser context.');
  }
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(pin.trim()),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const saltBuffer = new ArrayBuffer(saltBytes.byteLength);
  new Uint8Array(saltBuffer).set(saltBytes);
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      hash: 'SHA-256',
      salt: saltBuffer,
      iterations,
    },
    keyMaterial,
    256,
  );
  return new Uint8Array(bits);
}

export interface PinHashRecord {
  pinSalt: string;
  pinHash: string;
  pinIterations: number;
}

export async function hashProfilePin(pin: string): Promise<PinHashRecord> {
  const validationError = validatePinFormat(pin);
  if (validationError) {
    throw new Error(validationError);
  }
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const derived = await derivePinBytes(pin, salt, PIN_ITERATIONS);
  return {
    pinSalt: bytesToBase64(salt),
    pinHash: bytesToBase64(derived),
    pinIterations: PIN_ITERATIONS,
  };
}

export async function verifyProfilePin(
  pin: string,
  saltBase64: string,
  expectedHashBase64: string,
  iterations = PIN_ITERATIONS,
): Promise<boolean> {
  const trimmed = pin.trim();
  if (!PIN_RE.test(trimmed) || !saltBase64 || !expectedHashBase64) {
    return false;
  }
  try {
    const saltBytes = base64ToBytes(saltBase64);
    const expectedBytes = base64ToBytes(expectedHashBase64);
    const safeIterations = Number.isInteger(iterations) && iterations >= 10_000 && iterations <= 1_000_000
      ? iterations
      : PIN_ITERATIONS;
    const derived = await derivePinBytes(trimmed, saltBytes, safeIterations);
    return constantTimeEqual(derived, expectedBytes);
  } catch {
    return false;
  }
}

export const PROFILE_AVATAR_COLORS = [
  '#A995D1', // lavender
  '#E7B6C8', // blush
  '#B8CEB2', // sage
  '#E7C87E', // butter
  '#9CB7D9', // sky
  '#D9A79C', // peach
] as const;

export function shortProfileTag(profileId: string): string {
  const clean = profileId.replace(/^prof_/, '');
  return clean.slice(0, 6).toUpperCase();
}
