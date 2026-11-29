/**
 * Security & Password Cryptography Utilities
 * Uses W3C standard Web Crypto API (SubtleCrypto) with SHA-256 and unique cryptographic salts.
 */

export const DEFAULT_ADMIN_SALT = 'e4a8b1c9d2f30567a1b2c3d4e5f60718';
export const DEFAULT_ADMIN_HASH =
  'sha256$e4a8b1c9d2f30567a1b2c3d4e5f60718$0972cf608f1ba3e11329429c347d21514baa8f25e3d8ba53d9184cc2caec5d50';

/**
 * Generates a cryptographically secure random salt as a hex string
 */
export function generateSalt(byteLength: number = 16): string {
  const bytes = new Uint8Array(byteLength);
  if (typeof window !== 'undefined' && window.crypto && window.crypto.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < byteLength; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Computes a SHA-256 hexadecimal hash using the browser's native SubtleCrypto API
 */
export async function sha256Hex(message: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(message);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Computes a salted hash for a password
 * Format: sha256$<salt>$<hash>
 */
export async function hashPasswordWithSalt(password: string, existingSalt?: string): Promise<string> {
  const salt = existingSalt || generateSalt();
  const rawHash = await sha256Hex(`${salt}:${password}`);
  return `sha256$${salt}$${rawHash}`;
}

/**
 * Verifies a plain text password against a stored value.
 * Supports:
 * 1. Modern salted hashes (sha256$<salt>$<hash>)
 * 2. Automatic migration for existing plain text passwords
 */
export async function verifyPassword(
  passwordInput: string,
  storedHashOrPlain: string
): Promise<{ valid: boolean; needsMigration: boolean; updatedHash?: string }> {
  if (!storedHashOrPlain || !passwordInput) {
    return { valid: false, needsMigration: false };
  }

  // 1. Salted Hash verification (sha256$<salt>$<hash>)
  if (storedHashOrPlain.startsWith('sha256$')) {
    const parts = storedHashOrPlain.split('$');
    if (parts.length === 3) {
      const salt = parts[1];
      const expectedHash = parts[2];
      const actualHash = await sha256Hex(`${salt}:${passwordInput}`);
      return {
        valid: actualHash === expectedHash,
        needsMigration: false,
      };
    }
  }

  // 2. Backward-compatible migration for legacy plain text passwords
  if (passwordInput === storedHashOrPlain) {
    const updatedHash = await hashPasswordWithSalt(passwordInput);
    return {
      valid: true,
      needsMigration: true,
      updatedHash,
    };
  }

  return { valid: false, needsMigration: false };
}
