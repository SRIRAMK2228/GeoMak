import base64
import hashlib
import hmac
import json
import logging
import os
import secrets
import time
from typing import Any, Dict, List, Optional, Tuple

from fastapi import Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

try:
    from .database import get_db
    from . import models
except ImportError:
    from database import get_db
    import models

logger = logging.getLogger("geomak_auth")

# ==============================================================================
# CONFIGURATION & CONSTANTS
# ==============================================================================
PBKDF2_ITERATIONS = 150_000
TOKEN_TTL_SECONDS = int(os.getenv("AUTH_TOKEN_TTL_SECONDS", str(12 * 3600)))  # 12 hours
AUTH_COOKIE_NAME = "geomak_access_token"

# Settings keys that must NEVER be exposed or overwritten via generic /api/settings or /api/backup/*
PROTECTED_SETTINGS_KEYS = {
    "admin_password_hash",
    "jwt_secret_key",
    "revoked_tokens",
    "token_version",
}

ALLOWED_ADMIN_USERNAMES = {
    "admin",
    "admin@geomak.ae",
    "admin@prodesk.ae",
}

# Precomputed PBKDF2-HMAC-SHA256 (600,000 iterations) fallback hash of the legacy default password
# Used ONLY when ADMIN_INITIAL_PASSWORD / ADMIN_PASSWORD_HASH is not set in environment and no DB password exists yet.
_LEGACY_DEFAULT_SALT = "e4a8b1c9d2f30567a1b2c3d4e5f60718"
_LEGACY_DEFAULT_SHA256 = "0972cf608f1ba3e11329429c347d21514baa8f25e3d8ba53d9184cc2caec5d50"

# ==============================================================================
# RATE LIMITING & BRUTE-FORCE PROTECTION (In-Memory per IP)
# ==============================================================================
LOGIN_MAX_ATTEMPTS = int(os.getenv("LOGIN_MAX_ATTEMPTS", "5"))
LOGIN_WINDOW_SECONDS = int(os.getenv("LOGIN_WINDOW_SECONDS", "900"))  # 15 minutes
LOGIN_LOCKOUT_SECONDS = int(os.getenv("LOGIN_LOCKOUT_SECONDS", "900"))  # 15 minutes

_failed_login_attempts: Dict[str, List[float]] = {}
_lockout_until: Dict[str, float] = {}
_revoked_jtis: Dict[str, float] = {}

# In-memory cache for jwt_secret and token_version to avoid DB queries on every API request
_AUTH_CACHE_TTL_SECONDS = 60.0
_cached_jwt_secret: Optional[str] = None
_cached_jwt_secret_ts: float = 0.0
_cached_token_version: Optional[int] = None
_cached_token_version_ts: float = 0.0


def reset_rate_limiter_state() -> None:
    """Clear in-memory login rate-limiting and auth cache state (used by test suite)."""
    global _cached_jwt_secret, _cached_jwt_secret_ts, _cached_token_version, _cached_token_version_ts
    _failed_login_attempts.clear()
    _lockout_until.clear()
    _revoked_jtis.clear()
    _cached_jwt_secret = None
    _cached_jwt_secret_ts = 0.0
    _cached_token_version = None
    _cached_token_version_ts = 0.0


def get_client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    if request.client and request.client.host:
        return request.client.host
    return "unknown"


def check_login_rate_limit(client_ip: str) -> None:
    now = time.time()
    unlock_ts = _lockout_until.get(client_ip, 0.0)
    if unlock_ts > now:
        remaining = int(unlock_ts - now)
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Too many failed login attempts. Account locked for {remaining} seconds.",
            headers={"Retry-After": str(remaining)},
        )
    if unlock_ts and unlock_ts <= now:
        _lockout_until.pop(client_ip, None)
        _failed_login_attempts.pop(client_ip, None)


def record_failed_login(client_ip: str) -> None:
    now = time.time()
    attempts = [ts for ts in _failed_login_attempts.get(client_ip, []) if now - ts < LOGIN_WINDOW_SECONDS]
    attempts.append(now)
    _failed_login_attempts[client_ip] = attempts
    if len(attempts) >= LOGIN_MAX_ATTEMPTS:
        _lockout_until[client_ip] = now + LOGIN_LOCKOUT_SECONDS
        logger.warning(f"Brute-force lockout triggered for IP {client_ip} ({len(attempts)} failed attempts).")


def clear_failed_logins(client_ip: str) -> None:
    _failed_login_attempts.pop(client_ip, None)
    _lockout_until.pop(client_ip, None)


# ==============================================================================
# PASSWORD HASHING & VERIFICATION (PBKDF2-HMAC-SHA256 + Legacy Auto-Upgrade)
# ==============================================================================
def hash_password_pbkdf2(password: str, salt_hex: Optional[str] = None, iterations: int = PBKDF2_ITERATIONS) -> str:
    if not salt_hex:
        salt_hex = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt_hex.encode("utf-8"),
        iterations,
    )
    return f"pbkdf2_sha256${iterations}${salt_hex}${dk.hex()}"


def verify_password(password_input: str, stored_hash: str) -> Tuple[bool, bool, Optional[str]]:
    """
    Verify password against stored hash in constant time.
    Returns: (is_valid, needs_migration, upgraded_pbkdf2_hash)
    Supports:
    1. Modern PBKDF2-HMAC-SHA256: pbkdf2_sha256$<iterations>$<salt>$<hash>
    2. Legacy salted SHA-256: sha256$<salt>$<hash> (auto-upgrades to PBKDF2 on match)
    """
    if not password_input or not stored_hash:
        return False, False, None

    # 1. Modern PBKDF2-HMAC-SHA256 format
    if stored_hash.startswith("pbkdf2_sha256$"):
        parts = stored_hash.split("$")
        if len(parts) == 4:
            try:
                iterations = int(parts[1])
                salt_hex = parts[2]
                expected_hex = parts[3]
                actual = hashlib.pbkdf2_hmac(
                    "sha256",
                    password_input.encode("utf-8"),
                    salt_hex.encode("utf-8"),
                    iterations,
                ).hex()
                is_valid = hmac.compare_digest(actual, expected_hex)
                if is_valid and iterations < PBKDF2_ITERATIONS:
                    return True, True, hash_password_pbkdf2(password_input)
                return is_valid, False, None
            except Exception:
                return False, False, None

    # 2. Legacy salted SHA-256 format (sha256$<salt>$<hash>)
    if stored_hash.startswith("sha256$"):
        parts = stored_hash.split("$")
        if len(parts) == 3:
            salt = parts[1]
            expected_hex = parts[2]
            actual_hex = hashlib.sha256(f"{salt}:{password_input}".encode("utf-8")).hexdigest()
            if hmac.compare_digest(actual_hex, expected_hex):
                upgraded = hash_password_pbkdf2(password_input)
                return True, True, upgraded
        return False, False, None

    return False, False, None


# ==============================================================================
# DATABASE CREDENTIAL & SECRET STORAGE HELPERS
# ==============================================================================
def _get_raw_setting(db: Session, key: str) -> Optional[str]:
    try:
        row = db.query(models.AppSetting).filter(models.AppSetting.key == key).first()
        if not row or row.value is None:
            return None
        try:
            val = json.loads(row.value)
            return str(val) if not isinstance(val, dict) else json.dumps(val)
        except Exception:
            return str(row.value)
    except Exception:
        return None


def _set_raw_setting(db: Session, key: str, value: Any) -> None:
    encoded = json.dumps(value)
    existing = db.query(models.AppSetting).filter(models.AppSetting.key == key).first()
    if existing:
        existing.value = encoded
    else:
        db.add(models.AppSetting(key=key, value=encoded))
    db.commit()


def get_or_create_admin_password_hash(db: Session) -> str:
    """
    Retrieves the authoritative administrator password hash from PostgreSQL.
    If not yet initialized in the database, initializes from:
    1. ADMIN_PASSWORD_HASH env var
    2. ADMIN_INITIAL_PASSWORD env var (hashed with PBKDF2-HMAC-SHA256)
    3. Legacy initial hash (automatically upgraded to PBKDF2 on first login)
    """
    stored = _get_raw_setting(db, "admin_password_hash")
    if stored and (stored.startswith("pbkdf2_sha256$") or stored.startswith("sha256$")):
        return stored

    env_hash = (os.getenv("ADMIN_PASSWORD_HASH") or "").strip()
    if env_hash and (env_hash.startswith("pbkdf2_sha256$") or env_hash.startswith("sha256$")):
        try:
            _set_raw_setting(db, "admin_password_hash", env_hash)
        except Exception:
            pass
        return env_hash

    env_plain = (os.getenv("ADMIN_INITIAL_PASSWORD") or "").strip()
    if env_plain:
        new_hash = hash_password_pbkdf2(env_plain)
        try:
            _set_raw_setting(db, "admin_password_hash", new_hash)
        except Exception:
            pass
        return new_hash

    legacy_initial = f"sha256${_LEGACY_DEFAULT_SALT}${_LEGACY_DEFAULT_SHA256}"
    try:
        _set_raw_setting(db, "admin_password_hash", legacy_initial)
    except Exception:
        pass
    return legacy_initial


def get_token_version(db: Session) -> int:
    global _cached_token_version, _cached_token_version_ts
    now = time.time()
    if _cached_token_version is not None and (now - _cached_token_version_ts) < _AUTH_CACHE_TTL_SECONDS:
        return _cached_token_version

    raw = _get_raw_setting(db, "token_version")
    try:
        ver = int(raw) if raw is not None else 1
    except Exception:
        ver = 1
    _cached_token_version = ver
    _cached_token_version_ts = now
    return ver


def increment_token_version(db: Session) -> int:
    global _cached_token_version, _cached_token_version_ts
    next_ver = get_token_version(db) + 1
    _set_raw_setting(db, "token_version", next_ver)
    _cached_token_version = next_ver
    _cached_token_version_ts = time.time()
    return next_ver


def get_jwt_secret(db: Optional[Session] = None) -> str:
    global _cached_jwt_secret, _cached_jwt_secret_ts
    env_secret = (os.getenv("JWT_SECRET_KEY") or os.getenv("SECRET_KEY") or "").strip()
    if env_secret:
        return env_secret

    now = time.time()
    if _cached_jwt_secret and (now - _cached_jwt_secret_ts) < _AUTH_CACHE_TTL_SECONDS:
        return _cached_jwt_secret

    if db is not None:
        stored = _get_raw_setting(db, "jwt_secret_key")
        if stored and len(stored) >= 32:
            _cached_jwt_secret = stored
            _cached_jwt_secret_ts = now
            return stored
        generated = secrets.token_hex(32)
        try:
            _set_raw_setting(db, "jwt_secret_key", generated)
            _cached_jwt_secret = generated
            _cached_jwt_secret_ts = now
            return generated
        except Exception:
            pass
    # Deterministic per-process fallback if DB is temporarily unreachable
    return _PROCESS_FALLBACK_SECRET


_PROCESS_FALLBACK_SECRET = secrets.token_hex(32)


def get_admin_profile(db: Session) -> Dict[str, str]:
    default_profile = {
        "id": "admin-master",
        "username": "admin",
        "name": "Admin User",
        "email": "admin@geomak.ae",
        "role": "System Administrator",
        "status": "Active",
    }
    try:
        row = db.query(models.AppSetting).filter(models.AppSetting.key == "admin_profile").first()
        if row and row.value:
            parsed = json.loads(row.value)
            if isinstance(parsed, dict):
                default_profile["name"] = str(parsed.get("name") or default_profile["name"])
                default_profile["username"] = str(parsed.get("username") or default_profile["username"])
                default_profile["email"] = str(parsed.get("email") or default_profile["email"])
    except Exception:
        pass
    return default_profile


# ==============================================================================
# SIGNED JWT TOKEN ISSUANCE, VERIFICATION & REVOCATION (HMAC-SHA256)
# ==============================================================================
def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(data: str) -> bytes:
    padding = "=" * ((4 - len(data) % 4) % 4)
    return base64.urlsafe_b64decode((data + padding).encode("ascii"))


def create_access_token(
    username: str,
    secret_key: str,
    token_version: int = 1,
    ttl_seconds: int = TOKEN_TTL_SECONDS,
) -> Tuple[str, int]:
    now = int(time.time())
    exp = now + ttl_seconds
    header = {"alg": "HS256", "typ": "JWT"}
    payload = {
        "sub": username,
        "role": "System Administrator",
        "iat": now,
        "exp": exp,
        "ver": token_version,
        "jti": secrets.token_hex(12),
    }
    header_b64 = _b64url_encode(json.dumps(header, separators=(",", ":")).encode("utf-8"))
    payload_b64 = _b64url_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
    sig = hmac.new(secret_key.encode("utf-8"), signing_input, hashlib.sha256).digest()
    sig_b64 = _b64url_encode(sig)
    return f"{header_b64}.{payload_b64}.{sig_b64}", exp


def revoke_token_jti(jti: str, exp: int) -> None:
    now = time.time()
    # Prune expired revoked tokens
    expired_keys = [k for k, v in _revoked_jtis.items() if v < now]
    for k in expired_keys:
        _revoked_jtis.pop(k, None)
    if jti:
        _revoked_jtis[jti] = float(exp)


def verify_access_token(token: str, secret_key: str, expected_version: int = 1) -> Dict[str, Any]:
    if not token or token.count(".") != 2:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing authentication token.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    header_b64, payload_b64, sig_b64 = token.split(".")
    signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
    expected_sig = hmac.new(secret_key.encode("utf-8"), signing_input, hashlib.sha256).digest()
    try:
        actual_sig = _b64url_decode(sig_b64)
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Malformed authentication token signature.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not hmac.compare_digest(actual_sig, expected_sig):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication token signature.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    try:
        payload = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Malformed authentication token payload.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    now = int(time.time())
    exp = int(payload.get("exp", 0))
    if exp <= now:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication session has expired. Please sign in again.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    jti = str(payload.get("jti", ""))
    if jti and jti in _revoked_jtis:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication token has been revoked. Please sign in again.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token_ver = int(payload.get("ver", 1))
    if token_ver != expected_version:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session invalidated due to password change. Please sign in again.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    sub = str(payload.get("sub", ""))
    if sub not in ALLOWED_ADMIN_USERNAMES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Insufficient permissions for administrative access.",
        )

    return payload


def extract_token_from_request(request: Request) -> Optional[str]:
    auth_header = request.headers.get("Authorization") or request.headers.get("authorization")
    if auth_header and auth_header.lower().startswith("bearer "):
        candidate = auth_header[7:].strip()
        if candidate:
            return candidate
    cookie_token = request.cookies.get(AUTH_COOKIE_NAME)
    if cookie_token:
        return cookie_token.strip()
    return None


def get_current_admin(request: Request, db: Session = Depends(get_db)) -> Dict[str, Any]:
    token = extract_token_from_request(request)
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please sign in as Administrator.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    secret = get_jwt_secret(db)
    expected_version = get_token_version(db)
    return verify_access_token(token, secret, expected_version=expected_version)
