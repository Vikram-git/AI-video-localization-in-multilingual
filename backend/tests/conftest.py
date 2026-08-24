import uuid
from datetime import datetime, timezone
from pathlib import Path
import sys
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.deps import get_current_user
from app.main import app


@pytest.fixture
def client() -> TestClient:
    return TestClient(app)


@pytest.fixture(autouse=True)
def clear_dependency_overrides():
    app.dependency_overrides.clear()
    yield
    app.dependency_overrides.clear()


@pytest.fixture
def fake_user():
    return SimpleNamespace(
        id=uuid.uuid4(),
        email="tester@example.com",
        name="Tester",
        plan="creator",
        locale="en",
        minutes_used_month=0,
        created_at=datetime.now(timezone.utc),
        deleted_at=None,
    )


@pytest.fixture
def authorized_client(client: TestClient, fake_user):
    async def _override_current_user():
        return fake_user

    app.dependency_overrides[get_current_user] = _override_current_user
    return client
