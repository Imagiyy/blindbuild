import Anthropic from "@anthropic-ai/sdk";
import type { Debrief } from "@bb/shared";
import type { DebriefInput } from "../game/debriefAdapter.js";
import { buildSystemPrompt, buildUserPayload } from "./prompt.js";
import { templateDebrief } from "./template.js";
import { extractJsonObject, validateAndNormalizeDebrief } from "./validate.js";

export const DEFAULT_LLM_MODEL = "claude-haiku-5-5";
export const DEFAULT_DEBRIEF_TIMEOUT_MS = 8000;
const MAX_ATTEMPTS = 2;
const MAX_TOKENS = 900;

export interface TextContentBlockLike {
  type: string;
  text?: string;
}

export interface MessagesResponseLike {
  content: readonly TextContentBlockLike[];
}

export interface AnthropicMessagesClient {
  messages: {
    create: (
      params: {
        model: string;
        max_tokens: number;
        system: string;
        messages: { role: "user"; content: string }[];
      },
      options?: { signal?: AbortSignal },
    ) => Promise<MessagesResponseLike>;
  };
}

export interface GenerateDebriefOptions {
  model?: string;
  enabled?: boolean;
  apiKey?: string;
  timeoutMs?: number;
  client?: AnthropicMessagesClient;
}

function isLlmEnabled(explicit?: boolean): boolean {
  if (explicit !== undefined) return explicit;
  const raw = process.env.LLM_ENABLED?.trim().toLowerCase();
  if (!raw) return true;
  return raw !== "false" && raw !== "0" && raw !== "off" && raw !== "no";
}

function extractTextFromResponse(response: MessagesResponseLike): string {
  return response.content
    .filter((block): block is { type: "text"; text: string } => {
      return block.type === "text" && typeof block.text === "string";
    })
    .map((block) => block.text)
    .join("\n")
    .trim();
}

function isAbortLikeError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  return err.name === "AbortError" || err.name === "APIUserAbortError";
}

async function callWithTimeout(
  client: AnthropicMessagesClient,
  params: {
    model: string;
    system: string;
    userContent: string;
  },
  timeoutMs: number,
): Promise<MessagesResponseLike> {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, timeoutMs);
  timer.unref?.();

  try {
    return await client.messages.create(
      {
        model: params.model,
        max_tokens: MAX_TOKENS,
        system: params.system,
        messages: [{ role: "user", content: params.userContent }],
      },
      { signal: controller.signal },
    );
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Generates a validated coaching Debrief using Anthropic Claude, with:
 * - LLM_ENABLED gate + API key check
 * - 8s overall AbortController timeout
 * - 1 retry on invalid JSON or schema validation failure
 * - deterministic templateDebrief fallback on any error/timeout
 *
 * Matches `DebriefProvider` in `server/src/game/debriefAdapter.ts`.
 */
export async function generateDebrief(
  input: DebriefInput,
  options: GenerateDebriefOptions = {},
): Promise<Debrief> {
  if (!isLlmEnabled(options.enabled)) {
    return templateDebrief(input);
  }

  const apiKey = options.apiKey ?? process.env.ANTHROPIC_API_KEY?.trim();
  const client: AnthropicMessagesClient | null =
    options.client ?? (apiKey ? new Anthropic({ apiKey }) : null);

  if (!client) {
    return templateDebrief(input);
  }

  const model = options.model?.trim() || process.env.LLM_MODEL?.trim() || DEFAULT_LLM_MODEL;
  const timeoutMs = options.timeoutMs ?? DEFAULT_DEBRIEF_TIMEOUT_MS;
  const deadline = Date.now() + timeoutMs;
  const system = buildSystemPrompt(input.level, input.viHints);

  let retryNote: string | undefined;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    const remainingMs = deadline - Date.now();
    if (remainingMs <= 0) {
      console.warn("[debrief] timed out before LLM attempt; using template fallback");
      return templateDebrief(input);
    }

    let response: MessagesResponseLike;
    try {
      response = await callWithTimeout(
        client,
        {
          model,
          system,
          userContent: buildUserPayload(input, retryNote),
        },
        remainingMs,
      );
    } catch (err) {
      if (isAbortLikeError(err)) {
        console.warn("[debrief] LLM request timed out; using template fallback");
      } else {
        console.warn("[debrief] LLM request failed; using template fallback");
      }
      return templateDebrief(input);
    }

    try {
      const text = extractTextFromResponse(response);
      const parsedJson = extractJsonObject(text);
      return validateAndNormalizeDebrief(parsedJson, input, "llm");
    } catch (validationErr) {
      if (attempt < MAX_ATTEMPTS) {
        const message =
          validationErr instanceof Error ? validationErr.message : "Invalid JSON output";
        retryNote = `Your previous reply failed JSON validation (${message}). Return strictly valid JSON only.`;
        continue;
      }
      console.warn("[debrief] LLM returned invalid JSON twice; using template fallback");
      return templateDebrief(input);
    }
  }

  return templateDebrief(input);
}
