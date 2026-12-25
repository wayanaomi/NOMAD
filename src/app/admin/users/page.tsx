import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireSuperAdmin } from "@/lib/admin";
import { Card, Badge } from "@/components/ui/card";
import { updateUserRole } from "./actions";

export const dynamic = "force-dynamic";

type Props = {
  searchParams: Promise<{
    q?: string;
    updated?: string;
  }>;
};

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en-NG", {
    dateStyle: "medium",
  }).format(date);
}

function isPremiumActive(subscriptions: { status: string; paymentMode: string; currentPeriodEnd: Date | null }[]) {
  const now = new Date();
  return subscriptions.some((subscription) =>
    (subscription.paymentMode === "LIVE" || subscription.paymentMode === "MANUAL") &&
    subscription.status === "ACTIVE" && !!subscription.currentPeriodEnd && subscription.currentPeriodEnd > now
  );
}

function RoleControl({
  userId,
  role,
}: {
  userId: string;
  role: string;
}) {
  return (
    <form action={updateUserRole} className="flex w-full items-center gap-2">
      <input type="hidden" name="userId" value={userId} />
      <select
        name="role"
        defaultValue={role}
        aria-label="Account role"
        className="min-w-0 flex-1 rounded-md border border-border bg-paper px-2 py-2 text-xs text-ink"
      >
        <option value="USER">User</option>
        <option value="SUPER_ADMIN">Super Admin</option>
      </select>
      <button
        type="submit"
        className="shrink-0 rounded-md border border-border px-3 py-2 text-xs font-medium text-ink hover:bg-surface"
      >
        Save
      </button>
    </form>
  );
}

export default async function AdminUsersPage({ searchParams }: Props) {
  const admin = await requireSuperAdmin();
  const params = await searchParams;
  const query = (params.q ?? "").trim().slice(0, 100);

  const users = await prisma.user.findMany({
    where: query
      ? {
          OR: [
            { name: { contains: query, mode: "insensitive" } },
            { email: { contains: query, mode: "insensitive" } },
          ],
        }
      : undefined,
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      emailVerifiedAt: true,
      createdAt: true,
      workspace: {
        select: { name: true },
      },
      subscriptions: {
        select: { status: true, paymentMode: true, currentPeriodEnd: true, provider: true },
      },
    },
  });

  return (
    <div className="mx-auto w-full max-w-7xl min-w-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Link
            href="/admin"
            className="text-xs font-medium text-ink-muted hover:text-ink"
          >
            ← Administration
          </Link>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            Users
          </h1>
          <p className="mt-2 max-w-xl text-sm text-ink-muted">
            Review registered accounts, workspaces and Premium access.
          </p>
        </div>
        <Badge>{users.length} accounts shown</Badge>
      </div>

      {params.updated === "1" && (
        <div className="mt-5 rounded-md border border-border bg-surface px-4 py-3 text-sm text-ink">
          User role updated and recorded in the audit log.
        </div>
      )}

      <Card className="mt-6 p-3 sm:p-6">
        <form method="GET" className="flex min-w-0 flex-col gap-3 sm:flex-row">
          <input
            type="search"
            name="q"
            defaultValue={query}
            placeholder="Search by name or email..."
            className="min-w-0 w-full flex-1 rounded-md border border-border bg-paper px-3 py-2.5 text-sm text-ink outline-none focus:border-ink"
          />
          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="submit"
              className="rounded-md bg-ink px-5 py-2.5 text-sm font-medium text-paper hover:bg-ink/90"
            >
              Search users
            </button>
            {query && (
              <Link
                href="/admin/users"
                className="rounded-md border border-border px-5 py-2.5 text-center text-sm font-medium text-ink"
              >
                Clear
              </Link>
            )}
          </div>
        </form>
      </Card>

      <Card className="mt-5 min-w-0 p-3 sm:p-6">
        {users.length === 0 ? (
          <div className="py-12 text-center">
            <p className="font-medium text-ink">No matching accounts</p>
            <p className="mt-1 text-sm text-ink-muted">
              Try another name or email address.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile account cards */}
            <div className="space-y-3 md:hidden">
              {users.map((user) => {
                const premiumActive = isPremiumActive(user.subscriptions);

                return (
                  <article
                    key={user.id}
                    className="min-w-0 rounded-lg border border-border bg-paper p-3"
                  >
                    <div className="min-w-0">
                      <p className="break-words text-sm font-semibold text-ink">
                        {user.name}
                      </p>
                      <p className="mt-1 break-all text-xs text-ink-muted">
                        {user.email}
                      </p>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-3">
                      <div className="min-w-0">
                        <p className="text-[11px] text-ink-muted">Workspace</p>
                        <p className="mt-1 break-words text-xs text-ink">
                          {user.workspace?.name ?? "No workspace"}
                        </p>
                      </div>

                      <div>
                        <p className="text-[11px] text-ink-muted">
                          Verification
                        </p>
                        <div className="mt-1">
                          {user.emailVerifiedAt ? (
                            <Badge tone="success">Verified</Badge>
                          ) : (
                            <Badge tone="warning">Unverified</Badge>
                          )}
                        </div>
                      </div>

                      <div>
                        <p className="text-[11px] text-ink-muted">Premium</p>
                        <div className="mt-1">
                          {premiumActive ? (
                            <Badge tone="success">Active</Badge>
                          ) : (
                            <Badge>Inactive</Badge>
                          )}
                        </div>
                      </div>

                      <div>
                        <p className="text-[11px] text-ink-muted">
                          Registered
                        </p>
                        <p className="mt-1 text-xs text-ink">
                          {formatDate(user.createdAt)}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 border-t border-border pt-3">
                      <p className="mb-2 text-[11px] text-ink-muted">Role</p>
                      {user.id === admin.id ? (
                        <Badge tone="success">You · Super Admin</Badge>
                      ) : (
                        <RoleControl userId={user.id} role={user.role} />
                      )}
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Desktop account table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-ink-muted">
                    <th className="pb-3 pr-4 font-medium">Account</th>
                    <th className="pb-3 pr-4 font-medium">Workspace</th>
                    <th className="pb-3 pr-4 font-medium">Verification</th>
                    <th className="pb-3 pr-4 font-medium">Premium</th>
                    <th className="pb-3 pr-4 font-medium">Role</th>
                    <th className="pb-3 font-medium">Registered</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((user) => {
                    const premiumActive = isPremiumActive(user.subscriptions);

                    return (
                      <tr
                        key={user.id}
                        className="border-b border-border last:border-0"
                      >
                        <td className="py-4 pr-4">
                          <p className="font-medium text-ink">{user.name}</p>
                          <p className="mt-1 text-xs text-ink-muted">
                            {user.email}
                          </p>
                        </td>
                        <td className="py-4 pr-4 text-ink-muted">
                          {user.workspace?.name ?? "No workspace"}
                        </td>
                        <td className="py-4 pr-4">
                          {user.emailVerifiedAt ? (
                            <Badge tone="success">Verified</Badge>
                          ) : (
                            <Badge tone="warning">Unverified</Badge>
                          )}
                        </td>
                        <td className="py-4 pr-4">
                          {premiumActive ? (
                            <Badge tone="success">Active</Badge>
                          ) : (
                            <Badge>Inactive</Badge>
                          )}
                        </td>
                        <td className="py-4 pr-4">
                          {user.id === admin.id ? (
                            <Badge tone="success">You · Super Admin</Badge>
                          ) : (
                            <RoleControl userId={user.id} role={user.role} />
                          )}
                        </td>
                        <td className="py-4 text-xs text-ink-muted">
                          {formatDate(user.createdAt)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}

        <p className="mt-5 border-t border-border pt-4 text-xs leading-relaxed text-ink-muted">
          Showing up to 100 accounts. Role changes are recorded in the audit
          log. Account suspension and deletion are not available in this
          interface.
        </p>
      </Card>
    </div>
  );
}
