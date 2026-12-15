import { AIProviderNotConfiguredError, AIProviderRequestError } from "./types";
import type { AICompletionInput, AIProvider } from "./types";

/** OpenAI Chat Completions adapter — no SDK dependency, plain REST. */
export class OpenAIProvider implements AIProvider {
  readonly name = "openai";

  private get apiKey(): string {
    const key = process.env.OPENAI_API_KEY;
    if (!key) throw new AIProviderNotConfiguredError("openai", "OPENAI_API_KEY");
    return key;
  }

  private get model(): string {
    return process.env.OPENAI_MODEL ?? "gpt-4o-mini";
  }

  async generateText(input: AICompletionInput): Promise<string> {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        temperature: input.temperature ?? 0.4,
        max_tokens: input.maxOutputTokens ?? 1200,
        messages: [
          { role: "system", content: input.system },
          { role: "user", content: input.prompt },
        ],
      }),
    });

    if (!response.ok) {
      const body = await response.text();
      throw new AIProviderRequestError("openai", `${response.status} ${body}`);
    }

    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== "string") {
      throw new AIProviderRequestError("openai", "No content returned.");
    }
    return content;
  }
}
