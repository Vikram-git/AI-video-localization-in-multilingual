from app.pipeline import compose


def test_compose_uses_software_encode_by_default(monkeypatch):
    called = {"args": None}

    monkeypatch.setattr(compose, "run_ffmpeg", lambda args: called.update({"args": args}))
    monkeypatch.setattr(compose.settings, "encode_prefer_videotoolbox", False)
    out = compose.compose_video("in.mp4", "dub.wav", "subs.ass", "out.mp4", burn_subtitles=True)

    assert out == "out.mp4"
    assert "libx264" in called["args"]
    assert "-vf" in called["args"]
    assert "videotoolbox" not in called["args"]


def test_compose_without_burn_subtitles(monkeypatch):
    called = {"args": None}

    monkeypatch.setattr(compose, "run_ffmpeg", lambda args: called.update({"args": args}))
    monkeypatch.setattr(compose.settings, "encode_prefer_videotoolbox", False)
    compose.compose_video("in.mp4", "dub.wav", "subs.ass", "out.mp4", burn_subtitles=False)

    assert "-vf" not in called["args"]


def test_compose_videotoolbox_when_enabled(monkeypatch):
    called = {"args": None}
    monkeypatch.setattr(compose, "run_ffmpeg", lambda args: called.update({"args": args}))
    monkeypatch.setattr(compose.settings, "encode_prefer_videotoolbox", True)
    compose.compose_video("in.mp4", "dub.wav", "subs.ass", "out.mp4", burn_subtitles=True)
    assert "videotoolbox" in called["args"]
