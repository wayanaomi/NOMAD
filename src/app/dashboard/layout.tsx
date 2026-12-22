import Link from "next/link";
import { redirect } from "next/navigation";
import { signOut } from "@/auth";
import { requireWorkspace } from "@/lib/session";

const navItems = [
  { href: "/dashboard", label: "Overview" },
  { href: "/dashboard/meta", label: "Meta connection" },
  { href: "/dashboard/products", label: "Products" },
  { href: "/dashboard/campaigns", label: "Campaigns" },
  { href: "/dashboard/conversations", label: "Conversations" },
  { href: "/dashboard/analytics", label: "Analytics" },
  { href: "/dashboard/subscription", label: "Subscription" },
  { href: "/dashboard/settings", label: "Settings" },
];

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { workspace } = await requireWorkspace();

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 flex h-screen w-64 shrink-0 flex-col self-start border-r border-border bg-surface px-4 py-6">
        <Link href="/" className="mb-8 px-2 text-lg font-semibold tracking-tight text-ink">
          nomad<span className="text-accent">.</span>
        </Link>
        <nav className="flex flex-1 flex-col gap-1">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-md px-3 py-2 text-sm font-medium text-ink-muted hover:bg-paper hover:text-ink"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="border-t border-border pt-4">
          <p className="truncate px-3 text-xs text-ink-muted">{workspace.name}</p>
          <form
            action={async () => {
              "use server";
              await signOut({ redirectTo: "/" });
              redirect("/");
            }}
          >
            <button
              type="submit"
              className="mt-1 w-full rounded-md px-3 py-2 text-left text-sm font-medium text-ink-muted hover:bg-paper hover:text-ink"
            >
              Sign out
            </button>
          </form>
        </div>
      </aside>
      <main className="min-w-0 flex-1 bg-paper px-8 py-8">{children}</main>
    </div>
  );
}
