import os
from pathlib import Path


def database_url() -> str:
    if os.getenv("ACCOUNTABLE_TEST_AUTH") == "1":
        return f"sqlite:///{database_path()}"
    configured = os.getenv("DATABASE_URL", "").strip()
    if configured:
        if configured.startswith("postgresql://"):
            return configured.replace("postgresql://", "postgresql+pg8000://", 1)
        if configured.startswith("postgres://"):
            return configured.replace("postgres://", "postgresql+pg8000://", 1)
        return configured
    return f"sqlite:///{database_path()}"


def supabase_url() -> str:
    return os.getenv("SUPABASE_URL", "").strip().rstrip("/")


def supabase_publishable_key() -> str:
    return os.getenv("SUPABASE_PUBLISHABLE_KEY", "").strip()


def database_path() -> Path:
    return Path(
        os.getenv(
            "ACCOUNTABLE_DB",
            str(Path(__file__).resolve().parent.parent / "accountable.db"),
        )
    )
