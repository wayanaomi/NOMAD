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
      subscription: {
        select: {
          status: true,
          currentPeriodEnd: true,
          provider: true,
        },
      },
    },
  });

  return (
    <div className="mx-auto max-w-7xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link
            href="/admin"
            className="text-xs font-medium text-ink-muted hover:text-ink"
          >
            ← Administration
          </Link>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-ink">
            Users
          </h1>
          <p className="mt-2 text-sm text-ink-muted">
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

      <Card className="mt-7">
        <form method="GET" className="flex flex-col gap-3 sm:flex-row">
          <input
            type="search"
            name="q"
            defaultValue={query}
            placeholder="Search by name or email..."
            className="min-w-0 flex-1 rounded-md border border-border bg-paper px-3 py-2.5 text-sm text-ink outline-none focus:border-ink"
          />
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
        </form>
      </Card>

      <Card className="mt-5">
        {users.length === 0 ? (
          <div className="py-12 text-center">
            <p className="font-medium text-ink">No matching accounts</p>
            <p className="mt-1 text-sm text-ink-muted">
              Try another name or email address.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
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
                  const premiumActive =
                    user.subscription?.status === "ACTIVE" &&
                    !!user.subscription.currentPeriodEnd &&
                    user.subscription.currentPeriodEnd > new Date();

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
                          <form
                            action={updateUserRole}
                            className="flex items-center gap-2"
                          >
                            <input
                              type="hidden"
                              name="userId"
                              value={user.id}
                            />
                            <select
                              name="role"
                              defaultValue={user.role}
                              className="rounded-md border border-border bg-paper px-2 py-1.5 text-xs text-ink"
                            >
                              <option value="USER">User</option>
                              <option value="SUPER_ADMIN">Super Admin</option>
                            </select>
                            <button
                              type="submit"
                              className="rounded-md border border-border px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-surface"
                            >
                              Save
                            </button>
                          </form>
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
        )}

        <p className="mt-5 border-t border-border pt-4 text-xs text-ink-muted">
          Showing up to 100 accounts. Role changes are recorded in the audit
          log. Account suspension and deletion are not available in this
          interface.
        </p>
      </Card>
    </div>
  );
}
