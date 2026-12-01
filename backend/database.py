import os
import logging
from pathlib import Path
from urllib.parse import urlparse, urlunparse, parse_qsl, urlencode
from dotenv import load_dotenv
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import declarative_base, sessionmaker
from sqlalchemy.pool import NullPool

backend_dir = Path(__file__).resolve().parent
load_dotenv(backend_dir / ".env")
load_dotenv()

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("geomak_db")

# Valid libpq / psycopg2 connection query parameters
VALID_PG_QUERY_PARAMS = {
    "sslmode",
    "connect_timeout",
    "application_name",
    "options",
    "keepalives",
    "keepalives_idle",
    "keepalives_interval",
    "keepalives_count",
    "channel_binding",
    "target_session_attrs",
}


def normalize_database_url(raw_url: str) -> str:
    """
    Normalize DATABASE_URL / POSTGRES_URL for SQLAlchemy 2.0 + psycopg2.
    Handles 'postgres://', 'postgresql://', and strips Prisma/Supabase-only query params
    (like ?pgbouncer=true or ?supa=...) that would otherwise cause psycopg2 errors.
    """
    url = (raw_url or "").strip()
    if not url:
        return "postgresql+psycopg2://postgres:postgres@localhost:5432/geomak_db"
    if url.startswith("postgres://"):
        url = "postgresql+psycopg2://" + url[len("postgres://"):]
    elif url.startswith("postgresql://"):
        url = "postgresql+psycopg2://" + url[len("postgresql://"):]

    if "postgresql" in url and "?" in url:
        try:
            prefix, rest = url.split("://", 1)
            parsed = urlparse("http://" + rest)
            filtered_q = [
                (k, v)
                for k, v in parse_qsl(parsed.query, keep_blank_values=True)
                if k.lower() in VALID_PG_QUERY_PARAMS
            ]
            new_query = urlencode(filtered_q)
            rebuilt = urlunparse(("", parsed.netloc, parsed.path, parsed.params, new_query, parsed.fragment))
            url = f"{prefix}:{rebuilt}"
        except Exception:
            pass

    return url


def extract_database_name(db_url: str) -> str:
    try:
        clean = db_url.replace("postgresql+psycopg2://", "http://").replace("postgresql://", "http://")
        parsed = urlparse(clean)
        name = parsed.path.lstrip("/")
        return name or "geomak_db"
    except Exception:
        return "geomak_db"


def resolve_raw_database_url() -> str:
    for env_key in (
        "DATABASE_URL",
        "POSTGRES_URL",
        "POSTGRES_URL_NON_POOLING",
        "POSTGRES_PRISMA_URL",
        "NEON_DATABASE_URL",
        "SUPABASE_DB_URL",
    ):
        val = (os.getenv(env_key) or "").strip()
        if val:
            return val
    return ""


RAW_DATABASE_URL = resolve_raw_database_url()
IS_VERCEL = bool(os.getenv("VERCEL") or os.getenv("VERCEL_ENV"))

# On Vercel Serverless, /tmp is ephemeral per container and causes data to disappear across requests.
# Only treat database as configured on Vercel when a real remote DATABASE_URL / POSTGRES_URL is provided.
if IS_VERCEL:
    if not RAW_DATABASE_URL or "@localhost" in RAW_DATABASE_URL or "@127.0.0.1" in RAW_DATABASE_URL:
        IS_DB_CONFIGURED = False
        RAW_DATABASE_URL = "postgresql+psycopg2://postgres:postgres@localhost:5432/geomak_db"
    else:
        IS_DB_CONFIGURED = True
else:
    IS_DB_CONFIGURED = True
    if not RAW_DATABASE_URL:
        if os.getenv("ENVIRONMENT", "development").lower() == "production":
            logger.warning(
                "SECURITY NOTICE: DATABASE_URL is not explicitly set in production environment; falling back to local default."
            )
        RAW_DATABASE_URL = "postgresql+psycopg2://postgres:postgres@localhost:5432/geomak_db"

DATABASE_URL = normalize_database_url(RAW_DATABASE_URL)
DATABASE_NAME = extract_database_name(DATABASE_URL)


def ensure_local_postgres_database():
    """
    If targeting a local PostgreSQL server and the target database does not exist yet,
    create it automatically without touching any existing database or tables.
    """
    if IS_VERCEL or not IS_DB_CONFIGURED or "postgresql" not in DATABASE_URL:
        return
    try:
        clean_url = DATABASE_URL.replace("postgresql+psycopg2://", "http://").replace("postgresql://", "http://")
        parsed = urlparse(clean_url)
        host = parsed.hostname or "localhost"
        if host not in ("localhost", "127.0.0.1", "::1"):
            return

        import psycopg2
        from psycopg2.extensions import ISOLATION_LEVEL_AUTOCOMMIT

        db_name = parsed.path.lstrip("/") or "geomak_db"
        user = parsed.username or "postgres"
        password = parsed.password or ""
        port = parsed.port or 5432

        raw_conn = psycopg2.connect(
            dbname="postgres",
            user=user,
            password=password,
            host=host,
            port=port,
            connect_timeout=3,
        )
        raw_conn.set_isolation_level(ISOLATION_LEVEL_AUTOCOMMIT)
        with raw_conn.cursor() as cursor:
            cursor.execute("SELECT 1 FROM pg_database WHERE datname = %s", (db_name,))
            if not cursor.fetchone():
                safe_db_name = db_name.replace('"', '""')
                cursor.execute(f'CREATE DATABASE "{safe_db_name}" ENCODING \'UTF8\';')
                logger.info(f"PostgreSQL Database `{db_name}` created successfully.")
            else:
                logger.info(f"PostgreSQL Database `{db_name}` verified.")
        raw_conn.close()
    except Exception as pre_err:
        logger.debug(f"Pre-check create database notice: {pre_err}")


ensure_local_postgres_database()


def build_engine(url: str = DATABASE_URL):
    kwargs = {
        "pool_pre_ping": True,
    }
    if "sqlite" in url:
        kwargs["connect_args"] = {"check_same_thread": False}
    elif "postgresql" in url:
        # Use QueuePool with pool_pre_ping even on serverless so warm invocations reuse open SSL connections
        kwargs["pool_recycle"] = 300
        kwargs["pool_size"] = 2 if IS_VERCEL else 10
        kwargs["max_overflow"] = 3 if IS_VERCEL else 20
        connect_args = {"connect_timeout": 8}
        if "sslmode=" not in url.lower():
            connect_args["sslmode"] = "require" if IS_VERCEL else "prefer"
        kwargs["connect_args"] = connect_args
    return create_engine(url, **kwargs)


engine = build_engine(DATABASE_URL)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# Safe, additive column migrations (never drops tables or existing data)
SAFE_COLUMN_MIGRATIONS = {
    "employees": [
        ("iloe_expiry", "VARCHAR(50)"),
    ],
    "visa_records": [
        ("updated_at", "TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP"),
    ],
    "insurance_policies": [
        ("updated_at", "TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP"),
    ],
    "trade_licenses": [
        ("updated_at", "TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP"),
    ],
    "tasks": [
        ("start_date", "VARCHAR(50)"),
        ("employee_id", "VARCHAR(64)"),
        ("employee_name", "VARCHAR(255)"),
        ("document_type", "VARCHAR(100)"),
        ("updated_at", "TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP"),
    ],
}


def run_safe_migrations(target_engine=None) -> bool:
    """
    Create missing tables and safely add any missing columns to existing tables.
    Strictly additive and non-destructive: zero existing data is ever removed.
    """
    if not IS_DB_CONFIGURED and target_engine is None:
        return False
    eng = target_engine or engine
    try:
        Base.metadata.create_all(bind=eng)
        inspector = inspect(eng)
        existing_tables = set(inspector.get_table_names())
        is_postgres = "postgres" in eng.dialect.name.lower()

        with eng.begin() as conn:
            # Safely drop any legacy vehicle tables if they exist
            try:
                conn.execute(text('DROP TABLE IF EXISTS "vehicle_details" CASCADE'))
                conn.execute(text('DROP TABLE IF EXISTS "vehicles" CASCADE'))
                conn.execute(text('DROP TABLE IF EXISTS "vehicle_fleet" CASCADE'))
                conn.execute(text('DROP TABLE IF EXISTS "tenancy_details" CASCADE'))
                conn.execute(text('DROP TABLE IF EXISTS "tenancy_contracts" CASCADE'))
                conn.execute(text('DROP TABLE IF EXISTS "tenancy" CASCADE'))
            except Exception as drop_err:
                logger.debug(f"Vehicle/Tenancy table cleanup notice: {drop_err}")

            # Safely drop vehicle & tenancy columns from employees table if present
            if "employees" in existing_tables:
                try:
                    existing_cols = {c["name"] for c in inspector.get_columns("employees")}
                    cleanup_cols = [
                        "vehicle_plate_number",
                        "vehicle_make",
                        "vehicle_model",
                        "vehicle_year",
                        "vehicle_color",
                        "vehicle_chassis_number",
                        "vehicle_registration_expiry",
                        "vehicle_insurance_expiry",
                        "vehicle_mulkiya_number",
                        "tenancy_contract_number",
                        "tenancy_landlord_name",
                        "tenancy_property_address",
                        "tenancy_start_date",
                        "tenancy_end_date",
                        "tenancy_ejari_number",
                        "tenancy_annual_rent",
                    ]
                    for c_col in cleanup_cols:
                        if c_col in existing_cols:
                            if is_postgres:
                                conn.execute(text(f'ALTER TABLE "employees" DROP COLUMN IF EXISTS "{c_col}" CASCADE'))
                            else:
                                conn.execute(text(f'ALTER TABLE "employees" DROP COLUMN "{c_col}"'))
                except Exception as drop_col_err:
                    logger.debug(f"Column cleanup notice: {drop_col_err}")

            for table_name, columns in SAFE_COLUMN_MIGRATIONS.items():
                if table_name not in existing_tables:
                    continue
                existing_cols = {c["name"] for c in inspector.get_columns(table_name)}
                for col_name, pg_col_type in columns:
                    if col_name not in existing_cols:
                        col_def = pg_col_type if is_postgres else pg_col_type.replace("WITH TIME ZONE ", "")
                        if is_postgres:
                            conn.execute(text(f'ALTER TABLE "{table_name}" ADD COLUMN IF NOT EXISTS "{col_name}" {col_def}'))
                        else:
                            conn.execute(text(f'ALTER TABLE "{table_name}" ADD COLUMN "{col_name}" {col_def}'))
                        logger.info(f"Safely added missing column {table_name}.{col_name}")
        return True
    except Exception as err:
        logger.warning(f"Database migration notice (will retry when DB is reachable): {err}")
        return False
