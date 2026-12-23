import { requireWorkspace } from "@/lib/session";
import { getSubscriptionAccess } from "@/lib/subscription";
import { Card } from "@/components/ui/card";

function formatDate(date: Date | null | undefined) {
  if (!date) return "Not available";

  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

export default async function SubscriptionPage() {
  const { userId } = await requireWorkspace();
  const { subscription, hasPremium, displayStatus } =
    await getSubscriptionAccess(userId);

  const statusLabels: Record<string, string> = {
    FREE: "Free plan",
    PENDING: "Payment pending",
    ACTIVE: "Active",
    PAST_DUE: "Payment overdue",
    CANCELED: "Canceled",
    EXPIRED: "Expired",
  };

  return (
    <div className="w-full max-w-2xl min-w-0 space-y-5 sm:space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-ink">Subscription</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Manage your NOMAD plan and view your subscription status.
        </p>
      </div>

      <Card className="min-w-0 p-4 sm:p-6">
        <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
          Current plan
        </p>

        <div className="mt-3 flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-xl font-semibold text-ink">
              {hasPremium ? "NOMAD Premium" : "NOMAD Free"}
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              {hasPremium
                ? "Your account currently has Premium access."
                : "Your account is currently on the Free plan."}
            </p>
          </div>

          <span className="rounded-full border border-border px-3 py-1 text-xs font-medium text-ink">
            {statusLabels[displayStatus] ?? displayStatus}
          </span>
        </div>
      </Card>

      <Card className="min-w-0 p-4 sm:p-6">
        <h2 className="text-sm font-semibold text-ink">
          Subscription details
        </h2>

        <dl className="mt-4 space-y-4">
          <div className="flex flex-col justify-between gap-1 sm:flex-row sm:gap-4">
            <dt className="text-sm text-ink-muted">Subscription status</dt>
            <dd className="text-sm font-medium text-ink">
              {statusLabels[displayStatus] ?? displayStatus}
            </dd>
          </div>

          <div className="flex flex-col justify-between gap-1 sm:flex-row sm:gap-4">
            <dt className="text-sm text-ink-muted">Billing provider</dt>
            <dd className="text-sm font-medium text-ink">
              {subscription?.provider ?? "None"}
            </dd>
          </div>

          <div className="flex flex-col justify-between gap-1 sm:flex-row sm:gap-4">
            <dt className="text-sm text-ink-muted">Subscription amount</dt>
            <dd className="text-sm font-medium text-ink">
              {subscription
                ? `₦${Number(subscription.amount).toLocaleString("en-NG")}`
                : "—"}
            </dd>
          </div>

          <div className="flex flex-col justify-between gap-1 sm:flex-row sm:gap-4">
            <dt className="text-sm text-ink-muted">Start date</dt>
            <dd className="text-sm font-medium text-ink">
              {formatDate(subscription?.currentPeriodStart)}
            </dd>
          </div>

          <div className="flex flex-col justify-between gap-1 sm:flex-row sm:gap-4">
            <dt className="text-sm text-ink-muted">Expiry date</dt>
            <dd className="text-sm font-medium text-ink">
              {formatDate(subscription?.currentPeriodEnd)}
            </dd>
          </div>

          {subscription?.cancelAtPeriodEnd && (
            <div className="rounded-md border border-border p-3 text-sm text-ink-muted">
              Your subscription is scheduled to end at the end of the current
              billing period.
            </div>
          )}

          {subscription?.provider === "MANUAL" &&
            subscription.manualGrantReason && (
              <div className="border-t border-border pt-4">
                <dt className="text-xs font-medium uppercase tracking-wide text-ink-muted">
                  Grant information
                </dt>
                <dd className="mt-1 text-sm text-ink">
                  {subscription.manualGrantReason}
                </dd>
              </div>
            )}
        </dl>
      </Card>

      {!hasPremium && (
        <Card className="min-w-0 p-4 sm:p-6">
          <h2 className="text-lg font-semibold text-ink">
            Upgrade to NOMAD Premium
          </h2>
          <p className="mt-2 text-sm text-ink-muted">
            Premium is planned to include advanced AI campaign optimization,
            enhanced audience recommendations and advanced performance
            insights.
          </p>
          <p className="mt-4 text-xl font-semibold text-ink">
            ₦25,000
            <span className="text-sm font-normal text-ink-muted">
              {" "}/ month
            </span>
          </p>
          <p className="mt-2 text-xs text-ink-muted">
            Online subscription checkout is not available yet. Payment
            activation will be introduced after the Selar integration is
            verified.
          </p>
        </Card>
      )}
    </div>
  );
}
