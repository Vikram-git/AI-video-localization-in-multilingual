import base64
import subprocess

import httpx

from app.config import get_settings

settings = get_settings()


def _extract_frame(video_path: str, at_seconds: int, output_path: str) -> None:
    subprocess.run(
        ["ffmpeg", "-y", "-ss", str(at_seconds), "-i", video_path, "-frames:v", "1", output_path],
        check=True,
        capture_output=True,
    )


async def analyze_video_frames(video_path: str) -> dict:
    frame_a = f"{video_path}.frame5.jpg"
    frame_b = f"{video_path}.frame30.jpg"
    _extract_frame(video_path, 5, frame_a)
    _extract_frame(video_path, 30, frame_b)

    def read_b64(path: str) -> str:
        with open(path, "rb") as f:
            return base64.b64encode(f.read()).decode("utf-8")

    prompt = "Are there on-screen text or hardcoded subtitles? Describe the scene."
    async with httpx.AsyncClient(timeout=90.0) as client:
        response = await client.post(
            f"{settings.ollama_url}/api/generate",
            json={
                "model": settings.ollama_vision_model,
                "stream": False,
                "prompt": prompt,
                "images": [read_b64(frame_a), read_b64(frame_b)],
            },
        )
        response.raise_for_status()
        return {"analysis": response.json().get("response", "")}
