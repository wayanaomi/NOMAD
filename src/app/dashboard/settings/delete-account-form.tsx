"use client";

import { useActionState } from "react";
import {
  deleteAccountAction,
  type AccountDeletionState,
} from "@/lib/actions/account-deletion-actions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const initialState: AccountDeletionState = {};

export function DeleteAccountForm() {
  const [state, formAction, pending] = useActionState(
    deleteAccountAction,
    initialState
  );

  return (
    <Card className="min-w-0 border-danger/30 p-4 sm:p-6">
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-danger">
          Danger zone
        </p>
        <h2 className="mt-2 text-lg font-semibold text-ink">
          Delete your NOMAD account
        </h2>
        <p className="mt-2 text-sm text-ink-muted">
          This permanently deletes your account, workspace, products,
          conversations, local campaign records, Meta connection credentials,
          and associated workspace data.
        </p>
      </div>

      <div className="mt-4 space-y-2 text-sm text-ink-muted">
        <p>
          Your payment transaction records will be retained where required,
          with personal contact details and workspace references removed.
        </p>
        <p>
          Campaigns already created in Meta are not automatically deleted by
          NOMAD. You remain responsible for managing those campaigns in Meta.
        </p>
        <p>
          Deletion is blocked while a campaign is active or publishing.
        </p>
      </div>

      <form action={formAction} className="mt-6 min-w-0 space-y-4">
        <div>
          <label
            htmlFor="currentPassword"
            className="mb-1 block text-sm font-medium text-ink"
          >
            Current password
          </label>
          <input
            id="currentPassword"
            name="currentPassword"
            type="password"
            autoComplete="current-password"
            required
            className="w-full rounded-md border border-border bg-paper px-3 py-2 text-sm text-ink"
          />
        </div>

        <div>
          <label
            htmlFor="confirmation"
            className="mb-1 block text-sm font-medium text-ink"
          >
            Type DELETE MY ACCOUNT to confirm
          </label>
          <input
            id="confirmation"
            name="confirmation"
            type="text"
            autoComplete="off"
            required
            className="w-full rounded-md border border-border bg-paper px-3 py-2 text-sm text-ink"
          />
        </div>

        <label className="flex items-start gap-3 text-sm text-ink-muted">
          <input
            type="checkbox"
            name="acknowledgeMetaCampaigns"
            required
            className="mt-1"
          />
          <span>
            I understand that deleting NOMAD does not delete campaigns or
            other assets already held in my Meta account.
          </span>
        </label>

        {state.error && (
          <p role="alert" className="text-sm text-danger">
            {state.error}
          </p>
        )}

        <Button className="w-full sm:w-auto" type="submit" variant="danger" disabled={pending}>
          {pending ? "Deleting account..." : "Permanently delete account"}
        </Button>
      </form>
    </Card>
  );
}
