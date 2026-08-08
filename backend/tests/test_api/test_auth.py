import uuid
from datetime import datetime, timezone
from types import SimpleNamespace

from app.main import app


class FakeSession:
    def __init__(self):
        self.items = []

    def add(self, item):
        self.items.append(item)

    async def commit(self):
        return None

    async def refresh(self, item):
        if not getattr(item, "id", None):
            item.id = uuid.uuid4()
        if not getattr(item, "created_at", None):
            item.created_at = datetime.now(timezone.utc)


def test_health_route(client):
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_register_success(client, monkeypatch):
    from app.routers import auth as auth_router
    from app.database import get_db

    fake_db = FakeSession()

    async def _override_db():
        yield fake_db

    async def _no_existing_user(_session, _email):
        return None

    monkeypatch.setattr(auth_router, "get_user_by_email", _no_existing_user)
    app.dependency_overrides[get_db] = _override_db

    response = client.post(
        "/api/v1/auth/register",
        json={"email": "new@example.com", "password": "password123", "name": "New User"},
    )
    assert response.status_code == 200
    payload = response.json()
    assert payload["access_token"]
    assert payload["user"]["email"] == "new@example.com"


def test_login_invalid_credentials(client, monkeypatch):
    from app.routers import auth as auth_router
    from app.database import get_db

    async def _override_db():
        yield FakeSession()

    async def _missing_user(_session, _email):
        return None

    monkeypatch.setattr(auth_router, "get_user_by_email", _missing_user)
    app.dependency_overrides[get_db] = _override_db

    response = client.post("/api/v1/auth/login", json={"email": "bad@example.com", "password": "nope"})
    assert response.status_code == 401
    assert response.json()["code"] == "AUTH_INVALID_CREDENTIALS"


def test_me_route(authorized_client, fake_user):
    response = authorized_client.get("/api/v1/auth/me", headers={"Authorization": "Bearer test-token"})
    assert response.status_code == 200
    assert response.json()["email"] == fake_user.email
