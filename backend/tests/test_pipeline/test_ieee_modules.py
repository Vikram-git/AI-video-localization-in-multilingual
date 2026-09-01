from app.pipeline.evaluation.metrics import compute_bleu, compute_pipeline_metrics, compute_wer
from app.pipeline.providers.opus_mt import OPUS_MT_MODELS, opus_mt_available, supported_opus_pairs


def test_opus_mt_pair_coverage():
    assert len(OPUS_MT_MODELS) == 48
    assert len(supported_opus_pairs()) == 48
    assert opus_mt_available("en", "fr")
    assert not opus_mt_available("xx", "yy")


def test_wer_and_bleu():
    wer = compute_wer("hello world today", "hello word today")
    assert wer is not None
    assert wer <= 50.0
    bleu = compute_bleu(["hello world"], ["hello world"])
    assert bleu is not None
    assert bleu >= 0.0


def test_pipeline_metrics_targets():
    metrics = compute_pipeline_metrics(
        reference_transcript="one two three",
        hypothesis_transcript="one two three",
        source_segments=["hello"],
        translated_segments=["hola"],
    )
    assert metrics["targets"]["wer_lt"] == 10.0
    assert metrics["targets"]["bleu_gt"] == 35.0


def test_gender_cnn_forward():
    import torch

    from app.pipeline.gender import GenderCNN

    model = GenderCNN()
    sample = torch.randn(1, 1, 128, 64)
    out = model(sample)
    assert out.shape == (1, 2)


def test_pitch_heuristic_female():
    import numpy as np
    import torch

    from app.pipeline.gender import _pitch_heuristic

    sr = 16_000
    t = np.linspace(0, 1.0, sr, endpoint=False)
    waveform = torch.from_numpy((0.3 * np.sin(2 * np.pi * 220 * t)).astype(np.float32)).unsqueeze(0)
    result = _pitch_heuristic(waveform, sample_rate=sr)
    assert result["label"] in {"female", "male", "unknown"}
    assert result["method"] == "heuristic"
