"use client";

import { useActionState } from "react";
import {
  generateStrategyAction,
  createCampaignFromStrategyAction,
  type StrategyActionState,
} from "@/lib/actions/campaign-actions";
import { Input, Label, FieldError } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { Card } from "@/components/ui/card";

const initialState: StrategyActionState = {};

export function CampaignStrategyForm({
  productId,
  productName,
  adAccounts,
}: {
  productId: string;
  productName: string;
  adAccounts: Array<{ id: string; name: string; isSelected: boolean }>;
}) {
  const [state, formAction] = useActionState(generateStrategyAction, initialState);
  const strategy = state.strategy;

  return (
    <div className="mt-6 min-w-0 space-y-6 sm:mt-8 sm:space-y-8">
      <form action={formAction} className="space-y-4">
        <input type="hidden" name="productId" value={productId} />
        <div>
          <Label htmlFor="objective">What do you want this campaign to achieve?</Label>
          <textarea
            id="objective"
            name="objective"
            required
            rows={3}
            placeholder={`e.g. Generate sales for ${productName} from first-time buyers`}
            className="w-full rounded-md border border-border bg-paper px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
          />
        </div>
        <div>
          <Label htmlFor="audienceDescription">Who are you trying to reach? (optional)</Label>
          <textarea
            id="audienceDescription"
            name="audienceDescription"
            rows={2}
            placeholder="e.g. Men and women 25-45 interested in fashion and luxury goods"
            className="w-full rounded-md border border-border bg-paper px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
          />
        </div>
        <div>
          <Label htmlFor="targetLocation">Target location</Label>
          <Input id="targetLocation" name="targetLocation" defaultValue="Nigeria" required />
        </div>
        <FieldError>{state.error}</FieldError>
        <SubmitButton pendingText="Thinking…">Generate strategy</SubmitButton>
      </form>

      {strategy && (
        <Card className="min-w-0 space-y-4 p-4 sm:p-6">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
              Objective
            </p>
            <p className="text-sm text-ink">
              {strategy.objective} · {strategy.performanceGoal}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">Audience</p>
            <p className="text-sm text-ink">
              {strategy.audience.locations.join(", ")} · Ages {strategy.audience.ageMin}-
              {strategy.audience.ageMax}
            </p>
            <p className="text-sm text-ink-muted">
              Interests: {strategy.audience.interests.join(", ") || "—"}
            </p>
            <p className="mt-1 text-xs text-ink-muted">{strategy.audience.rationale}</p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">Budget</p>
            <p className="text-sm text-ink">
              {strategy.budgetRecommendation.dailyBudget} {strategy.budgetRecommendation.currency}
              /day for {strategy.budgetRecommendation.durationDays} days
            </p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
              Ad copy variations
            </p>
            <div className="mt-2 space-y-3">
              {strategy.adCopyVariations.map((variation, i) => (
                <div key={i} className="min-w-0 break-words rounded-md border border-border p-3">
                  <p className="text-xs font-medium text-accent">{variation.angle}</p>
                  <p className="mt-1 text-sm font-semibold text-ink">{variation.headline}</p>
                  <p className="text-sm text-ink-muted">{variation.primaryText}</p>
                  <p className="mt-1 text-xs text-ink-muted">CTA: {variation.callToAction}</p>
                </div>
              ))}
            </div>
          </div>

          {adAccounts.length === 0 ? (
            <p className="text-sm text-danger">
              Connect and select a Meta ad account before creating a campaign draft.
            </p>
          ) : (
            <form action={createCampaignFromStrategyAction} className="min-w-0 space-y-4 border-t border-border pt-4">
              <input type="hidden" name="productId" value={productId} />
              <input type="hidden" name="strategy" value={JSON.stringify(strategy)} />
              <div>
                <Label htmlFor="name">Campaign name</Label>
                <Input id="name" name="name" defaultValue={`${productName} — Campaign 1`} required />
              </div>
              <div>
                <Label htmlFor="adAccountId">Ad account</Label>
                <select
                  id="adAccountId"
                  name="adAccountId"
                  required
                  className="w-full rounded-md border border-border bg-paper px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                >
                  {adAccounts.map((account) => (
                    <option key={account.id} value={account.id}>
                      {account.name}
                      {account.isSelected ? " (selected)" : ""}
                    </option>
                  ))}
                </select>
              </div>
              <SubmitButton pendingText="Saving draft…">Save as draft campaign</SubmitButton>
            </form>
          )}
        </Card>
      )}
    </div>
  );
}
