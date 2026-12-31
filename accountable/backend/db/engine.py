from contextlib import contextmanager
from sqlalchemy import create_engine
from sqlalchemy.engine import Engine
from backend.config import database_url
import backend.db.sqlite  # noqa: F401

engine: Engine | None = None


def get_engine() -> Engine:
    global engine
    if engine is None:
        url = database_url()
        if url.startswith("sqlite:///"):
            from backend.config import database_path

            database_path().parent.mkdir(parents=True, exist_ok=True)
        connect_args = {"ssl_context": True} if url.startswith("postgresql+") else {}
        engine = create_engine(url, future=True, connect_args=connect_args)
    return engine


@contextmanager
def transaction():
    with get_engine().begin() as conn:
        yield conn
