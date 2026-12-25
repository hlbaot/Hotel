import { createOpenAI } from "@ai-sdk/openai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { embed } from "ai";
import { z } from "zod";
export const semanticConfigured = () =>
  !!(
    process.env.EMBEDDING_MODEL &&
    process.env.AI_API_KEY &&
    ["openai", "google"].includes(process.env.AI_PROVIDER ?? "")
  );
export function semanticText(input: string) {
  return input
    .replace(/\S+@\S+|(?:\+?\d[ .()-]?){9,}|https?:\/\/\S+/gi, "")
    .slice(0, 400);
}
export async function vectorOf(input: string) {
  const { EMBEDDING_MODEL: model, AI_API_KEY: apiKey } = process.env;
  if (!semanticConfigured() || !model || !apiKey) return null;
  try {
    const options: Pick<
      Parameters<typeof embed>[0],
      "model" | "providerOptions"
    > =
      process.env.AI_PROVIDER === "google"
        ? {
            model: createGoogleGenerativeAI({ apiKey }).embedding(model),
            providerOptions: { google: { outputDimensionality: 1536 } },
          }
        : {
            model: createOpenAI({ apiKey }).embedding(model),
            providerOptions: { openai: { dimensions: 1536 } },
          };
    const result = await embed({
      ...options,
      value: semanticText(input),
      maxRetries: 0,
      abortSignal: AbortSignal.timeout(2400),
    });
    return (
      "[" +
      z
        .array(z.number().finite())
        .length(1536)
        .parse(result.embedding)
        .join(",") +
      "]"
    );
  } catch {
    return null;
  }
}
