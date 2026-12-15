export class AIProviderNotConfiguredError extends Error {
  constructor(provider: string, missingVar: string) {
    super(
      `AI provider "${provider}" is not configured: ${missingVar} is missing. ` +
        "Set the required AI_* / OPENAI_* / ANTHROPIC_* environment variables."
    );
    this.name = "AIProviderNotConfiguredError";
  }
}

export class AIProviderRequestError extends Error {
  constructor(provider: string, message: string) {
    super(`${provider} request failed: ${message}`);
    this.name = "AIProviderRequestError";
  }
}

export interface AICompletionInput {
  /** System instructions — identity, constraints, guardrails. */
  system: string;
  /** The user-facing prompt/content for this call. */
  prompt: string;
  /** Upper bound on response length. */
  maxOutputTokens?: number;
  /** Sampling temperature; lower = more deterministic (recommended for structured output). */
  temperature?: number;
}

/**
 * Provider-agnostic interface. Concrete adapters live in openai.ts / anthropic.ts.
 * Callers (advertising-intelligence-service, sales-agent-service) depend only
 * on this interface so the vendor can change without touching call sites.
 */
export interface AIProvider {
  readonly name: string;
  generateText(input: AICompletionInput): Promise<string>;
}
