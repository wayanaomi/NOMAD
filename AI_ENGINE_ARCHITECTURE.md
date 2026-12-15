# AI_ENGINE_ARCHITECTURE.md

## Provider abstraction

`src/lib/ai/` defines a single interface, `AIProvider.generateText(input)`, with two concrete
adapters (`OpenAIProvider`, `AnthropicProvider`) implemented as plain `fetch` calls against each
vendor's REST API — no vendor SDK dependency. `getAIProvider()` selects the adapter from
`AI_PROVIDER` (`openai` | `anthropic`) and throws `AIProviderNotConfiguredError` if the
corresponding API key env var is missing. No call site ever falls back to a fabricated response —
every caller must handle that error and show a "AI isn't configured yet" state.

## Two independent AI services, one shared provider

| Service | File | Responsibility |
|---|---|---|
| Advertising Intelligence | `lib/services/advertising-intelligence-service.ts` | Discover → Understand → Strategize → Generate (campaign strategy + ad copy) |
| Sales Agent | `lib/services/sales-agent-service.ts` | WhatsApp customer conversation, grounded strictly in one product's approved info |

They share `getAIProvider()` but have separate system prompts, separate guardrails, and separate
output contracts — the advertising engine never talks to customers, the sales agent never touches
campaign data.

## Structured output & validation

`campaignStrategySchema` (Zod, in `lib/ai/schemas.ts`) is the single contract the advertising
engine's output must satisfy: objective, conversion location, performance goal, audience
(locations/age range/interests/behaviors/exclusions + a written rationale), budget recommendation,
placement strategy, 1–5 ad copy variations, and an overall reasoning string.

`generateCampaignStrategy()`:
1. Builds a prompt from a `BusinessBrief` (business name, product, category, description, price,
   target location, objective, optional audience description).
2. Calls the provider with a system prompt that explicitly instructs the model to (a) only use
   Meta-supported targeting primitives, (b) flag Special Ad Category sensitivity rather than
   recommend restricted targeting, (c) write product/audience-specific copy, and (d) return
   *only* a JSON object matching the schema shape — no prose.
3. Extracts the first `{...}` block from the response and parses+validates it against
   `campaignStrategySchema`.
4. **Throws `AIOutputValidationError` if validation fails — it never passes through a
   best-effort/partially-valid object.** There is no fallback to a canned strategy.
5. On success, persists the validated strategy as an `AIRecommendation` (`type: STRATEGY`,
   `status: PENDING`) *before* returning it, so there's a permanent record of exactly what the AI
   proposed even if the user discards it.

## Human approval gate

The strategy returned by step 5 above is **not** a campaign yet. The user reviews it in the UI
(`/dashboard/campaigns/new`) and only then does `createCampaignFromStrategyAction` persist it as
a `DRAFT` `AdvertisingCampaign`. From there `approveCampaignAction` and `publishCampaignAction`
are two more explicit, separate user actions before anything reaches Meta. No code path lets the
AI skip from "I generated a strategy" straight to "it's live."

## Sales agent guardrails

`generateSalesReply()`'s system prompt is built around one hard constraint: the model may only
use the `SalesAgentContext` it's given (product name/description/price/checkout link/FAQs) and
the last 10 turns of conversation history — it is explicitly instructed never to invent product
claims, testimonials, guarantees, or payment confirmations, and to say "not sure, the seller will
follow up" rather than guess. This directly implements the PRD's "AI sales agent must never
invent..." requirement (§6 in the PRD deck).

## Why a hand-rolled JSON contract instead of a provider's native "structured outputs" API

OpenAI and Anthropic have different native structured-output mechanisms (JSON mode /
function-calling schemas vs. tool-use). Standardizing on "ask for JSON in the prompt + validate
with Zod on our side" keeps the two adapters interchangeable behind one interface without forking
request shapes per vendor. The tradeoff (slightly less reliable than a vendor's native
schema-constrained generation) is mitigated by low temperature (0.4–0.5) and strict Zod
validation with no silent fallback.

## Known limitations (tracked in IMPLEMENTATION_ROADMAP.md)

- No creative *image generation* provider is wired yet (PRD/directive Stage 5 "generate image
  advertisements using an appropriate image generation provider") — creatives are currently
  text-only (headline/primary text/description/CTA); `CampaignCreative.mediaUrl` exists in the
  schema for when this is added.
- No conversational multi-turn "Discover" intake UI yet — `generateStrategyAction` takes a
  single structured form submission (objective, audience description, location) rather than a
  free-flowing chat. `AIConversation`/`AIConversationMessage` models exist for this but aren't
  wired to a UI yet.
