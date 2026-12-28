from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy.engine import URL

from backend.config import database_path


def _config() -> Config:
    root = Path(__file__).resolve().parents[2]
    config = Config(str(root / "alembic.ini"))
    url = URL.create("sqlite", database=str(database_path())).render_as_string(
        hide_password=False
    )
    config.set_main_option("sqlalchemy.url", url.replace("%", "%%"))
    return config


def upgrade_database() -> None:
    database_path().parent.mkdir(parents=True, exist_ok=True)
    command.upgrade(_config(), "head")
