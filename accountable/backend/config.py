import os
from pathlib import Path


def database_path() -> Path:
    return Path(
        os.getenv(
            "ACCOUNTABLE_DB",
            str(Path(__file__).resolve().parent.parent / "accountable.db"),
        )
    )
