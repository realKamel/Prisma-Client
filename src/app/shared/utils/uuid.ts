/**
 * RFC 4122 v4 id.
 *
 * `crypto.randomUUID()` only exists in secure contexts, so it is `undefined`
 * when the app is opened from a phone over plain HTTP (for example
 * `http://192.168.1.5:4200`). `crypto.getRandomValues()` has no such
 * restriction, and `Math.random()` is the last resort for ancient browsers.
 */
export function createUuid(): string {
  const crypto = globalThis.crypto;

  if (typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }

  const bytes = crypto.getRandomValues(new Uint8Array(16));

  // Version 4, variant 1 (RFC 4122).
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');

  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
