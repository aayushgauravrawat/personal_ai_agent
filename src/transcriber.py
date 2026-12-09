
import subprocess
from pathlib import Path

# Find the project's root directory
PROJECT_ROOT = Path(__file__).resolve().parent.parent

MODEL_PATH = PROJECT_ROOT / "models" / "ggml-base.bin"


def transcribe_audio(audio_path):
    audio_path = Path(audio_path)

    if not audio_path.exists():
        raise FileNotFoundError(
            f"Audio file not found: {audio_path}"
        )

    if not MODEL_PATH.exists():
        raise FileNotFoundError(
            f"Whisper model not found: {MODEL_PATH}"
        )

    command = [
        "whisper-cli",
        "-m", str(MODEL_PATH),
        "-f", str(audio_path),
        "-nt",
        "-np"
    ]

    result = subprocess.run(
        command,
        capture_output=True,
        text=True
    )

    if result.returncode != 0:
        raise RuntimeError(
            f"Whisper failed:\n{result.stderr}"
        )

    transcription = result.stdout.strip()

    if not transcription:
        raise RuntimeError(
            "Whisper could not detect any speech."
        )

    return transcription


if __name__ == "__main__":

    audio_file = PROJECT_ROOT / "recordings" / "input.wav"

    text = transcribe_audio(audio_file)

    print("\nTranscription:")
    print(text)
