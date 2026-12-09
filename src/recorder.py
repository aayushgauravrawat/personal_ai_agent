
import sounddevice as sd
import numpy as np
import wave

SAMPLE_RATE = 16000
DURATION = 5
CHANNELS = 1


def record_audio():
    print("Recording started. Speak now...")

    audio = sd.rec(
        int(DURATION * SAMPLE_RATE),
        samplerate=SAMPLE_RATE,
        channels=CHANNELS,
        dtype="int16"
    )

    sd.wait()

    print("Recording finished.")

    return audio


def save_audio(audio, filename):
    with wave.open(filename, "wb") as wav_file:
        wav_file.setnchannels(CHANNELS)
        wav_file.setsampwidth(2)
        wav_file.setframerate(SAMPLE_RATE)
        wav_file.writeframes(audio.tobytes())

    print(f"Audio saved to {filename}")


if __name__ == "__main__":
    audio = record_audio()
    save_audio(audio, "recordings/input.wav")
