import Link from "next/link";
import { signOut } from "@/auth";
import { requireSuperAdmin } from "@/lib/admin";

const navItems = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/subscriptions", label: "Subscriptions" },
  { href: "/admin/payments", label: "Payments" },
  { href: "/admin/audit", label: "Audit log" },
];

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const admin = await requireSuperAdmin();

  return (
    <div className="min-h-screen bg-paper md:flex">
      {/* Mobile header and expandable navigation */}
      <header className="sticky top-0 z-40 border-b border-border bg-surface md:hidden">
        <div className="flex items-center justify-between px-4 py-3">
          <Link
            href="/admin"
            className="text-xl font-semibold tracking-tight text-ink"
          >
            nomad<span className="text-accent">.</span>
          </Link>

          <details className="relative">
            <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 rounded-md border border-border bg-paper px-3 text-sm font-medium text-ink [&::-webkit-details-marker]:hidden">
              <span className="text-lg leading-none">☰</span>
              <span>Menu</span>
            </summary>

            <div className="absolute right-0 top-12 z-50 w-[min(18rem,calc(100vw-2rem))] rounded-lg border border-border bg-paper p-3 shadow-xl">
              <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-ink-muted">
                Administration
              </p>

              <nav className="flex flex-col gap-1">
                {navItems.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="rounded-md px-3 py-3 text-sm font-medium text-ink-muted hover:bg-surface hover:text-ink"
                  >
                    {item.label}
                  </Link>
                ))}
              </nav>

              <div className="mt-3 border-t border-border pt-3">
                <p className="truncate px-3 text-sm font-medium text-ink">
                  {admin.name}
                </p>
                <p className="truncate px-3 text-xs text-ink-muted">
                  {admin.email}
                </p>
                <p className="mt-2 px-3 text-[10px] font-semibold uppercase tracking-wider text-accent">
                  Super Admin
                </p>

                <form
                  action={async () => {
                    "use server";
                    await signOut({ redirectTo: "/" });
                  }}
                >
                  <button
                    type="submit"
                    className="mt-2 min-h-10 w-full rounded-md px-3 text-left text-sm font-medium text-ink-muted hover:bg-surface hover:text-ink"
                  >
                    Sign out
                  </button>
                </form>
              </div>
            </div>
          </details>
        </div>
      </header>

      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col self-start border-r border-border bg-surface px-4 py-6 md:flex">
        <Link
          href="/admin"
          className="mb-2 px-2 text-xl font-semibold tracking-tight text-ink"
        >
          nomad<span className="text-accent">.</span>
        </Link>

        <p className="mb-8 px-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-ink-muted">
          Administration
        </p>

        <nav className="flex flex-1 flex-col gap-1">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-md px-3 py-2.5 text-sm font-medium text-ink-muted transition-colors hover:bg-paper hover:text-ink"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="border-t border-border pt-4">
          <p className="truncate px-3 text-sm font-medium text-ink">
            {admin.name}
          </p>
          <p className="truncate px-3 text-xs text-ink-muted">
            {admin.email}
          </p>
          <p className="mt-2 px-3 text-[10px] font-semibold uppercase tracking-wider text-accent">
            Super Admin
          </p>

          <form
            action={async () => {
              "use server";
              await signOut({ redirectTo: "/" });
            }}
          >
            <button
              type="submit"
              className="mt-3 min-h-10 w-full rounded-md px-3 py-2 text-left text-sm font-medium text-ink-muted hover:bg-paper hover:text-ink"
            >
              Sign out
            </button>
          </form>
        </div>
      </aside>

      <main className="min-w-0 w-full flex-1 px-4 py-5 sm:px-6 sm:py-7 md:px-8 md:py-8 lg:px-10">
        {children}
      </main>
    </div>
  );
}
