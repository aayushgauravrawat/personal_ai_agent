
import os
from dotenv import load_dotenv
from google import genai

# Load environment variables
load_dotenv()

# Configure Gemini
API_KEY = os.getenv("GEMINI_API_KEY")

if not API_KEY:
    raise ValueError("GEMINI_API_KEY not found.")

client = genai.Client(api_key=API_KEY)

MODEL = "gemini-3.5-flash-lite"

SYSTEM_PROMPT = """
You are a conversational personal AI assistant.

Rules:
1. Respond directly to the user's latest message.
2. Stay relevant to the topic.
3. Use simple, natural conversational language.
4. Do not generate code unless explicitly requested.
5. Do not produce mathematical proofs unless asked.
6. Keep responses concise.
7. Use previous conversation messages only when relevant.
8. Never invent information.
"""

# Each session ID has its own conversation history
conversation_histories = {}


def get_response(user_message, session_id):

    # Create a new history if this session doesn't exist
    if session_id not in conversation_histories:
        conversation_histories[session_id] = []

    # Retrieve this session's conversation history
    conversation_history = conversation_histories[session_id]

    # Add the user's message
    conversation_history.append({
        "role": "user",
        "parts": [{"text": user_message}]
    })

    try:
        response = client.models.generate_content(
            model=MODEL,
            contents=conversation_history,
            config={
                "system_instruction": SYSTEM_PROMPT,
                "temperature": 0.3
            }
        )

        assistant_response = response.text

        if not assistant_response:
            raise RuntimeError("Gemini returned an empty response.")

        # Save the assistant's response
        conversation_history.append({
            "role": "model",
            "parts": [{"text": assistant_response}]
        })

        return assistant_response

    except Exception:
        # Remove the unanswered user message if the API request failed
        conversation_history.pop()
        raise


def reset_conversation(session_id):
    """Remove the conversation history for a specific session."""
    conversation_histories.pop(session_id, None)


if __name__ == "__main__":

    # One persistent session for this terminal conversation
    session_id = "terminal-test-session"

    while True:

        user_input = input("\nYou: ")

        if user_input.lower() == "exit":
            break

        try:
            answer = get_response(user_input, session_id)
            print("\nAgent:", answer)

        except Exception as error:
            print("\nError communicating with Gemini:", error)
