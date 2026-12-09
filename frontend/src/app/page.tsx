
"use client";

import { useEffect, useRef, useState } from "react";

type Message = {
  role: "user" | "assistant";
  content: string;
};

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [sessionId, setSessionId] = useState("");
  const [isRecording, setIsRecording] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  // Generate a unique session ID when the app loads
  useEffect(() => {
    setSessionId(crypto.randomUUID());
  }, []);

  // Send a message to the backend
  async function handleSend() {
    const text = input.trim();

    if (!text || isLoading || !sessionId) return;

    setMessages((previous) => [
      ...previous,
      { role: "user", content: text },
    ]);

    setInput("");
    setIsLoading(true);

    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/chat`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            message: text,
            session_id: sessionId,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Something went wrong.");
      }

      setMessages((previous) => [
        ...previous,
        { role: "assistant", content: data.response },
      ]);

    } catch (error) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : "Unable to reach the backend.";

      setMessages((previous) => [
        ...previous,
        {
          role: "assistant",
          content: `Error: ${errorMessage}`,
        },
      ]);

    } finally {
      setIsLoading(false);
    }
  }

  // Start a new conversation
  async function handleNewChat() {
    if (isLoading) return;

    const previousSessionId = sessionId;

    // Clear the current frontend conversation
    setMessages([]);
    setInput("");

    // Generate a fresh session ID
    setSessionId(crypto.randomUUID());

    // Reset the previous backend conversation
    if (previousSessionId) {
      try {
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/chat/reset`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              session_id: previousSessionId,
            }),
          }
        );

        if (!response.ok) {
          console.error("Failed to reset previous conversation.");
        }

      } catch (error) {
        console.error("Error resetting conversation:", error);
      }
    }
  }

async function startRecording() {
  if (!sessionId || isLoading || isRecording) return;

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true,
    });

    const recorder = new MediaRecorder(stream);

    audioChunksRef.current = [];
    mediaRecorderRef.current = recorder;

    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        audioChunksRef.current.push(event.data);
      }
    };

    recorder.onstop = async () => {
      stream.getTracks().forEach((track) => track.stop());

      const audioBlob = new Blob(audioChunksRef.current, {
        type: recorder.mimeType,
      });

      if (audioBlob.size === 0) {
        setMessages((previous) => [
          ...previous,
          {
            role: "assistant",
            content: "No audio was recorded. Please try again.",
          },
        ]);
        return;
      }

      const formData = new FormData();

      formData.append("file", audioBlob, "recording.webm");
      formData.append("session_id", sessionId);

      setIsLoading(true);

      try {
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/voice`,
          {
            method: "POST",
            body: formData,
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.detail || "Voice processing failed.");
        }

        setMessages((previous) => [
          ...previous,
          { role: "user", content: data.transcription },
          { role: "assistant", content: data.response },
        ]);
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "Unable to process voice input.";

        setMessages((previous) => [
          ...previous,
          { role: "assistant", content: `Error: ${message}` },
        ]);
      } finally {
        setIsLoading(false);
      }
    };

    recorder.start();
    setIsRecording(true);

  } catch (error) {
    console.error("Microphone error:", error);

    setMessages((previous) => [
      ...previous,
      {
        role: "assistant",
        content: "Unable to access the microphone. Please check permissions.",
      },
    ]);
  }
}

function stopRecording() {
  const recorder = mediaRecorderRef.current;

  if (recorder && recorder.state === "recording") {
    recorder.stop();
    setIsRecording(false);
  }
}


  return (
    <main className="flex min-h-screen bg-[#0b0d12] text-white">

      {/* Sidebar */}
      <aside className="hidden w-64 flex-col border-r border-white/10 bg-[#10131b] p-5 md:flex">

        <div className="mb-10 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500">
            ✦
          </div>
          <h1 className="text-lg font-semibold">Personal AI</h1>
        </div>

        <button
          onClick={handleNewChat}
          disabled={isLoading}
          className="mb-6 rounded-xl bg-indigo-500 px-4 py-3 text-sm font-medium transition hover:bg-indigo-400 disabled:opacity-40"
        >
          + New conversation
        </button>

        <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-gray-500">
          Workspace
        </p>

        <nav className="space-y-2 text-sm text-gray-300">
          <div className="rounded-lg bg-white/10 px-3 py-2">
            💬 Chat
          </div>
          <div className="rounded-lg px-3 py-2 hover:bg-white/5">
            📁 Files
          </div>
          <div className="rounded-lg px-3 py-2 hover:bg-white/5">
            ⚙ Settings
          </div>
        </nav>

        <div className="mt-auto rounded-xl border border-white/10 p-3">
          <p className="text-sm font-medium">Personal workspace</p>
          <p className="mt-1 text-xs text-gray-500">
            Your private AI assistant
          </p>
        </div>

      </aside>

      {/* Main area */}
      <section className="flex min-h-screen flex-1 flex-col">

        {/* Header */}
        <header className="flex h-16 items-center justify-between border-b border-white/10 px-5 md:px-8">
          <div>
            <h2 className="text-sm font-medium">New conversation</h2>
            <p className="text-xs text-gray-500">
              Personal AI Assistant
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-green-400"></span>
            <span className="text-xs text-gray-400">Ready</span>
          </div>
        </header>

        {/* Conversation */}
        <div className="flex flex-1 flex-col items-center overflow-y-auto px-5 py-10">

          {messages.length === 0 ? (
            <div className="my-auto flex w-full flex-col items-center">

              <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-500/15 text-3xl">
                ✦
              </div>

              <h1 className="text-center text-3xl font-semibold md:text-4xl">
                How can I help you?
              </h1>

              <p className="mt-3 max-w-md text-center text-sm leading-6 text-gray-400">
                Think, explore, build and get things done.
                Your personal AI assistant is ready.
              </p>

              <div className="mt-10 grid w-full max-w-xl grid-cols-1 gap-3 sm:grid-cols-2">
                {[
                  ["💻 Coding", "Help me debug or understand code"],
                  ["📚 Learning", "Explain a difficult concept"],
                  ["🔍 Research", "Explore an idea or topic"],
                  ["⚡ Productivity", "Organize my work and plans"],
                ].map(([title, description]) => (
                  <button
                    key={title}
                    onClick={() => setInput(description)}
                    className="rounded-xl border border-white/10 bg-white/[0.03] p-4 text-left transition hover:border-indigo-400/50 hover:bg-white/[0.06]"
                  >
                    <p className="text-sm font-medium">{title}</p>
                    <p className="mt-1 text-xs text-gray-500">
                      {description}
                    </p>
                  </button>
                ))}
              </div>

            </div>
          ) : (
            <div className="w-full max-w-3xl space-y-6">
              {messages.map((message, index) => (
                <div
                  key={index}
                  className={`flex ${
                    message.role === "user"
                      ? "justify-end"
                      : "justify-start"
                  }`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-6 ${
                      message.role === "user"
                        ? "bg-indigo-500 text-white"
                        : "border border-white/10 bg-[#151923] text-gray-200"
                    }`}
                  >
                    {message.content}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Loading indicator */}
          {isLoading && (
            <div className="w-full max-w-3xl">
              <div className="flex justify-start">
                <div className="rounded-2xl border border-white/10 bg-[#151923] px-4 py-3 text-sm text-gray-400">
                  Thinking...
                </div>
              </div>
            </div>
          )}

        </div>

        {/* Message composer */}
        <div className="w-full px-5 pb-6 md:px-8">
          <div className="mx-auto max-w-3xl rounded-2xl border border-white/10 bg-[#151923] p-3 shadow-lg">

            <textarea
              value={input}
              onChange={(event) => setInput(event.target.value)}
              disabled={isLoading || !sessionId}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  handleSend();
                }
              }}
              placeholder="Message your assistant..."
              rows={2}
              className="w-full resize-none bg-transparent px-2 py-2 text-sm text-white outline-none placeholder:text-gray-500"
            />

            <div className="flex items-center justify-between px-1">
              <div className="flex gap-3 text-gray-400">
                <button
                  className="rounded-lg p-2 hover:bg-white/10"
                  aria-label="Attach file"
                  type="button"
                >
                  📎
                </button>

                <button
  type="button"
  onClick={isRecording ? stopRecording : startRecording}
  disabled={isLoading}
  className={`rounded-full p-3 transition-colors ${
    isRecording
      ? "bg-red-500 text-white animate-pulse"
      : "bg-gray-800 text-gray-300 hover:bg-gray-700"
  }`}
  title={isRecording ? "Stop recording" : "Start recording"}
>
  {isRecording ? "⏹" : "🎙"}
</button>

              <button
                onClick={handleSend}
                disabled={!input.trim() || isLoading || !sessionId}
                className="rounded-xl bg-indigo-500 px-4 py-2 text-sm font-medium transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-40"
              >
                ↑ Send
              </button>
            </div>

          </div>

          <p className="mt-3 text-center text-xs text-gray-600">
            Personal AI can make mistakes. Verify important information.
          </p>
        </div>
        </div>
      </section>
    </main>
  );
}
