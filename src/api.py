
import subprocess
import tempfile
from pathlib import Path

from fastapi import (
    FastAPI,
    HTTPException,
    UploadFile,
    File,
    Form
)
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from brain import get_response, reset_conversation
from transcriber import transcribe_audio


# Create the FastAPI application
app = FastAPI(title="Personal AI API")


# Allow our Next.js frontend to communicate with this backend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


MAX_AUDIO_SIZE = 20 * 1024 * 1024  # 20 MB


# Define the expected chat request structure
class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=10000)
    session_id: str = Field(min_length=1, max_length=100)


# Define the expected reset request structure
class ResetRequest(BaseModel):
    session_id: str = Field(min_length=1, max_length=100)


# Health-check endpoint
@app.get("/health")
def health_check():
    return {"status": "ok"}


# Text chat endpoint
@app.post("/chat")
def chat(request: ChatRequest):

    message = request.message.strip()

    if not message:
        raise HTTPException(
            status_code=400,
            detail="Message cannot be empty."
        )

    try:
        response = get_response(
            message,
            request.session_id
        )

        return {"response": response}

    except Exception:
        raise HTTPException(
            status_code=502,
            detail="The AI provider could not process your request."
        )


# Reset conversation endpoint
@app.post("/chat/reset")
def chat_reset(request: ResetRequest):

    reset_conversation(request.session_id)

    return {
        "status": "success",
        "message": "Conversation history cleared."
    }


# Voice endpoint
@app.post("/voice")
def voice(
    file: UploadFile = File(...),
    session_id: str = Form(...)
):

    # Validate session ID
    if not session_id.strip() or len(session_id) > 100:
        raise HTTPException(
            status_code=400,
            detail="Invalid session ID."
        )

    # Create temporary storage for audio files
    with tempfile.TemporaryDirectory() as temp_dir:

        temp_path = Path(temp_dir)

        input_path = temp_path / "input_audio"
        wav_path = temp_path / "converted_audio.wav"

        try:
            # Read uploaded audio
            audio_data = file.file.read(MAX_AUDIO_SIZE + 1)

            if not audio_data:
                raise HTTPException(
                    status_code=400,
                    detail="Uploaded audio is empty."
                )

            if len(audio_data) > MAX_AUDIO_SIZE:
                raise HTTPException(
                    status_code=413,
                    detail="Audio file exceeds the 20 MB limit."
                )

            # Save uploaded audio temporarily
            input_path.write_bytes(audio_data)

            # Convert uploaded audio to Whisper-compatible WAV
            subprocess.run(
                [
                    "ffmpeg",
                    "-y",
                    "-i", str(input_path),
                    "-ar", "16000",
                    "-ac", "1",
                    "-c:a", "pcm_s16le",
                    str(wav_path)
                ],
                capture_output=True,
                text=True,
                check=True
            )

            # Transcribe audio using Whisper
            transcription = transcribe_audio(wav_path)

            if not transcription.strip():
                raise HTTPException(
                    status_code=400,
                    detail="No speech detected."
                )

            # Generate AI response using Gemini
            response = get_response(
                transcription,
                session_id
            )

            return {
                "transcription": transcription,
                "response": response
            }

        except HTTPException:
            raise

        except subprocess.CalledProcessError:
            raise HTTPException(
                status_code=400,
                detail="Unable to process the uploaded audio."
            )

        except Exception:
            raise HTTPException(
                status_code=502,
                detail="Voice processing failed."
            )

        finally:
            file.file.close()
