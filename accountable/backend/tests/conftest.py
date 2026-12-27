import os
import tempfile
import pytest
from fastapi.testclient import TestClient
import backend.db.engine as engine_module

@pytest.fixture
def client(tmp_path):
    os.environ["ACCOUNTABLE_DB"]=str(tmp_path/"test.db")
    engine_module.engine=None
    from backend.main import app
    with TestClient(app) as c:
        yield c
