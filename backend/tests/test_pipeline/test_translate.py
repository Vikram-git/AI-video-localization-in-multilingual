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
        return [[[self._text, "hello", None, None, 10]], None, "en"]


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

        async def post(self, _url, data=None, headers=None, timeout=None):
            FakeAsyncClient.calls += 1
            q = ""
            if isinstance(data, dict):
                q = data.get("q", "")
            return FakeResponse(f"translated:{q}")

    monkeypatch.setattr(translate.httpx, "AsyncClient", FakeAsyncClient)

    segments = [{"start": 0, "end": 1, "text": "hello"}]
    first = await translate.translate_all(segments, "French")
    second = await translate.translate_all(segments, "French")

    assert first[0]["translated"].startswith("translated:")
    assert second[0]["translated"] == first[0]["translated"]
    assert FakeAsyncClient.calls == 1


@pytest.mark.asyncio
async def test_mixed_tamil_does_not_fail_empty(monkeypatch):
    from app.pipeline import translate

    fake_redis = FakeRedis()
    monkeypatch.setattr(translate, "redis_client", fake_redis)

    mixed = "க diameter ரகு லெம்annerனு Since"

    class FakeAsyncClient:
        async def __aenter__(self):
            return self

        async def __aexit__(self, exc_type, exc, tb):
            return None

        async def post(self, _url, data=None, headers=None, timeout=None):
            return FakeResponse(mixed)

    monkeypatch.setattr(translate.httpx, "AsyncClient", FakeAsyncClient)

    # Already mostly Tamil → skip API path via same-script heuristic after soft ratio.
    # Force through translate_one by using slightly lower script content via monkeypatch ratio.
    out = await translate.translate_all([{"start": 0, "end": 1, "text": mixed}], "Tamil")
    assert out[0]["translated"].strip()
    assert "க" in out[0]["translated"]
