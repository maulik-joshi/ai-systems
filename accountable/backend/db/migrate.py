from pathlib import Path
import os

from alembic import command
from alembic.config import Config
from backend.config import database_path, database_url


def _migration_database_url() -> str:
    if os.getenv("ACCOUNTABLE_TEST_AUTH") == "1":
        return f"sqlite:///{database_path()}"
    if os.getenv("DATABASE_URL", "").strip():
        return database_url()
    return f"sqlite:///{database_path()}"


def _config() -> Config:
    root = Path(__file__).resolve().parents[2]
    config = Config(str(root / "alembic.ini"))
    config.set_main_option(
        "sqlalchemy.url", _migration_database_url().replace("%", "%%")
    )
    return config


def upgrade_database() -> None:
    if _migration_database_url().startswith("sqlite:///"):
        database_path().parent.mkdir(parents=True, exist_ok=True)
    command.upgrade(_config(), "head")
