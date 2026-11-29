# OpenRouter judge

A short addendum to the V0 spec. The whisper judge still grades as specified; only the key and the API route change.

## Intent

Paula has an OpenRouter subscription and wants to stop paying Anthropic directly for the Kingdom of Prod judge.

## In scope

- Route `POST /api/judge` and `npm run eval` through OpenRouter, using the same Anthropic TypeScript SDK and the same prompt, parser, and labels.
- Use model `anthropic/claude-haiku-5.5`.
- If structured `messages.parse` is not honoured, fall back to `messages.create` and `parseTier`.
- Exclude `evals/` from the app TypeScript project so Vercel can typecheck the app without a custom build command.

## Out of scope

- Changing the prompt, rubrics, or pass bar (20 of 20, or at least 80%).
- Adding the OpenRouter key to Vercel, or a production redeploy (done after this change is verified locally and merged).
- Prompt to Product or any other repo.
- Arize Phoenix (still optional, still local).

## Acceptance

1. The judge client is created with `baseURL` `https://openrouter.ai/api` and `OPENROUTER_API_KEY`. It does not read `ANTHROPIC_API_KEY`.
2. A local `npm run eval -- --local` agrees with the 20 hand-labelled answers at the existing bar.
3. Unit and browser tests pass. Browser tests still mock the judge.
4. `.env.example` and the README name `OPENROUTER_API_KEY`.
