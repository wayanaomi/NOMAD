"use client";

import { useActionState } from "react";
import { createProductAction } from "@/lib/actions/product-actions";
import { Input, Label, FieldError } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ActionState } from "@/lib/actions/auth-actions";

const initialState: ActionState = {};

export default function NewProductPage() {
  const [state, formAction] = useActionState(createProductAction, initialState);

  return (
    <div className="w-full max-w-xl min-w-0">
      <h1 className="text-2xl font-semibold text-ink">Add a product</h1>
      <p className="mt-1 text-sm text-ink-muted">
        This information grounds both the AI advertising copy and the AI sales agent — be
        specific and accurate.
      </p>

      <form action={formAction} className="mt-8 space-y-4">
        <div>
          <Label htmlFor="name">Name</Label>
          <Input id="name" name="name" required />
        </div>
        <div>
          <Label htmlFor="type">Type</Label>
          <select
            id="type"
            name="type"
            required
            className="w-full rounded-md border border-border bg-paper px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
          >
            <option value="DIGITAL">Digital product</option>
            <option value="PHYSICAL">Physical product</option>
            <option value="SERVICE">Service</option>
          </select>
        </div>
        <div>
          <Label htmlFor="category">Category</Label>
          <Input id="category" name="category" placeholder="e.g. Online course, Skincare" required />
        </div>
        <div>
          <Label htmlFor="description">Description</Label>
          <textarea
            id="description"
            name="description"
            required
            rows={5}
            className="w-full rounded-md border border-border bg-paper px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
          />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="price">Price</Label>
            <Input id="price" name="price" type="number" step="0.01" min="0" />
          </div>
          <div>
            <Label htmlFor="currency">Currency</Label>
            <Input id="currency" name="currency" placeholder="NGN" maxLength={3} />
          </div>
        </div>
        <div>
          <Label htmlFor="imageUrl">Product image URL (optional, HTTPS recommended)</Label>
          <Input id="imageUrl" name="imageUrl" type="url" placeholder="https://..." />
          <p className="mt-1 text-xs text-ink-muted">This image will be used by default for generated ad variations. You can replace it per variation later.</p>
        </div>
        <div>
          <Label htmlFor="checkoutUrl">Checkout link (optional)</Label>
          <Input id="checkoutUrl" name="checkoutUrl" type="url" placeholder="https://" />
        </div>
        <div>
          <Label htmlFor="deliveryUrl">Delivery link (optional)</Label>
          <Input id="deliveryUrl" name="deliveryUrl" type="url" placeholder="https://" />
        </div>
        <FieldError>{state.error}</FieldError>
        <SubmitButton pendingText="Saving…">Save product</SubmitButton>
      </form>
    </div>
  );
}
