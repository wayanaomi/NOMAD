import { z } from "zod";

export const audienceRecommendationSchema = z.object({
  locations: z.array(z.string()).min(1),
  ageMin: z.number().int().min(13).max(65),
  ageMax: z.number().int().min(13).max(65),
  interests: z.array(z.string()).default([]),
  behaviors: z.array(z.string()).default([]),
  exclusions: z.array(z.string()).default([]),
  rationale: z.string(),
});

export const adCopyVariationSchema = z.object({
  angle: z.string(),
  headline: z.string().max(40),
  primaryText: z.string().max(600),
  description: z.string().max(125).optional(),
  callToAction: z.string(),
});

export const campaignStrategySchema = z.object({
  objective: z.string(),
  conversionLocation: z.string(),
  performanceGoal: z.string(),
  audience: audienceRecommendationSchema,
  budgetRecommendation: z.object({
    dailyBudget: z.number().positive(),
    currency: z.string(),
    durationDays: z.number().int().positive(),
  }),
  placementStrategy: z.string(),
  adCopyVariations: z.array(adCopyVariationSchema).min(1).max(5),
  reasoning: z.string(),
});

export type CampaignStrategy = z.infer<typeof campaignStrategySchema>;
