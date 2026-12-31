from dataclasses import dataclass
import json
import os
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from fastapi import Header, HTTPException

from backend.config import supabase_publishable_key, supabase_url


@dataclass(frozen=True)
class UserIdentity:
    user_id: str
    email: str
    display_name: str | None

    @property
    def label(self) -> str:
        return self.display_name or self.email


def _test_identity(authorization: str | None) -> UserIdentity | None:
    if os.getenv("ACCOUNTABLE_TEST_AUTH") != "1":
        return None
    if authorization == "Bearer test-token":
        return UserIdentity("test-user", "test@example.com", "Test User")
    return None


def _supabase_identity(token: str) -> UserIdentity:
    base_url = supabase_url()
    publishable_key = supabase_publishable_key()
    if not base_url or not publishable_key:
        raise HTTPException(status_code=401, detail="Authentication is unavailable")
    request = Request(
        f"{base_url}/auth/v1/user",
        headers={
            "apikey": publishable_key,
            "Authorization": f"Bearer {token}",
            "Accept": "application/json",
        },
    )
    try:
        with urlopen(request, timeout=5) as response:
            payload = json.load(response)
    except HTTPError as error:
        if error.code in (401, 403):
            raise HTTPException(
                status_code=401, detail="Invalid authentication token"
            ) from error
        raise HTTPException(
            status_code=503, detail="Authentication service unavailable"
        ) from error
    except (URLError, TimeoutError) as error:
        raise HTTPException(
            status_code=503, detail="Authentication service unavailable"
        ) from error
    user_metadata = payload.get("user_metadata") or {}
    display_name = user_metadata.get("display_name") or user_metadata.get("name")
    email = payload.get("email")
    user_id = payload.get("id")
    if not isinstance(user_id, str) or not isinstance(email, str):
        raise HTTPException(status_code=401, detail="Invalid authentication token")
    return UserIdentity(
        user_id, email, display_name if isinstance(display_name, str) else None
    )


def current_user(authorization: str | None = Header(default=None)) -> UserIdentity:
    test_identity = _test_identity(authorization)
    if test_identity:
        return test_identity
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Authentication required")
    token = authorization.removeprefix("Bearer ").strip()
    if not token:
        raise HTTPException(status_code=401, detail="Authentication required")
    return _supabase_identity(token)
