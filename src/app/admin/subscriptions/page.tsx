import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireSuperAdmin } from "@/lib/admin";
import { Card, Badge } from "@/components/ui/card";
import { grantPremium, revokeManualPremium } from "./actions";

export const dynamic = "force-dynamic";

type Props = {
  searchParams: Promise<{ updated?: string }>;
};

function formatDate(date: Date | null) {
  if (!date) return "—";

  return new Intl.DateTimeFormat("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function statusTone(status: string) {
  if (status === "ACTIVE") return "success" as const;
  if (status === "PAST_DUE" || status === "PENDING") return "warning" as const;
  if (status === "CANCELED" || status === "EXPIRED") return "danger" as const;
  return "default" as const;
}

export default async function AdminSubscriptionsPage({ searchParams }: Props) {
  await requireSuperAdmin();

  const params = await searchParams;
  const now = new Date();

  const [subscriptions, users] = await Promise.all([
    prisma.subscription.findMany({
      orderBy: { updatedAt: "desc" },
      take: 100,
      include: {
        user: { select: { id: true, name: true, email: true } },
        grantedBy: { select: { name: true, email: true } },
        payments: {
          orderBy: { createdAt: "desc" },
          take: 3,
          select: {
            id: true,
            providerReference: true,
            amount: true,
            currency: true,
            status: true,
            paymentMode: true,
            verifiedAt: true,
            createdAt: true,
          },
        },
      },
    }),
    prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
      select: {
        id: true,
        name: true,
        email: true,
        subscriptions: { select: { provider: true, paymentMode: true, status: true, currentPeriodEnd: true } },
      },
    }),
  ]);

  const eligibleUsers = users.filter((user) =>
    !user.subscriptions.some((sub) => sub.provider === "PAYSTACK" && sub.paymentMode === "LIVE" && sub.status === "ACTIVE" && !!sub.currentPeriodEnd && sub.currentPeriodEnd > now)
  );

  const activeCount = subscriptions.filter(
    (sub) =>
      (sub.paymentMode === "LIVE" || sub.paymentMode === "MANUAL") &&
      sub.status === "ACTIVE" &&
      !!sub.currentPeriodEnd &&
      sub.currentPeriodEnd > now
  ).length;

  return (
    <div className="mx-auto w-full max-w-7xl min-w-0">
      <div>
        <Link
          href="/admin"
          className="text-xs font-medium text-ink-muted hover:text-ink"
        >
          ← Administration
        </Link>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
          Premium subscriptions
        </h1>
        <p className="mt-2 text-sm text-ink-muted">
          Review subscription records and manage audited manual access grants.
        </p>
      </div>

      {params.updated && (
        <div className="mt-5 rounded-md border border-border bg-surface px-4 py-3 text-sm text-ink">
          {params.updated === "grant"
            ? "Manual Premium grant saved and recorded."
            : "Manual Premium access revoked and recorded."}
        </div>
      )}

      <section className="mt-6 grid gap-3 sm:mt-7 sm:grid-cols-3 sm:gap-4">
        <Card className="p-4 sm:p-6">
          <p className="text-xs uppercase tracking-wide text-ink-muted">
            Subscription records
          </p>
          <p className="mt-3 text-3xl font-semibold text-ink">
            {subscriptions.length}
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            Latest 100 records
          </p>
        </Card>
        <Card className="p-4 sm:p-6">
          <p className="text-xs uppercase tracking-wide text-ink-muted">
            Active Premium
          </p>
          <p className="mt-3 text-3xl font-semibold text-ink">
            {activeCount}
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            Active status and unexpired period
          </p>
        </Card>
        <Card className="p-4 sm:p-6">
          <p className="text-xs uppercase tracking-wide text-ink-muted">
            Monthly price
          </p>
          <p className="mt-3 text-3xl font-semibold text-ink">
            ₦25,000
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            Per account
          </p>
        </Card>
      </section>

      <Card className="mt-5 min-w-0 p-4 sm:mt-6 sm:p-6">
        <h2 className="text-lg font-semibold text-ink">
          Grant Premium access
        </h2>
        <p className="mt-1 text-sm text-ink-muted">
          Manual grants require a reason and create no payment or revenue record.
        </p>

        <form action={grantPremium} className="mt-5 grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2">
          <label className="grid gap-2 text-sm font-medium text-ink">
            User account
            <select
              name="userId"
              required
              defaultValue=""
              className="w-full min-w-0 rounded-md border border-border bg-paper px-3 py-2.5 text-sm"
            >
              <option value="" disabled>
                Select an account
              </option>
              {eligibleUsers.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name} — {user.email}
                </option>
              ))}
            </select>
            <span className="text-xs font-normal text-ink-muted">
              Showing up to 200 recent accounts. Provider-managed subscriptions
              are excluded.
            </span>
          </label>

          <label className="grid gap-2 text-sm font-medium text-ink">
            Grant duration
            <select
              name="duration"
              required
              defaultValue="30"
              className="w-full min-w-0 rounded-md border border-border bg-paper px-3 py-2.5 text-sm"
            >
              <option value="30">30 days</option>
              <option value="90">90 days</option>
              <option value="365">1 year (365 days)</option>
              <option value="custom">Custom duration</option>
            </select>
            <span className="text-xs font-normal text-ink-muted">
              For custom grants, enter the duration in days below.
            </span>
          </label>

          <label className="grid gap-2 text-sm font-medium text-ink">
            Custom duration (days)
            <input
              type="number"
              name="customDays"
              min="1"
              max="3650"
              placeholder="Only needed for custom duration"
              className="w-full min-w-0 rounded-md border border-border bg-paper px-3 py-2.5 text-sm"
            />
          </label>

          <label className="grid gap-2 text-sm font-medium text-ink md:col-span-2">
            Reason for grant
            <textarea
              name="reason"
              required
              minLength={8}
              maxLength={500}
              rows={3}
              placeholder="Explain why this account is receiving complimentary Premium access."
              className="w-full min-w-0 rounded-md border border-border bg-paper px-3 py-2.5 text-sm"
            />
          </label>

          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={eligibleUsers.length === 0}
              className="w-full rounded-md bg-ink px-5 py-2.5 text-sm font-medium text-paper hover:bg-ink/90 disabled:opacity-50 sm:w-auto"
            >
              Grant Premium
            </button>
          </div>
        </form>
      </Card>

      <Card className="mt-5 min-w-0 p-4 sm:mt-6 sm:p-6">
        <h2 className="text-lg font-semibold text-ink">
          Subscription records
        </h2>
        <p className="mt-1 text-sm text-ink-muted">
          Existing records only. No sample subscriptions or payment entries are created.
        </p>

        {subscriptions.length === 0 ? (
          <div className="py-12 text-center">
            <p className="font-medium text-ink">No subscriptions yet</p>
            <p className="mt-1 text-sm text-ink-muted">
              Real subscription records will appear here when created.
            </p>
          </div>
        ) : (
          <div className="mt-5 space-y-5">
            {subscriptions.map((subscription) => {
              const active =
                subscription.status === "ACTIVE" &&
                !!subscription.currentPeriodEnd &&
                subscription.currentPeriodEnd > now;

              return (
                <div
                  key={subscription.id}
                  className="min-w-0 rounded-lg border border-border p-3 sm:p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-ink">
                        {subscription.user.name}
                      </p>
                      <p className="mt-1 text-xs text-ink-muted">
                        {subscription.user.email}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Badge tone={statusTone(subscription.status)}>
                        {subscription.status}
                      </Badge>
                      <Badge>
                        {subscription.provider}
                      </Badge>
                      {active && <Badge tone="success">Access active</Badge>}
                    </div>
                  </div>

                  <div className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
                    <div>
                      <p className="text-xs text-ink-muted">Period starts</p>
                      <p className="mt-1 text-ink">
                        {formatDate(subscription.currentPeriodStart)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-ink-muted">Period ends</p>
                      <p className="mt-1 text-ink">
                        {formatDate(subscription.currentPeriodEnd)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-ink-muted">Amount</p>
                      <p className="mt-1 text-ink">
                        {subscription.currency}{" "}
                        {Number(subscription.amount).toLocaleString("en-NG")}
                      </p>
                    </div>
                  </div>

                  {subscription.provider === "MANUAL" && (
                    <div className="mt-4 rounded-md bg-surface p-3">
                      <p className="text-xs font-medium text-ink">
                        Manual grant reason
                      </p>
                      <p className="mt-1 text-sm text-ink-muted">
                        {subscription.manualGrantReason ?? "No reason recorded"}
                      </p>
                      <p className="mt-2 text-xs text-ink-muted">
                        Granted by: {subscription.grantedBy?.email ?? "Unavailable"}
                      </p>
                    </div>
                  )}

                  {subscription.payments.length > 0 && (
                    <div className="mt-4 border-t border-border pt-3">
                      <p className="text-xs font-semibold text-ink">
                        Linked payment records
                      </p>
                      <div className="mt-2 space-y-2">
                        {subscription.payments.map((payment) => (
                          <div
                            key={payment.id}
                            className="flex flex-wrap justify-between gap-2 text-xs text-ink-muted"
                          >
                            <span>
                              {payment.providerReference} · {payment.status}
                            </span>
                            <span>
                              {payment.currency}{" "}
                              {Number(payment.amount).toLocaleString("en-NG")}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {subscription.provider === "MANUAL" && active && (
                    <form
                      action={revokeManualPremium}
                      className="mt-4 grid gap-3 border-t border-border pt-4"
                    >
                      <input
                        type="hidden"
                        name="subscriptionId"
                        value={subscription.id}
                      />
                      <label className="grid gap-2 text-xs font-medium text-ink">
                        Revocation reason
                        <input
                          name="reason"
                          required
                          minLength={8}
                          maxLength={500}
                          placeholder="Explain why access is being revoked"
                          className="w-full min-w-0 rounded-md border border-border bg-paper px-3 py-2 text-sm font-normal"
                        />
                      </label>
                      <div>
                        <button
                          type="submit"
                          className="w-full rounded-md border border-danger px-4 py-2.5 text-xs font-medium text-danger hover:bg-danger/5 sm:w-auto"
                        >
                          Revoke manual access
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
