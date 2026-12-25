import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireSuperAdmin } from "@/lib/admin";
import { Card, Badge } from "@/components/ui/card";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 20;

type Props = {
  searchParams: Promise<{ page?: string; status?: string }>;
};

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function statusTone(status: string) {
  if (status === "VERIFIED") return "success" as const;
  if (status === "PENDING") return "warning" as const;
  if (status === "FAILED" || status === "REFUNDED") return "danger" as const;
  return "default" as const;
}

export default async function AdminPaymentsPage({ searchParams }: Props) {
  await requireSuperAdmin();

  const params = await searchParams;
  const requestedPage = Math.max(1, Number(params.page) || 1);
  const status = ["PENDING", "VERIFIED", "FAILED", "REFUNDED"].includes(
    params.status ?? "",
  )
    ? params.status
    : undefined;

  const where = status
    ? {
        status: status as
          | "PENDING"
          | "VERIFIED"
          | "FAILED"
          | "REFUNDED",
      }
    : {};

  const [totalCount, verifiedTotals, pendingCount] = await Promise.all([
    prisma.subscriptionPayment.count({ where }),
    prisma.subscriptionPayment.aggregate({
      where: { status: "VERIFIED", paymentMode: "LIVE" },
      _sum: { amount: true },
      _count: true,
    }),
    prisma.subscriptionPayment.count({ where: { status: "PENDING" } }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const page = Math.min(requestedPage, totalPages);

  const payments = await prisma.subscriptionPayment.findMany({
    where,
    orderBy: { createdAt: "desc" },
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    include: {
      subscription: {
        select: {
          user: {
            select: { name: true, email: true },
          },
        },
      },
    },
  });

  const filterUrl = (nextPage: number) => {
    const query = new URLSearchParams();
    query.set("page", String(nextPage));
    if (status) query.set("status", status);
    return `/admin/payments?${query.toString()}`;
  };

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
          Subscription payments
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-muted">
          Payments made for NOMAD Premium subscriptions. Customer product
          purchases and complimentary admin grants are excluded.
        </p>
      </div>

      <section className="mt-6 grid gap-3 sm:mt-7 sm:grid-cols-3 sm:gap-4">
        <Card className="p-4 sm:p-6">
          <p className="text-xs uppercase tracking-wide text-ink-muted">
            Verified Live subscription revenue
          </p>
          <p className="mt-3 break-words text-2xl font-semibold text-ink sm:text-3xl">
            ₦{Number(verifiedTotals._sum.amount ?? 0).toLocaleString("en-NG")}
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            {verifiedTotals._count} verified Live payment records
          </p>
        </Card>

        <Card className="p-4 sm:p-6">
          <p className="text-xs uppercase tracking-wide text-ink-muted">
            Pending payments
          </p>
          <p className="mt-3 text-2xl font-semibold text-ink sm:text-3xl">
            {pendingCount}
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            Awaiting verification
          </p>
        </Card>

        <Card className="p-4 sm:p-6">
          <p className="text-xs uppercase tracking-wide text-ink-muted">
            Records displayed
          </p>
          <p className="mt-3 text-2xl font-semibold text-ink sm:text-3xl">
            {totalCount}
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            {status ? `${status} filter applied` : "All payment statuses"}
          </p>
        </Card>
      </section>

      <Card className="mt-5 min-w-0 p-3 sm:mt-6 sm:p-6">
        <div className="flex flex-col gap-3">
          <h2 className="text-base font-semibold text-ink">Payment records</h2>
          <div className="flex flex-wrap gap-2 text-xs">
            <Link
              href="/admin/payments"
              className={`rounded-md border px-3 py-2 ${
                !status
                  ? "border-ink bg-ink text-paper"
                  : "border-border text-ink"
              }`}
            >
              All
            </Link>
            {["VERIFIED", "PENDING", "FAILED", "REFUNDED"].map((item) => (
              <Link
                key={item}
                href={`/admin/payments?status=${item}`}
                className={`rounded-md border px-3 py-2 ${
                  status === item
                    ? "border-ink bg-ink text-paper"
                    : "border-border text-ink"
                }`}
              >
                {item}
              </Link>
            ))}
          </div>
        </div>

        {payments.length === 0 ? (
          <div className="py-12 text-center">
            <p className="font-medium text-ink">No payment records found</p>
            <p className="mt-1 text-sm text-ink-muted">
              Verified subscription payments will appear here when recorded.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile payment cards */}
            <div className="mt-5 space-y-3 md:hidden">
              {payments.map((payment) => (
                <article
                  key={payment.id}
                  className="min-w-0 rounded-lg border border-border p-3"
                >
                  <div className="flex min-w-0 items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="break-words text-sm font-semibold text-ink">
                        {payment.subscription?.user.name ??
                          "Unlinked subscription"}
                      </p>
                      <p className="mt-1 break-all text-xs text-ink-muted">
                        {payment.subscription?.user.email ??
                          "No linked account"}
                      </p>
                    </div>
                    <Badge tone={statusTone(payment.status)}>
                      {payment.status}
                    </Badge>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-3 border-t border-border pt-3">
                    <div className="min-w-0">
                      <p className="text-[11px] text-ink-muted">Amount</p>
                      <p className="mt-1 break-words text-sm font-semibold text-ink">
                        {payment.currency}{" "}
                        {Number(payment.amount).toLocaleString("en-NG")}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-ink-muted">Provider</p>
                      <p className="mt-1 text-sm text-ink">
                        {payment.provider}
                      </p>
                    </div>
                    <div className="col-span-2 min-w-0">
                      <p className="text-[11px] text-ink-muted">Reference</p>
                      <p className="mt-1 break-all font-mono text-xs text-ink-muted">
                        {payment.providerReference}
                      </p>
                    </div>
                    <div className="col-span-2">
                      <p className="text-[11px] text-ink-muted">Date</p>
                      <p className="mt-1 text-xs text-ink">
                        {formatDate(payment.createdAt)}
                      </p>
                      {payment.verifiedAt && (
                        <p className="mt-1 text-xs text-ink-muted">
                          Verified: {formatDate(payment.verifiedAt)}
                        </p>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>

            {/* Desktop payment table */}
            <div className="mt-5 hidden overflow-x-auto md:block">
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-ink-muted">
                    <th className="pb-3 pr-4 font-medium">Account</th>
                    <th className="pb-3 pr-4 font-medium">Reference</th>
                    <th className="pb-3 pr-4 font-medium">Provider / Mode</th>
                    <th className="pb-3 pr-4 font-medium">Amount</th>
                    <th className="pb-3 pr-4 font-medium">Status</th>
                    <th className="pb-3 font-medium">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((payment) => (
                    <tr
                      key={payment.id}
                      className="border-b border-border last:border-0"
                    >
                      <td className="py-4 pr-4">
                        <p className="font-medium text-ink">
                          {payment.subscription?.user.name ??
                            "Unlinked subscription"}
                        </p>
                        <p className="mt-1 text-xs text-ink-muted">
                          {payment.subscription?.user.email ??
                            "No linked account"}
                        </p>
                      </td>
                      <td className="break-all py-4 pr-4 font-mono text-xs text-ink-muted">
                        {payment.providerReference}
                      </td>
                      <td className="py-4 pr-4 text-ink">
                        {payment.provider} · {payment.paymentMode}
                      </td>
                      <td className="py-4 pr-4 font-medium text-ink">
                        {payment.currency}{" "}
                        {Number(payment.amount).toLocaleString("en-NG")}
                      </td>
                      <td className="py-4 pr-4">
                        <Badge tone={statusTone(payment.status)}>
                          {payment.status}
                        </Badge>
                      </td>
                      <td className="py-4 text-xs text-ink-muted">
                        {formatDate(payment.createdAt)}
                        {payment.verifiedAt && (
                          <p className="mt-1">
                            Verified: {formatDate(payment.verifiedAt)}
                          </p>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <p className="text-xs text-ink-muted">
            Page {page} of {totalPages}
          </p>
          <div className="flex gap-2">
            {page > 1 && (
              <Link
                href={filterUrl(page - 1)}
                className="rounded-md border border-border px-3 py-2 text-xs"
              >
                Previous
              </Link>
            )}
            {page < totalPages && (
              <Link
                href={filterUrl(page + 1)}
                className="rounded-md border border-border px-3 py-2 text-xs"
              >
                Next
              </Link>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}
