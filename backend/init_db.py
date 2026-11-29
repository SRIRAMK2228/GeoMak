import sys
import os
from pathlib import Path

# Add backend directory to sys.path so it works whether called from root or backend/
backend_dir = Path(__file__).resolve().parent
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

from dotenv import load_dotenv
load_dotenv(backend_dir / ".env")
load_dotenv()

from database import DATABASE_URL, DATABASE_NAME, ensure_local_postgres_database, engine, run_safe_migrations
import models  # noqa: F401 - Register all SQLAlchemy ORM models


def init_database():
    print("=" * 60)
    print("  PRO DESK GEOMAK - PostgreSQL Database Initializer")
    print("=" * 60)
    print(f"Target Database: {DATABASE_NAME}")

    ensure_local_postgres_database()

    print(f"\nConnecting via SQLAlchemy (Engine: {engine.dialect.name})...")
    print("Verifying / creating all 8 tables safely (employees, visa_records, insurance_policies, trade_licenses, tasks, documents, activities, app_settings)...")
    ok = run_safe_migrations(engine)
    if not ok:
        raise RuntimeError("Could not connect to PostgreSQL. Verify DATABASE_URL and ensure PostgreSQL server is running.")

    print("\n" + "=" * 60)
    print("✓ ALL DATABASE TABLES & MIGRATIONS VERIFIED SAFELY!")
    print("=" * 60)


if __name__ == "__main__":
    init_database()
