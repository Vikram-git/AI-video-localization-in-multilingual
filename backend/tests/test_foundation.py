from app.utils.glossary import protect_terms, restore_terms
from app.utils.language import normalize_lang_code, to_deepl_code, to_google_translate_code
from app.utils.plans import get_plan


def test_locale_variants():
    assert normalize_lang_code("Portuguese (Brazil)") == "pt-BR"
    assert normalize_lang_code("Chinese (Traditional)") == "zh-Hant"
    assert to_google_translate_code("zh-Hans") == "zh-CN"
    assert to_deepl_code("pt-PT") == "PT-PT"


def test_glossary_protects_brands():
    text, mapping = protect_terms("Meet Voice Versa in Tokyo", [("Voice Versa", "Voice Versa")])
    assert "⟪G0⟫" in text
    assert restore_terms("Meet ⟪G0⟫ in Tokyo", mapping) == "Meet Voice Versa in Tokyo"


def test_plan_limits():
    assert get_plan("free").watermark is True
    assert get_plan("creator").lip_sync is True
    assert get_plan("unknown").id == "free"


def test_public_config(client):
    response = client.get("/api/v1/public/config")
    assert response.status_code == 200
    payload = response.json()
    assert "plans" in payload
    assert "demo_mode" in payload
    assert payload["ui_locales"]


def test_ready_route(client):
    response = client.get("/ready")
    assert response.status_code in {200, 503}
    assert "checks" in response.json()
