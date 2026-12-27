import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from faster_whisper import WhisperModel
from gtts import gTTS

_MODEL = None


def get_whisper_model():
    global _MODEL
    if _MODEL is None:
        _MODEL = WhisperModel("tiny.en", device="cpu", compute_type="int8")
    return _MODEL


def probe_duration(audio_path: str) -> float | None:
    try:
        res = subprocess.run(
            [
                "ffprobe",
                "-i",
                audio_path,
                "-show_entries",
                "format=duration",
                "-v",
                "quiet",
                "-of",
                "csv=p=0",
            ],
            capture_output=True,
            text=True,
            check=False,
        )
        val = float(res.stdout.strip())
        if val > 0:
            return val
    except Exception:
        pass
    return None


def synthesize_with_timings(
    text: str,
    output_mp3: str,
    output_json: str,
) -> None:
    out_mp3 = Path(output_mp3)
    out_json = Path(output_json)
    out_mp3.parent.mkdir(parents=True, exist_ok=True)
    out_json.parent.mkdir(parents=True, exist_ok=True)

    tts = gTTS(text=text, lang="en", slow=False)
    tts.save(str(out_mp3))

    # Decode MP3 to 16kHz mono float32 via ffmpeg (avoids PyAV metadata_errors incompatibility)
    pcm = subprocess.run(
        ["ffmpeg", "-i", str(out_mp3), "-f", "f32le", "-ac", "1", "-ar", "16000", "-v", "quiet", "-"],
        capture_output=True,
        check=True,
    )
    audio_np = np.frombuffer(pcm.stdout, dtype=np.float32)

    model = get_whisper_model()
    segments, _ = model.transcribe(audio_np, word_timestamps=True)

    words = []
    for segment in segments:
        for w in segment.words or []:
            token = w.word.strip()
            if token:
                words.append(
                    {
                        "word": token,
                        "startSec": round(float(w.start), 4),
                        "endSec": round(float(w.end), 4),
                    }
                )

    probed = probe_duration(str(out_mp3))
    fallback_dur = (words[-1]["endSec"] + 0.5) if words else 3.0
    duration_sec = round(probed if probed is not None else fallback_dur, 4)

    payload = {
        "engine": "gTTS+faster-whisper",
        "text": text,
        "audioPath": str(out_mp3.resolve()),
        "durationSec": duration_sec,
        "words": words,
    }
    with open(out_json, "w", encoding="utf-8") as f:
        json.dump(payload, f, indent=2)


if __name__ == "__main__":
    if len(sys.argv) < 4:
        print("Usage: python generate_tts_with_timings.py <text> <output_mp3> <output_json>")
        sys.exit(1)
    synthesize_with_timings(sys.argv[1], sys.argv[2], sys.argv[3])
