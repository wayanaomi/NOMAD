import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireSuperAdmin } from "@/lib/admin";
import { Card, Badge } from "@/components/ui/card";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 30;

type Props = {
  searchParams: Promise<{ page?: string; q?: string }>;
};

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export default async function AdminAuditPage({ searchParams }: Props) {
  await requireSuperAdmin();

  const params = await searchParams;
  const requestedPage = Math.max(1, Number(params.page) || 1);
  const query = (params.q ?? "").trim().slice(0, 100);

  const where = query
    ? {
        OR: [
          { action: { contains: query, mode: "insensitive" as const } },
          { entityType: { contains: query, mode: "insensitive" as const } },
          { entityId: { contains: query, mode: "insensitive" as const } },
          { user: { email: { contains: query, mode: "insensitive" as const } } },
          { user: { name: { contains: query, mode: "insensitive" as const } } },
        ],
      }
    : {};

  const totalCount = await prisma.auditLog.count({ where });
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const page = Math.min(requestedPage, totalPages);

  const logs = await prisma.auditLog.findMany({
    where,
    orderBy: { createdAt: "desc" },
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    include: {
      user: {
        select: { name: true, email: true },
      },
      workspace: {
        select: { name: true },
      },
    },
  });

  const pageUrl = (nextPage: number) => {
    const queryParams = new URLSearchParams();
    queryParams.set("page", String(nextPage));
    if (query) queryParams.set("q", query);
    return `/admin/audit?${queryParams.toString()}`;
  };

  return (
    <div className="mx-auto w-full max-w-7xl min-w-0">
      <div>
        <Link href="/admin" className="text-xs font-medium text-ink-muted hover:text-ink">
          ← Administration
        </Link>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
          Audit log
        </h1>
        <p className="mt-2 text-sm text-ink-muted">
          Recorded administrative, account and operational events. Entries are
          displayed from the existing audit records.
        </p>
      </div>

      <section className="mt-6 grid gap-3 sm:mt-7 sm:grid-cols-2 sm:gap-4">
        <Card>
          <p className="text-xs uppercase tracking-wide text-ink-muted">
            Matching audit records
          </p>
          <p className="mt-3 text-3xl font-semibold text-ink">{totalCount}</p>
        </Card>
        <Card>
          <p className="text-xs uppercase tracking-wide text-ink-muted">
            Current page
          </p>
          <p className="mt-3 text-3xl font-semibold text-ink">
            {page} / {totalPages}
          </p>
        </Card>
      </section>

      <Card className="mt-5 min-w-0 p-4 sm:mt-6 sm:p-6">
        <form method="GET" className="flex flex-col gap-3 sm:flex-row">
          <input
            type="search"
            name="q"
            defaultValue={query}
            placeholder="Search action, entity, account or ID..."
            className="min-w-0 flex-1 rounded-md border border-border bg-paper px-3 py-2.5 text-sm text-ink outline-none focus:border-ink"
          />
          <button
            type="submit"
            className="rounded-md bg-ink px-5 py-2.5 text-sm font-medium text-paper hover:bg-ink/90"
          >
            Search audit log
          </button>
          {query && (
            <Link
              href="/admin/audit"
              className="rounded-md border border-border px-5 py-2.5 text-center text-sm font-medium text-ink"
            >
              Clear
            </Link>
          )}
        </form>
      </Card>

      <Card className="mt-5 min-w-0 p-4 sm:p-6">
        {logs.length === 0 ? (
          <div className="py-12 text-center">
            <p className="font-medium text-ink">No audit records found</p>
            <p className="mt-1 text-sm text-ink-muted">
              Recorded events will appear here as they occur.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {logs.map((log) => (
              <article
                key={log.id}
                className="border-b border-border pb-5 last:border-0 last:pb-0"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-ink">{log.action}</p>
                    <p className="mt-1 text-xs text-ink-muted">
                      {formatDate(log.createdAt)}
                    </p>
                  </div>
                  <Badge>{log.entityType}</Badge>
                </div>

                <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-ink-muted">Actor</p>
                    <p className="mt-1 text-ink">
                      {log.user?.name ?? "System or deleted account"}
                    </p>
                    <p className="text-xs text-ink-muted">
                      {log.user?.email ?? "No linked account"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-ink-muted">Workspace</p>
                    <p className="mt-1 text-ink">
                      {log.workspace?.name ?? "No linked workspace"}
                    </p>
                  </div>
                </div>

                {log.entityId && (
                  <p className="mt-3 break-all text-xs text-ink-muted">
                    Entity ID: {log.entityId}
                  </p>
                )}

                {log.metadata != null && (
                  <details className="mt-3">
                    <summary className="cursor-pointer text-xs font-medium text-ink-muted">
                      View event metadata
                    </summary>
                    <pre className="mt-2 max-w-full overflow-x-auto rounded-md bg-surface p-3 text-xs text-ink-muted">
                      {JSON.stringify(log.metadata, null, 2)}
                    </pre>
                  </details>
                )}
              </article>
            ))}
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <p className="text-xs text-ink-muted">
            Page {page} of {totalPages}
          </p>
          <div className="flex gap-2">
            {page > 1 && (
              <Link
                href={pageUrl(page - 1)}
                className="rounded-md border border-border px-3 py-2 text-xs"
              >
                Previous
              </Link>
            )}
            {page < totalPages && (
              <Link
                href={pageUrl(page + 1)}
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
