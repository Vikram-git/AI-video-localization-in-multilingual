import pytest


def test_normalize_rejects_unsupported_extension():
    from app.pipeline.normalize import normalize_video

    with pytest.raises(ValueError, match="Unsupported input extension"):
        normalize_video("clip.xyz", "out.mp4")


def test_normalize_uses_libx264_by_default(monkeypatch):
    from app.pipeline import normalize

    called = {"args": None}

    def _run_ffmpeg(args):
        called["args"] = args

    monkeypatch.setattr(normalize, "run_ffmpeg", _run_ffmpeg)
    monkeypatch.setattr(normalize.settings, "encode_prefer_videotoolbox", False)
    output = normalize.normalize_video("input.mp4", "output.mp4")

    assert output == "output.mp4"
    assert "libx264" in called["args"]
    assert "videotoolbox" not in called["args"]
