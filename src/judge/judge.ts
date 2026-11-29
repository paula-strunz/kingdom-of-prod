import type Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { Quest } from "../content/schema";
import type { Tier } from "../engine/types";
import { parseTier, verdictSchema } from "./parse";
import { buildJudgePrompt, JUDGE_MODEL } from "./prompt";

export class JudgeError extends Error {}

/** Which Anthropic SDK method last produced a verdict. For the eval report. */
export type JudgeTransport = "parse" | "create";

let transport: JudgeTransport | undefined;

export function lastJudgeTransport(): JudgeTransport | undefined {
  return transport;
}

/**
 * Grades one whispered answer. Used by the endpoint and by the eval, so the
 * eval tests the shipped code path. Throws rather than return a default tier.
 *
 * Prefers structured `messages.parse`. If that call fails (for example when
 * OpenRouter does not honour `output_config`), falls back to
 * `messages.create` and `parseTier`.
 */
export async function judgeAnswer(
  client: Anthropic,
  quest: Quest,
  answer: string,
  options: { timeoutMs?: number; model?: string } = {},
): Promise<Tier> {
  transport = undefined;
  const { system, user } = buildJudgePrompt(quest, answer);
  const model = options.model ?? JUDGE_MODEL;
  const requestOptions = { timeout: options.timeoutMs ?? 6_000, maxRetries: 0 };

  try {
    const response = await client.messages.parse(
      {
        model,
        // Room for the model's brief thinking plus a one-field JSON answer.
        max_tokens: 1024,
        system,
        messages: [{ role: "user", content: user }],
        output_config: { effort: "low", format: zodOutputFormat(verdictSchema) },
      },
      requestOptions,
    );
    const tier = tierFromParsed(response.stop_reason, response.parsed_output);
    transport = "parse";
    return tier;
  } catch (error) {
    if (error instanceof JudgeError) throw error;
  }

  const response = await client.messages.create(
    {
      model,
      max_tokens: 1024,
      system: `${system}\n\nReply with only JSON: {"tier":"wise"|"muddled"|"poor"}.`,
      messages: [{ role: "user", content: user }],
    },
    requestOptions,
  );
  const tier = tierFromText(response.stop_reason, response.content);
  transport = "create";
  return tier;
}

function tierFromParsed(stopReason: string | null, parsed: unknown): Tier {
  if (stopReason !== "end_turn") {
    throw new JudgeError(`Judge stopped with ${stopReason}`);
  }
  const tier = parseTier(parsed);
  if (!tier) throw new JudgeError("Judge did not return a tier");
  return tier;
}

function tierFromText(
  stopReason: string | null,
  content: Anthropic.Messages.Message["content"],
): Tier {
  if (stopReason !== "end_turn") {
    throw new JudgeError(`Judge stopped with ${stopReason}`);
  }
  const text = content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("")
    .trim();
  const unfenced = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  const start = unfenced.indexOf("{");
  const end = unfenced.lastIndexOf("}");
  if (start === -1 || end <= start) {
    throw new JudgeError("Judge did not return a tier");
  }
  try {
    const tier = parseTier(JSON.parse(unfenced.slice(start, end + 1)));
    if (!tier) throw new JudgeError("Judge did not return a tier");
    return tier;
  } catch (error) {
    if (error instanceof JudgeError) throw error;
    throw new JudgeError("Judge did not return a tier");
  }
}
