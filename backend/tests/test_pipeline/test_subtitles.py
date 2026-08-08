def test_generate_subtitles_writes_all_formats(tmp_path):
    from app.pipeline.subtitles import generate_subtitles

    segments = [
        {"start": 0.0, "end": 1.2, "text": "hello", "translated": "vanakkam"},
        {"start": 1.3, "end": 2.1, "text": "world", "translated": "ulagam"},
    ]

    outputs = generate_subtitles(segments, str(tmp_path), "sample")

    assert tmp_path.joinpath("sample.srt").exists()
    assert tmp_path.joinpath("sample.vtt").exists()
    assert tmp_path.joinpath("sample.ass").exists()
    assert outputs["srt"].endswith("sample.srt")

    ass_text = tmp_path.joinpath("sample.ass").read_text()
    assert "Arial" in ass_text
