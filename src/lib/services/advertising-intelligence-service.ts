import { getAIProvider } from "@/lib/ai";
import { campaignStrategySchema, type CampaignStrategy } from "@/lib/ai/schemas";
import { prisma } from "@/lib/db";
import { lockActiveWorkspace } from "@/lib/services/workspace-lock";

export class AIOutputValidationError extends Error {
  constructor(details: string) {
    super(`The AI returned output that failed schema validation: ${details}`);
    this.name = "AIOutputValidationError";
  }
}

export interface BusinessBrief {
  businessName: string;
  productName: string;
  productType: "DIGITAL" | "PHYSICAL" | "SERVICE";
  category: string;
  description: string;
  price?: number;
  currency?: string;
  targetLocation: string;
  businessObjective: string;
  audienceDescription?: string;
}

const SYSTEM_PROMPT = `You are Nomad's advertising strategist. You convert a seller's plain-language
business goal into a Meta (Facebook/Instagram) advertising strategy.

Rules you must follow:
- Only recommend targeting options Meta's Ads Manager actually supports (locations, age range,
  interests, behaviors, exclusions). Never invent audience size numbers.
- Respect Meta's Special Ad Category restrictions (housing, employment, credit, and
  health-adjacent/social-issue categories have restricted targeting — age/gender/zip/interest
  targeting may be limited). If the category could be a Special Ad Category, say so in
  "reasoning" and keep the audience broad/compliant rather than exclusionary.
- Ad copy must be specific to the actual product/category and audience — never generic
  "Shop now and save!" filler.
- Respond with ONLY a single JSON object — no prose, no markdown fences — matching exactly this
  TypeScript shape:

{
  "objective": string,
  "conversionLocation": string,
  "performanceGoal": string,
  "audience": {
    "locations": string[],
    "ageMin": number,
    "ageMax": number,
    "interests": string[],
    "behaviors": string[],
    "exclusions": string[],
    "rationale": string
  },
  "budgetRecommendation": { "dailyBudget": number, "currency": string, "durationDays": number },
  "placementStrategy": string,
  "adCopyVariations": [
    { "angle": string, "headline": string, "primaryText": string, "description": string, "callToAction": string }
  ],
  "reasoning": string
}`;

function buildPrompt(brief: BusinessBrief): string {
  return [
    `Business: ${brief.businessName}`,
    `Product/service: ${brief.productName} (${brief.productType}, category: ${brief.category})`,
    `Description: ${brief.description}`,
    brief.price ? `Price: ${brief.price} ${brief.currency ?? ""}`.trim() : null,
    `Target location: ${brief.targetLocation}`,
    `Business objective: ${brief.businessObjective}`,
    brief.audienceDescription ? `Who they want to reach: ${brief.audienceDescription}` : null,
  ]
    .filter(Boolean)
    .join("\n");
}

function extractJson(raw: string): unknown {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start === -1 || end === -1) throw new AIOutputValidationError("No JSON object found.");
  return JSON.parse(raw.slice(start, end + 1));
}

/** Generates a validated campaign strategy. Throws rather than returning a fabricated shape. */
export async function generateCampaignStrategy(
  workspaceId: string,
  brief: BusinessBrief
): Promise<CampaignStrategy> {
  const provider = getAIProvider();
  const raw = await provider.generateText({
    system: SYSTEM_PROMPT,
    prompt: buildPrompt(brief),
    temperature: 0.5,
    maxOutputTokens: 1800,
  });

  const parsed = campaignStrategySchema.safeParse(extractJson(raw));
  if (!parsed.success) {
    throw new AIOutputValidationError(parsed.error.message);
  }

  await prisma.$transaction(async (tx) => {
    await lockActiveWorkspace(tx, workspaceId);

    await tx.aIRecommendation.create({
      data: {
        workspaceId,
        type: "STRATEGY",
        payload: parsed.data,
      },
    });
  });

  return parsed.data;
}
