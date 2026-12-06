
"use client";

import { useState, useEffect } from "react";
import Chat from "@/src/components/chat";
import TextBox from "@/src/components/textBox";

const Chatbot = () => {
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content:
        "Hi! I am your AI Assistant. Once you train me with a website, you can ask me anything about it.",
    },
  ]);

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [isSetupComplete, setIsSetupComplete] = useState(false);

  // Initialize RAG
  useEffect(() => {
    let cancelled = false;

    const initializeRag = async () => {
      while (!cancelled) {
        const chatId = localStorage.getItem("current_chat_id");

        if (chatId) {
          try {
            const response = await fetch("/api/setup_rag", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ chatId }),
            });

            const data = await response.json();

            if (!response.ok) {
              throw new Error(data.error || "RAG setup failed");
            }

            if (data.success) {
              setIsSetupComplete(true);
              console.log("RAG Engine Ready!");
              return;
            }

            console.log("Waiting for scraped content...");
          } catch (error) {
            console.error("RAG initialization failed:", error);
            return;
          }
        }

        await new Promise((resolve) => setTimeout(resolve, 3000));
      }
    };

    initializeRag();

    return () => {
      cancelled = true;
    };
  }, []);

  // Send message to chatbot
  const handleSend = async () => {
    if (!input.trim() || !isSetupComplete || loading) return;

    const question = input.trim();

    setMessages((prev) => [
      ...prev,
      { role: "user", content: question },
    ]);

    setInput("");
    setLoading(true);

    try {
      // Get current chat ID
      const chatId = localStorage.getItem("current_chat_id");

      if (!chatId) {
        throw new Error(
          "Chat ID not found. Please scrape a website first."
        );
      }

      // Send question AND chatId to API
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: question,
          chatId: chatId,
        }),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(
          errorData.error || `HTTP Error: ${res.status}`
        );
      }

      if (!res.body) {
        throw new Error("No response body");
      }

      // Read streaming response
      const reader = res.body.getReader();
      const decoder = new TextDecoder("utf-8");

      let buffer = "";
      let responseFinished = false;
      let isFirstRealChunk = true;

      while (!responseFinished) {
        const { value, done } = await reader.read();
        responseFinished = done;

        if (value) {
          buffer += decoder.decode(value, { stream: true });

          const chunks = buffer.split("\n\n");
          buffer = chunks.pop() || "";

          for (const chunk of chunks) {
            const dataStr = chunk.replace(/^data: /, "").trim();

            if (!dataStr) continue;

            try {
              const parsedData = JSON.parse(dataStr);

              if (parsedData.text && parsedData.text !== "") {
                if (isFirstRealChunk) {
                  setLoading(false);

                  setMessages((prev) => [
                    ...prev,
                    {
                      role: "assistant",
                      content: parsedData.text,
                    },
                  ]);

                  isFirstRealChunk = false;
                } else {
                  setMessages((prevMessages) => {
                    const updatedMessages = [...prevMessages];
                    const lastIndex = updatedMessages.length - 1;

                    updatedMessages[lastIndex] = {
                      ...updatedMessages[lastIndex],
                      content:
                        updatedMessages[lastIndex].content +
                        parsedData.text,
                    };

                    return updatedMessages;
                  });
                }
              }

              if (parsedData.error) {
                throw new Error(parsedData.error);
              }
            } catch (e) {
              console.error("Error processing stream chunk:", e);
            }
          }
        }
      }

      // Handle empty response
      if (isFirstRealChunk) {
        setLoading(false);

        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            content: "Sorry, the server did not return a response.",
          },
        ]);
      }
    } catch (err) {
      console.error("Error fetching reply:", err);

      setLoading(false);

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            err instanceof Error
              ? err.message
              : "An error occurred. Please try again.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm h-[600px] overflow-hidden transition-colors duration-300">

      {/* Header */}
      <div className="bg-slate-900 dark:bg-slate-950 px-6 py-4 border-b border-slate-200 dark:border-slate-800 transition-colors duration-300">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <span className="relative flex h-3 w-3">
            <span
              className={
                isSetupComplete
                  ? "animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"
                  : "hidden"
              }
            ></span>

            <span
              className={`relative inline-flex rounded-full h-3 w-3 ${
                isSetupComplete ? "bg-green-500" : "bg-yellow-500"
              }`}
            ></span>
          </span>

          Live Assistant
        </h2>

        <p className="text-slate-400 text-xs mt-1">
          {isSetupComplete
            ? "RAG Engine Ready"
            : "Initializing Vector Store..."}
        </p>
      </div>

      {/* Chat messages */}
      <div className="flex-1 overflow-y-auto bg-slate-50 dark:bg-slate-900/50 p-4 transition-colors duration-300">
        <Chat messages={messages} loading={loading} />
      </div>

      {/* Input box */}
      <div className="p-4 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800 transition-colors duration-300">
        <TextBox
          input={input}
          setInput={setInput}
          handleSend={handleSend}
          isSetupComplete={isSetupComplete}
          loading={loading}
        />
      </div>
    </div>
  );
};

export default Chatbot;
