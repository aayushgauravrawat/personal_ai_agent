
from pathlib import Path
from brain import get_response
from recorder import record_audio, save_audio
from transcriber import transcribe_audio


PROJECT_ROOT = Path(__file__).resolve().parent.parent
RECORDING_PATH = PROJECT_ROOT / "recordings" / "input.wav"


def main():
    print("\n=== Voice Agent ===")
    print("Press Ctrl+C to stop.\n")

    while True:
        try:
            # Step 1: Record audio
            audio = record_audio()

            # Step 2: Save audio
            save_audio(audio, str(RECORDING_PATH))

            # Step 3: Transcribe audio
            transcription = transcribe_audio(RECORDING_PATH)

            # Step 4: Check transcription
            if not transcription.strip():
                print("No speech detected. Try again.")
                continue

            print("\nYou said:")
            print(transcription)

            # Step 5: Generate response
            print("\nThinking...")
            response = get_response(transcription)

            # Step 6: Display response
            print("\nAgent:")
            print(response)

        except KeyboardInterrupt:
            print("\n\nVoice Agent stopped.")
            break

        except Exception as error:
            print(f"\nSomething went wrong: {error}")
            print("Trying again...\n")


if __name__ == "__main__":
    main()
