import { z } from "zod";

const boundedText = (max: number) =>
  z.string().trim().min(1).max(max);

export const audienceRecommendationSchema = z
  .object({
    locations: z.array(boundedText(120)).min(1).max(50),
    ageMin: z.number().int().min(13).max(65),
    ageMax: z.number().int().min(13).max(65),
    interests: z.array(boundedText(120)).max(100).default([]),
    behaviors: z.array(boundedText(120)).max(100).default([]),
    exclusions: z.array(boundedText(120)).max(100).default([]),
    rationale: boundedText(3000),
  })
  .refine((audience) => audience.ageMin <= audience.ageMax, {
    message: "Minimum age cannot exceed maximum age.",
    path: ["ageMin"],
  });

export const adCopyVariationSchema = z.object({
  angle: boundedText(200),
  headline: z.string().trim().min(1).max(40),
  primaryText: z.string().trim().min(1).max(600),
  description: z.string().trim().max(125).optional(),
  callToAction: boundedText(40),
});

export const campaignStrategySchema = z.object({
  objective: boundedText(100),
  conversionLocation: boundedText(100),
  performanceGoal: boundedText(100),
  audience: audienceRecommendationSchema,
  budgetRecommendation: z.object({
    dailyBudget: z.number().finite().positive(),
    currency: z.string().trim().regex(/^[A-Z]{3}$/, {
      message: "Currency must be a three-letter uppercase currency code.",
    }),
    durationDays: z.number().int().positive(),
  }),
  placementStrategy: boundedText(1000),
  adCopyVariations: z.array(adCopyVariationSchema).min(1).max(5),
  reasoning: boundedText(3000),
});

export type CampaignStrategy = z.infer<typeof campaignStrategySchema>;
