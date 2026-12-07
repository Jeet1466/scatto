import asyncio
import json
import os
from pathlib import Path
import subprocess
import sys

import edge_tts
import numpy as np
from faster_whisper import WhisperModel


async def align(directory: Path):
    steps = json.loads((directory / "timeline.json").read_text(encoding="utf-8"))
    voices = asyncio.Semaphore(3)

    async def synthesize(i, step):
        async with voices:
            for attempt in range(3):
                try:
                    await edge_tts.Communicate(
                        step["narration"], os.getenv("EDGE_VOICE", "en-US-JennyNeural"),
                        rate=os.getenv("EDGE_RATE", "-12%")
                    ).save(str(directory / f"voice-{i}.mp3"))
                    return
                except Exception:
                    if attempt == 2:
                        raise
                    await asyncio.sleep(2 ** attempt)

    await asyncio.gather(*(synthesize(i, step) for i, step in enumerate(steps)))
    model = None
    for i, step in enumerate(steps):
        audio = f"voice-{i}.mp3"
        path = directory / audio

        duration = subprocess.check_output([
            os.getenv("FFPROBE_BIN", "ffprobe"), "-v", "error",
            "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", str(path)
        ], text=True)
        duration_ms = round(float(duration) * 1000)
        if model is None:
            model = WhisperModel(
                os.getenv("WHISPER_MODEL", "base.en"), device="cpu", compute_type="int8",
                download_root=str(directory.parent / "models")
            )
        pcm = subprocess.check_output([
            os.getenv("FFMPEG_BIN", "ffmpeg"), "-v", "error", "-i", str(path),
            "-f", "f32le", "-ac", "1", "-ar", "16000", "pipe:1"
        ])
        samples = np.frombuffer(pcm, dtype="<f4")
        segments, _ = model.transcribe(samples, word_timestamps=True, language="en", beam_size=3)
        words = [
            {"text": word.word, "startMs": round(word.start * 1000), "endMs": round(word.end * 1000)}
            for segment in segments for word in (segment.words or [])
        ]
        if not words:
            raise RuntimeError(f"No caption words detected for step {i + 1}")
        ranges = step.get("keptRanges")
        screen_ms = sum(part["endMs"] - part["startMs"] for part in ranges) if ranges else step["endMs"] - step["startMs"]
        step.update(audio=audio, audioDurationMs=duration_ms, words=words,
                    freezeHoldMs=max(0, duration_ms - screen_ms))
    (directory / "aligned.json").write_text(json.dumps(steps, indent=2), encoding="utf-8")


if __name__ == "__main__":
    asyncio.run(align(Path(sys.argv[1])))
