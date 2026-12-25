import { prisma } from "@/lib/db";
import { Card, Badge } from "@/components/ui/card";

export const dynamic = "force-dynamic";

const naira = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  maximumFractionDigits: 0,
});

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export default async function AdminOverviewPage() {
  const now = new Date();

  const [
    totalUsers,
    totalWorkspaces,
    activeSubscriptions,
    pendingSubscriptions,
    verifiedPayments,
    recentActivity,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.workspace.count(),
    prisma.subscription.count({
      where: {
        status: "ACTIVE",
        paymentMode: { in: ["LIVE", "MANUAL"] },
        currentPeriodEnd: { gt: now },
      },
    }),
    prisma.subscription.count({
      where: { status: "PENDING" },
    }),
    prisma.subscriptionPayment.aggregate({
      where: { status: "VERIFIED", paymentMode: "LIVE" },
      _sum: { amount: true },
      _count: true,
    }),
    prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 8,
      include: {
        user: {
          select: { name: true, email: true },
        },
      },
    }),
  ]);

  const metrics = [
    {
      label: "Registered users",
      value: totalUsers.toLocaleString("en-NG"),
      description: "All registered accounts",
    },
    {
      label: "Workspaces",
      value: totalWorkspaces.toLocaleString("en-NG"),
      description: "Existing customer workspaces",
    },
    {
      label: "Active Premium",
      value: activeSubscriptions.toLocaleString("en-NG"),
      description: "Currently within paid or granted period",
    },
    {
      label: "Pending subscriptions",
      value: pendingSubscriptions.toLocaleString("en-NG"),
      description: "Awaiting payment or activation",
    },
  ];

  return (
    <div className="mx-auto w-full max-w-7xl min-w-0">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
            NOMAD control centre
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            Administration
          </h1>
          <p className="mt-2 text-sm text-ink-muted">
            Platform activity and account management overview.
          </p>
        </div>
        <p className="text-xs text-ink-muted">
          Updated {formatDate(now)}
        </p>
      </div>

      <section className="mt-6 grid grid-cols-1 gap-3 sm:mt-8 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        {metrics.map((metric) => (
          <Card key={metric.label} className="p-4 sm:p-6">
            <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
              {metric.label}
            </p>
            <p className="mt-3 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
              {metric.value}
            </p>
            <p className="mt-2 text-xs leading-relaxed text-ink-muted">
              {metric.description}
            </p>
          </Card>
        ))}
      </section>

      <section className="mt-5 grid min-w-0 gap-4 lg:mt-6 lg:grid-cols-3">
        <Card className="min-w-0 p-4 sm:p-6 lg:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-ink">
                Subscription revenue
              </h2>
              <p className="mt-1 text-xs text-ink-muted">
                Verified Live NOMAD Premium payments only. Test payments are excluded.
              </p>
            </div>
            <Badge tone="success">Verified records</Badge>
          </div>

          <p className="mt-6 break-words text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            {naira.format(Number(verifiedPayments._sum.amount ?? 0))}
          </p>
          <p className="mt-2 text-sm text-ink-muted">
            {verifiedPayments._count.toLocaleString("en-NG")} verified payment
            {verifiedPayments._count === 1 ? "" : "s"}
          </p>
        </Card>

        <Card className="p-4 sm:p-6">
          <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
            Premium subscription
          </p>
          <p className="mt-3 text-2xl font-semibold text-ink sm:text-3xl">
            ₦25,000
          </p>
          <p className="mt-2 text-sm text-ink-muted">
            Monthly price per individual account.
          </p>
          <div className="mt-5 border-t border-border pt-4">
            <p className="text-xs text-ink-muted">
              Manual grants do not count as revenue.
            </p>
          </div>
        </Card>
      </section>

      <section className="mt-5 sm:mt-6">
        <Card className="min-w-0 p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-ink">
                Recent platform activity
              </h2>
              <p className="mt-1 text-xs text-ink-muted">
                Latest recorded audit events.
              </p>
            </div>
            <Badge>{recentActivity.length} records</Badge>
          </div>

          {recentActivity.length === 0 ? (
            <div className="mt-6 rounded-md border border-dashed border-border bg-surface px-5 py-10 text-center">
              <p className="text-sm font-medium text-ink">
                No audit activity recorded
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                Events will appear here when recorded by the platform.
              </p>
            </div>
          ) : (
            <>
              {/* Mobile activity cards */}
              <div className="mt-5 space-y-3 md:hidden">
                {recentActivity.map((event) => (
                  <article
                    key={event.id}
                    className="min-w-0 rounded-lg border border-border p-3"
                  >
                    <p className="break-words text-sm font-semibold text-ink">
                      {event.action}
                    </p>
                    <div className="mt-2 grid grid-cols-2 gap-3">
                      <div className="min-w-0">
                        <p className="text-[11px] text-ink-muted">Entity</p>
                        <p className="mt-1 break-words text-xs text-ink">
                          {event.entityType}
                        </p>
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] text-ink-muted">Actor</p>
                        <p className="mt-1 break-all text-xs text-ink">
                          {event.user?.email ?? "System / unavailable"}
                        </p>
                      </div>
                      <div className="col-span-2">
                        <p className="text-[11px] text-ink-muted">Date</p>
                        <p className="mt-1 text-xs text-ink">
                          {formatDate(event.createdAt)}
                        </p>
                      </div>
                    </div>
                  </article>
                ))}
              </div>

              {/* Desktop activity table */}
              <div className="mt-5 hidden overflow-x-auto md:block">
                <table className="w-full min-w-[600px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-border text-xs text-ink-muted">
                      <th className="pb-3 pr-4 font-medium">Action</th>
                      <th className="pb-3 pr-4 font-medium">Entity</th>
                      <th className="pb-3 pr-4 font-medium">Actor</th>
                      <th className="pb-3 font-medium">Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentActivity.map((event) => (
                      <tr
                        key={event.id}
                        className="border-b border-border last:border-0"
                      >
                        <td className="break-words py-3 pr-4 font-medium text-ink">
                          {event.action}
                        </td>
                        <td className="py-3 pr-4 text-ink-muted">
                          {event.entityType}
                        </td>
                        <td className="break-all py-3 pr-4 text-ink-muted">
                          {event.user?.email ?? "System / unavailable"}
                        </td>
                        <td className="py-3 text-xs text-ink-muted">
                          {formatDate(event.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </Card>
      </section>
    </div>
  );
}
