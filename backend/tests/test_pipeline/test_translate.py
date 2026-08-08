import pytest


class FakeRedis:
    def __init__(self):
        self.data = {}

    def get(self, key):
        return self.data.get(key)

    def setex(self, key, _ttl, value):
        self.data[key] = value


class FakeResponse:
    def __init__(self, text):
        self._text = text

    def raise_for_status(self):
        return None

    def json(self):
        return {"response": self._text}


@pytest.mark.asyncio
async def test_translate_all_uses_cache(monkeypatch):
    from app.pipeline import translate

    fake_redis = FakeRedis()
    monkeypatch.setattr(translate, "redis_client", fake_redis)

    class FakeAsyncClient:
        calls = 0

        async def __aenter__(self):
            return self

        async def __aexit__(self, exc_type, exc, tb):
            return None

        async def post(self, _url, json, timeout):
            FakeAsyncClient.calls += 1
            return FakeResponse(f"translated:{json['prompt']}")

    monkeypatch.setattr(translate.httpx, "AsyncClient", FakeAsyncClient)

    segments = [{"start": 0, "end": 1, "text": "hello"}]
    first = await translate.translate_all(segments, "Tamil")
    second = await translate.translate_all(segments, "Tamil")

    assert first[0]["translated"].startswith("translated:")
    assert second[0]["translated"] == first[0]["translated"]
    assert FakeAsyncClient.calls == 1
