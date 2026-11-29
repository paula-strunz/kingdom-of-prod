import Anthropic from "@anthropic-ai/sdk";

/** OpenRouter's Anthropic-compatible root. The SDK appends /v1/messages. */
export const OPENROUTER_BASE_URL = "https://openrouter.ai/api";

export class JudgeConfigError extends Error {}

/** The judge client used by the endpoint and the eval. */
export function createJudgeClient(): Anthropic {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey) {
    throw new JudgeConfigError("OPENROUTER_API_KEY is not set");
  }
  return new Anthropic({
    apiKey,
    baseURL: OPENROUTER_BASE_URL,
  });
}
