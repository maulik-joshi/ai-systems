from contextlib import contextmanager
from sqlalchemy import create_engine
from sqlalchemy.engine import Engine
from backend.config import database_path
import backend.db.sqlite  # noqa: F401

engine: Engine | None = None


def get_engine() -> Engine:
    global engine
    if engine is None:
        path = database_path()
        path.parent.mkdir(parents=True, exist_ok=True)
        engine = create_engine(f"sqlite:///{path}", future=True)
    return engine


@contextmanager
def transaction():
    with get_engine().begin() as conn:
        yield conn
