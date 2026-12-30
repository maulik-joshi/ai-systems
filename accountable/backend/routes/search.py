from fastapi import APIRouter, Depends

from backend.auth import UserIdentity, current_user
from backend.db.engine import get_engine
from backend.services.search import search_records

router = APIRouter()


@router.get("/api/search")
def search(q: str = "", _user: UserIdentity = Depends(current_user)):
    with get_engine().connect() as connection:
        return search_records(connection, q)
