def test_compose_passes_expected_ffmpeg_args(monkeypatch):
    from app.pipeline import compose

    called = {"args": None}

    def _run_ffmpeg(args):
        called["args"] = args

    monkeypatch.setattr(compose, "run_ffmpeg", _run_ffmpeg)
    out = compose.compose_video("in.mp4", "dub.wav", "subs.ass", "out.mp4", burn_subtitles=True)

    assert out == "out.mp4"
    assert "-hwaccel" in called["args"]
    assert "videotoolbox" in called["args"]
    assert "h264_videotoolbox" in called["args"]
    assert "-vf" in called["args"]


def test_compose_without_burn_subtitles(monkeypatch):
    from app.pipeline import compose

    called = {"args": None}

    monkeypatch.setattr(compose, "run_ffmpeg", lambda args: called.update({"args": args}))
    compose.compose_video("in.mp4", "dub.wav", "subs.ass", "out.mp4", burn_subtitles=False)

    assert "-vf" not in called["args"]
