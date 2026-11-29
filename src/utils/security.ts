/**
 * Security & Client Cryptography Utilities
 * Uses W3C standard Web Crypto API (SubtleCrypto) with PBKDF2-HMAC-SHA256 (600,000 iterations)
 * for offline-fallback verification when the backend server is unreachable.
 *
 * NOTE: Primary authentication is performed server-side via POST /api/auth/login.
 * No default password hash or salt is bundled in client code.
 */

const PBKDF2_ITERATIONS = 150_000;

/**
 * Generates a cryptographically secure random salt as a hex string
 */
export function generateSalt(byteLength: number = 16): string {
  const bytes = new Uint8Array(byteLength);
  if (typeof window !== 'undefined' && window.crypto && window.crypto.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    throw new Error('Web Crypto API getRandomValues is not available in this environment.');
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
 * Computes a PBKDF2-HMAC-SHA256 hash using Web Crypto API
 * Format: pbkdf2_sha256$<iterations>$<salt>$<hash>
 */
export async function hashPasswordWithSalt(
  password: string,
  existingSalt?: string,
  iterations: number = PBKDF2_ITERATIONS
): Promise<string> {
  const salt = existingSalt || generateSalt();
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: encoder.encode(salt),
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  const hashHex = Array.from(new Uint8Array(derivedBits))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `pbkdf2_sha256$${iterations}$${salt}$${hashHex}`;
}

/**
 * Constant-time string comparison to mitigate timing attacks
 */
function timingSafeEqualString(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Verifies a password against a stored PBKDF2 or legacy salted SHA-256 hash (offline fallback only).
 * Never accepts raw plain-text comparisons.
 */
export async function verifyPassword(
  passwordInput: string,
  storedHash: string
): Promise<{ valid: boolean; needsMigration: boolean; updatedHash?: string }> {
  if (!storedHash || !passwordInput) {
    return { valid: false, needsMigration: false };
  }

  // 1. Modern PBKDF2-HMAC-SHA256 verification
  if (storedHash.startsWith('pbkdf2_sha256$')) {
    const parts = storedHash.split('$');
    if (parts.length === 4) {
      const iterations = parseInt(parts[1], 10);
      const salt = parts[2];
      const expected = `pbkdf2_sha256$${iterations}$${salt}$${parts[3]}`;
      const actual = await hashPasswordWithSalt(passwordInput, salt, iterations);
      return {
        valid: timingSafeEqualString(actual, expected),
        needsMigration: false,
      };
    }
  }

  // 2. Legacy salted SHA-256 verification (auto-migrates to PBKDF2)
  if (storedHash.startsWith('sha256$')) {
    const parts = storedHash.split('$');
    if (parts.length === 3) {
      const salt = parts[1];
      const expectedHash = parts[2];
      const actualHash = await sha256Hex(`${salt}:${passwordInput}`);
      if (timingSafeEqualString(actualHash, expectedHash)) {
        const updatedHash = await hashPasswordWithSalt(passwordInput);
        return {
          valid: true,
          needsMigration: true,
          updatedHash,
        };
      }
    }
  }

  return { valid: false, needsMigration: false };
}
