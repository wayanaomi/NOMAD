import { OpenAIProvider } from "./openai-provider";
import { AnthropicProvider } from "./anthropic-provider";
import { AIProviderNotConfiguredError } from "./types";
import type { AIProvider } from "./types";

export * from "./types";

/**
 * Returns the configured AI provider. Throws AIProviderNotConfiguredError if
 * neither provider has credentials set — callers must catch this and show a
 * graceful "AI is not configured" state, never a fake response.
 */
export function getAIProvider(): AIProvider {
  const selected = (process.env.AI_PROVIDER ?? "openai").toLowerCase();

  if (selected === "anthropic") return new AnthropicProvider();
  if (selected === "openai") return new OpenAIProvider();

  throw new AIProviderNotConfiguredError(selected, "AI_PROVIDER must be 'openai' or 'anthropic'");
}
