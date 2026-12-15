import { AIProviderNotConfiguredError, AIProviderRequestError } from "./types";
import type { AICompletionInput, AIProvider } from "./types";

/** Anthropic Messages API adapter — no SDK dependency, plain REST. */
export class AnthropicProvider implements AIProvider {
  readonly name = "anthropic";

  private get apiKey(): string {
    const key = process.env.ANTHROPIC_API_KEY;
    if (!key) throw new AIProviderNotConfiguredError("anthropic", "ANTHROPIC_API_KEY");
    return key;
  }

  private get model(): string {
    return process.env.ANTHROPIC_MODEL ?? "claude-3-5-sonnet-latest";
  }

  async generateText(input: AICompletionInput): Promise<string> {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": this.apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: this.model,
        max_tokens: input.maxOutputTokens ?? 1200,
        temperature: input.temperature ?? 0.4,
        system: input.system,
        messages: [{ role: "user", content: input.prompt }],
      }),
    });

    if (!response.ok) {
      const body = await response.text();
      throw new AIProviderRequestError("anthropic", `${response.status} ${body}`);
    }

    const data = await response.json();
    const content = data?.content?.[0]?.text;
    if (typeof content !== "string") {
      throw new AIProviderRequestError("anthropic", "No content returned.");
    }
    return content;
  }
}
