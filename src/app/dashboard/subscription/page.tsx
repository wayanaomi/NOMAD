import { requireWorkspace } from "@/lib/session";
import { getSubscriptionAccess } from "@/lib/subscription";
import { Card } from "@/components/ui/card";
import { UpgradeButton } from "./upgrade-button";
import { CancelRenewalButton } from "./cancel-renewal-button";

function formatDate(date: Date | null | undefined) {
  if (!date) return "Not available";

  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

export default async function SubscriptionPage({
  searchParams,
}: {
  searchParams: Promise<{ payment?: string }>;
}) {
  const { userId } = await requireWorkspace();
  const params = await searchParams;
  const premiumCheckoutEnabled = process.env.ENABLE_PAYSTACK_PREMIUM === "true";
  const { subscription, hasPremium, displayStatus, canCancelRenewal } =
    await getSubscriptionAccess(userId);

  const statusLabels: Record<string, string> = {
    FREE: "Free plan",
    PENDING: "Payment pending",
    ACTIVE: "Active",
    PAST_DUE: "Payment overdue",
    CANCELED: "Canceled",
    EXPIRED: "Expired",
    TEST_ONLY: "Test subscription (no live access)",
  };

  return (
    <div className="w-full max-w-2xl min-w-0 space-y-5 sm:space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-ink">Subscription</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Manage your NOMAD plan and view your subscription status.
        </p>
      </div>

      {params.payment ? ({
        "success": (
          <Card className="border border-border p-4">
            <h2 className="text-sm font-semibold text-ink">Payment verified</h2>
            <p className="mt-1 text-sm text-ink-muted">Your NOMAD Premium subscription is active.</p>
          </Card>
        ),
        "checkout_pending": (
          <Card className="border border-border p-4">
            <h2 className="text-sm font-semibold text-ink">Payment awaiting confirmation</h2>
            <p className="mt-1 text-sm text-ink-muted">
              We&apos;re checking the status of your previous payment with Paystack.
              Please don&apos;t make another payment while verification is in progress.
              Refresh this page shortly to check your subscription status.
            </p>
          </Card>
        ),
        "cancellation-pending": (
          <Card className="border border-border p-4">
            <h2 className="text-sm font-semibold text-ink">Renewal canceled</h2>
            <p className="mt-1 text-sm text-ink-muted">
              Your subscription will not renew. Your existing Premium access remains available until the expiry date shown below.
            </p>
          </Card>
        ),
        "verification_failed": (
          <Card className="border border-border p-4">
            <h2 className="text-sm font-semibold text-ink">Payment verification failed</h2>
            <p className="mt-1 text-sm text-ink-muted">We could not verify this payment. If you were charged, contact support before trying again.</p>
          </Card>
        ),
        "payment_not_found": (
          <Card className="border border-border p-4">
            <h2 className="text-sm font-semibold text-ink">Payment not found</h2>
            <p className="mt-1 text-sm text-ink-muted">We could not find a payment associated with this account.</p>
          </Card>
        ),
        "payment_not_pending": (
          <Card className="border border-border p-4">
            <h2 className="text-sm font-semibold text-ink">Payment not pending</h2>
            <p className="mt-1 text-sm text-ink-muted">This payment is no longer awaiting verification.</p>
          </Card>
        ),
        "invalid_reference": (
          <Card className="border border-border p-4">
            <h2 className="text-sm font-semibold text-ink">Invalid payment reference</h2>
            <p className="mt-1 text-sm text-ink-muted">The payment reference is invalid.</p>
          </Card>
        ),
        "sign_in_required": (
          <Card className="border border-border p-4">
            <h2 className="text-sm font-semibold text-ink">Sign in required</h2>
            <p className="mt-1 text-sm text-ink-muted">Sign in to view your subscription.</p>
          </Card>
        ),
      }[params.payment] ?? null) : null}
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

          {subscription?.provider === "PAYSTACK" && (
            <div className="flex flex-col justify-between gap-1 sm:flex-row sm:gap-4">
              <dt className="text-sm text-ink-muted">Payment environment</dt>
              <dd className="text-sm font-medium text-ink">{subscription.paymentMode}</dd>
            </div>
          )}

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
              <p className="font-medium text-ink">Automatic renewal is canceled.</p>
              <p className="mt-1">
                Your Premium access remains available until {formatDate(subscription.currentPeriodEnd)}.
                No further renewal payment should be collected.
              </p>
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

      {hasPremium && canCancelRenewal && (
          <Card className="min-w-0 p-4 sm:p-6">
            <h2 className="text-sm font-semibold text-ink">
              Manage renewal
            </h2>
            <p className="mt-2 text-sm text-ink-muted">
              You can stop future monthly payments at any time. Your current
              Premium access will remain active until the expiry date above.
            </p>
            <div className="mt-4">
              <CancelRenewalButton />
            </div>
          </Card>
        )}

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
          {premiumCheckoutEnabled ? (
            <div className="mt-5">
              <UpgradeButton />
              <p className="mt-2 text-xs text-ink-muted">
                Secure recurring monthly payment through Paystack.
                Your Premium access activates after payment verification.
              </p>
            </div>
          ) : (
            <p className="mt-2 text-xs text-ink-muted">
              Online Premium checkout is temporarily unavailable.
            </p>
          )}
        </Card>
      )}
    </div>
  );
}
