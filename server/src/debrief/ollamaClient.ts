import type { AnthropicMessagesClient, MessagesResponseLike } from "./generateDebrief.js";

export const DEFAULT_OLLAMA_URL = "http://localhost:11434";
export const DEFAULT_OLLAMA_MODEL = "qwen2.5:3b";

interface OllamaChatResponse {
  message?: { content?: unknown };
}

type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

/**
 * Adapts a local Ollama server (free, no API key) to the same small
 * `messages.create` surface the debrief generator uses for Anthropic.
 * Uses Ollama's native `/api/chat` with `format: "json"` so small models
 * return a single JSON object; validation + template fallback still apply.
 */
export function createOllamaClient(
  baseUrl: string = DEFAULT_OLLAMA_URL,
  fetchImpl: FetchLike = fetch,
): AnthropicMessagesClient {
  const url = `${baseUrl.replace(/\/+$/, "")}/api/chat`;
  return {
    messages: {
      create: async (params, options): Promise<MessagesResponseLike> => {
        const res = await fetchImpl(url, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            model: params.model,
            stream: false,
            format: "json",
            keep_alive: "30m",
            options: { num_predict: params.max_tokens, temperature: 0.4 },
            messages: [{ role: "system", content: params.system }, ...params.messages],
          }),
          signal: options?.signal,
        });
        if (!res.ok) {
          throw new Error(`Ollama request failed with HTTP ${res.status}`);
        }
        const data = (await res.json()) as OllamaChatResponse;
        const text = typeof data.message?.content === "string" ? data.message.content : "";
        return { content: [{ type: "text", text }] };
      },
    },
  };
}
