import Link from "next/link";
import { requireWorkspace } from "@/lib/session";
import { listWorkspaceProducts } from "@/lib/services/product-service";
import { Card, EmptyState, Badge } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

const statusTone = {
  DRAFT: "default",
  ACTIVE: "success",
  ARCHIVED: "default",
} as const;

export default async function ProductsPage() {
  const { workspace } = await requireWorkspace();
  const products = await listWorkspaceProducts(workspace.id);

  return (
    <div className="w-full max-w-3xl min-w-0">
      <div className="flex flex-col items-stretch justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Products</h1>
          <p className="mt-1 text-sm text-ink-muted">
            What you&apos;re selling. Nomad&apos;s AI advertising copy and sales replies are
            grounded in this information.
          </p>
        </div>
        <Link href="/dashboard/products/new">
          <Button>Add product</Button>
        </Link>
      </div>

      {products.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            title="No products yet"
            description="Add a digital product, physical product, or service to advertise and sell."
            action={
              <Link href="/dashboard/products/new">
                <Button>Add your first product</Button>
              </Link>
            }
          />
        </div>
      ) : (
        <div className="mt-8 space-y-3">
          {products.map((product) => (
            <Link key={product.id} href={`/dashboard/products/${product.id}`}>
              <Card className="flex min-w-0 flex-wrap items-center justify-between gap-3 hover:border-ink/30">
                <div>
                  <p className="text-sm font-medium text-ink">{product.name}</p>
                  <p className="text-xs text-ink-muted">
                    {product.type} · {product.category}
                  </p>
                </div>
                <Badge tone={statusTone[product.status]}>{product.status}</Badge>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
