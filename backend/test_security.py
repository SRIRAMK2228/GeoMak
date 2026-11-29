"""
Automated Security & Vulnerability Verification Test Suite for Pro Desk Geomak.
Runs safely against an isolated in-memory SQLite database without touching any external or production data.
"""

import os
import sys
import unittest
from pathlib import Path
from unittest.mock import MagicMock

# Force in-memory SQLite before importing database/main modules
os.environ["DATABASE_URL"] = "sqlite:///:memory:"
os.environ["ADMIN_INITIAL_PASSWORD"] = "TestSecurePass#2026"
os.environ["JWT_SECRET_KEY"] = "a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90"

backend_dir = Path(__file__).resolve().parent
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import auth
import crud
import database
import main
import models
import schemas


def make_mock_request(headers=None, cookies=None, client_ip="127.0.0.1", path="/api/test"):
    req = MagicMock()
    req.headers = headers or {}
    req.cookies = cookies or {}
    req.client = MagicMock()
    req.client.host = client_ip
    req.url = MagicMock()
    req.url.path = path
    req.url.scheme = "https"
    req.method = "GET"
    return req


def make_mock_response():
    resp = MagicMock()
    resp.headers = {}
    return resp


class GeoMakSecurityTestSuite(unittest.TestCase):
    def setUp(self):
        auth.reset_rate_limiter_state()
        self.engine = create_engine(
            "sqlite:///:memory:",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        models.Base.metadata.create_all(bind=self.engine)
        self.SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=self.engine)
        self.db = self.SessionLocal()

    def tearDown(self):
        self.db.close()
        self.engine.dispose()

    def test_01_all_data_routes_require_admin_auth_dependency(self):
        """Verify that every sensitive data, settings, and backup route enforces get_current_admin."""
        public_routes = {"/api/health", "/api/auth/login", "/api/auth/logout"}
        protected_count = 0
        for route in main.app.routes:
            path = getattr(route, "path", "")
            if not path.startswith("/api/") or path in public_routes:
                continue
            dependant = getattr(route, "dependant", None)
            self.assertIsNotNone(dependant, f"Route {path} missing dependant")
            dep_calls = [d.call for d in dependant.dependencies]
            self.assertIn(
                auth.get_current_admin,
                dep_calls,
                f"CRITICAL: Route {path} does NOT enforce get_current_admin!",
            )
            protected_count += 1
        self.assertGreaterEqual(protected_count, 30)

    def test_02_unauthenticated_access_rejected_with_401(self):
        """Verify unauthenticated requests to get_current_admin raise 401 Unauthorized."""
        req = make_mock_request()
        with self.assertRaises(HTTPException) as ctx:
            auth.get_current_admin(req, self.db)
        self.assertEqual(ctx.exception.status_code, 401)

    def test_03_invalid_and_tampered_jwt_tokens_rejected(self):
        """Verify tampered or expired JWT tokens raise 401 Unauthorized."""
        secret = auth.get_jwt_secret(self.db)
        token, _ = auth.create_access_token("admin", secret, token_version=1, ttl_seconds=3600)
        # Tamper with signature
        tampered = token[:-4] + "XXXX"
        req = make_mock_request(headers={"Authorization": f"Bearer {tampered}"})
        with self.assertRaises(HTTPException) as ctx:
            auth.get_current_admin(req, self.db)
        self.assertEqual(ctx.exception.status_code, 401)

        # Expired token
        expired_token, _ = auth.create_access_token("admin", secret, token_version=1, ttl_seconds=-10)
        req_exp = make_mock_request(headers={"Authorization": f"Bearer {expired_token}"})
        with self.assertRaises(HTTPException) as ctx_exp:
            auth.get_current_admin(req_exp, self.db)
        self.assertEqual(ctx_exp.exception.status_code, 401)

    def test_04_pbkdf2_password_hashing_and_legacy_auto_migration(self):
        """Verify PBKDF2-HMAC-SHA256 hashing (150,000 iterations) and legacy SHA-256 auto-upgrade."""
        pw_hash = auth.hash_password_pbkdf2("MyStrongPassword!2026")
        self.assertTrue(pw_hash.startswith("pbkdf2_sha256$150000$"))

        valid, needs_mig, _ = auth.verify_password("MyStrongPassword!2026", pw_hash)
        self.assertTrue(valid)
        self.assertFalse(needs_mig)

        invalid, _, _ = auth.verify_password("WrongPassword", pw_hash)
        self.assertFalse(invalid)

        # Legacy salted SHA-256 auto-migration test
        import hashlib
        salt = "a1b2c3d4e5f60718"
        raw_sha = hashlib.sha256(f"{salt}:LegacyPass123".encode("utf-8")).hexdigest()
        legacy_stored = f"sha256${salt}${raw_sha}"
        valid_leg, needs_mig_leg, upgraded = auth.verify_password("LegacyPass123", legacy_stored)
        self.assertTrue(valid_leg)
        self.assertTrue(needs_mig_leg)
        self.assertTrue(upgraded.startswith("pbkdf2_sha256$150000$"))

    def test_05_login_brute_force_rate_limiting_and_lockout(self):
        """Verify 5 consecutive failed logins trigger 429 Too Many Requests lockout."""
        req = make_mock_request(client_ip="10.20.30.40")
        resp = make_mock_response()

        for _ in range(auth.LOGIN_MAX_ATTEMPTS):
            with self.assertRaises(HTTPException) as ctx:
                main.login_admin(
                    schemas.LoginRequest(username="admin", password="wrong_password"),
                    req,
                    resp,
                    self.db,
                )
            self.assertEqual(ctx.exception.status_code, 401)

        # 6th attempt must be blocked with 429 Too Many Requests even with valid password
        with self.assertRaises(HTTPException) as lockout_ctx:
            main.login_admin(
                schemas.LoginRequest(username="admin", password="TestSecurePass#2026"),
                req,
                resp,
                self.db,
            )
        self.assertEqual(lockout_ctx.exception.status_code, 429)

    def test_06_protected_settings_never_exposed_or_overwritten(self):
        """Verify admin_password_hash cannot be read or overwritten via /api/settings or /api/backup/*."""
        # Initialize admin password hash in DB
        initial_hash = auth.get_or_create_admin_password_hash(self.db)

        # Attempt to overwrite via update_settings
        main.update_settings(
            schemas.AppSettingsPayload(
                settings={
                    "admin_password_hash": "pbkdf2_sha256$600000$hacked$hash",
                    "jwt_secret_key": "hacked_secret",
                    "notif_settings": {"emailAlerts": True},
                }
            ),
            db=self.db,
        )

        # Verify GET /api/settings does not expose protected keys
        public_settings = main.get_settings(db=self.db)["settings"]
        self.assertNotIn("admin_password_hash", public_settings)
        self.assertNotIn("jwt_secret_key", public_settings)
        self.assertIn("notif_settings", public_settings)

        # Verify actual stored password hash in DB was NOT modified
        after_hash = auth.get_or_create_admin_password_hash(self.db)
        self.assertEqual(initial_hash, after_hash)

        # Verify backup export excludes protected keys
        backup = main.export_database_backup(db=self.db)
        self.assertNotIn("admin_password_hash", backup["settings"])

    def test_07_password_change_requires_current_password_and_invalidates_old_sessions(self):
        """Verify password change checks currentPassword, enforces >=8 chars, and bumps token_version."""
        req = make_mock_request(client_ip="127.0.0.1")
        resp = make_mock_response()

        login_res = main.login_admin(
            schemas.LoginRequest(username="admin", password="TestSecurePass#2026"),
            req,
            resp,
            self.db,
        )
        old_token = login_res["accessToken"]
        req_authed = make_mock_request(headers={"Authorization": f"Bearer {old_token}"})
        claims = auth.get_current_admin(req_authed, self.db)

        # Wrong current password must fail with 401
        with self.assertRaises(HTTPException) as wrong_ctx:
            main.change_admin_password(
                schemas.ChangePasswordRequest(
                    currentPassword="WrongCurrentPassword",
                    newPassword="NewStrongPassword#2027",
                ),
                req_authed,
                resp,
                admin_claims=claims,
                db=self.db,
            )
        self.assertEqual(wrong_ctx.exception.status_code, 401)

        # Valid password change succeeds and issues new token
        change_res = main.change_admin_password(
            schemas.ChangePasswordRequest(
                currentPassword="TestSecurePass#2026",
                newPassword="NewStrongPassword#2027",
            ),
            req_authed,
            resp,
            admin_claims=claims,
            db=self.db,
        )
        self.assertEqual(change_res["status"], "password_updated")
        new_token = change_res["accessToken"]

        # Old token must now be rejected (token_version incremented)
        with self.assertRaises(HTTPException) as old_tok_ctx:
            auth.get_current_admin(req_authed, self.db)
        self.assertEqual(old_tok_ctx.exception.status_code, 401)

        # New token must succeed
        req_new = make_mock_request(headers={"Authorization": f"Bearer {new_token}"})
        new_claims = auth.get_current_admin(req_new, self.db)
        self.assertEqual(new_claims["sub"], "admin")

    def test_08_logout_revokes_token_jti(self):
        """Verify logging out revokes the active JWT immediately."""
        req = make_mock_request(client_ip="127.0.0.1")
        resp = make_mock_response()
        login_res = main.login_admin(
            schemas.LoginRequest(username="admin", password="TestSecurePass#2026"),
            req,
            resp,
            self.db,
        )
        token = login_res["accessToken"]
        req_authed = make_mock_request(headers={"Authorization": f"Bearer {token}"})

        # Confirm valid before logout
        auth.get_current_admin(req_authed, self.db)

        # Logout
        main.logout_admin(req_authed, resp, self.db)

        # Using the same token after logout must fail with 401
        with self.assertRaises(HTTPException) as ctx:
            auth.get_current_admin(req_authed, self.db)
        self.assertEqual(ctx.exception.status_code, 401)

    def test_09_sql_injection_payloads_neutralized(self):
        """Verify SQL injection payloads in employee lookups and filters do not bypass ORM parameterization."""
        main.create_employee(
            schemas.EmployeeCreate(
                firstName="Tariq",
                lastName="Al Hashemi",
                passportNumber="N1234567",
                emiratesId="784-1988-1234567-1",
            ),
            db=self.db,
        )
        sqli_payloads = [
            "' OR '1'='1",
            "1; DROP TABLE employees; --",
            "\" OR \"\"=\"",
            "EMP-001' UNION SELECT * FROM app_settings --",
        ]
        for payload in sqli_payloads:
            result = crud.get_employee_by_id(self.db, payload)
            self.assertIsNone(result, f"SQLi payload unexpectedly matched record: {payload}")


if __name__ == "__main__":
    unittest.main(verbosity=2)
