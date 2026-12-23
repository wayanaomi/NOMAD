import Link from "next/link";
import { notFound } from "next/navigation";
import { requireWorkspace } from "@/lib/session";
import { prisma } from "@/lib/db";
import { Card, Badge } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { activateProductAction } from "@/lib/actions/product-actions";

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { workspace } = await requireWorkspace();
  const { id } = await params;

  const product = await prisma.product.findFirst({
    where: { id, workspaceId: workspace.id },
    include: { faqs: true, campaigns: true },
  });
  if (!product) notFound();

  async function activate() {
    "use server";
    await activateProductAction(product!.id);
  }

  return (
    <div className="w-full max-w-2xl min-w-0">
      <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold text-ink">{product.name}</h1>
          <p className="mt-1 text-sm text-ink-muted">
            {product.type} · {product.category}
          </p>
        </div>
        <Badge tone={product.status === "ACTIVE" ? "success" : "default"}>{product.status}</Badge>
      </div>

      <Card className="mt-6 min-w-0 p-4 sm:p-6">
        <p className="text-sm text-ink">{product.description}</p>
        {product.price && (
          <p className="mt-3 text-sm text-ink-muted">
            Price: {Number(product.price).toLocaleString()} {product.currency}
          </p>
        )}
        {product.checkoutUrl && (
          <p className="mt-1 break-all text-sm text-ink-muted">Checkout: {product.checkoutUrl}</p>
        )}
      </Card>

      <div className="mt-6 flex flex-col items-stretch gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        {product.status === "DRAFT" && (
          <form action={activate}>
            <Button type="submit">Activate product</Button>
          </form>
        )}
        <Link href={`/dashboard/campaigns/new?productId=${product.id}`}>
          <Button variant="secondary">Build advertising strategy</Button>
        </Link>
      </div>

      <div className="mt-8">
        <h2 className="text-sm font-semibold text-ink">Campaigns</h2>
        {product.campaigns.length === 0 ? (
          <p className="mt-2 text-sm text-ink-muted">No campaigns created for this product yet.</p>
        ) : (
          <div className="mt-3 space-y-2">
            {product.campaigns.map((campaign) => (
              <Link key={campaign.id} href={`/dashboard/campaigns/${campaign.id}`}>
                <Card className="flex min-w-0 flex-wrap items-center justify-between gap-3 hover:border-ink/30">
                  <p className="text-sm font-medium text-ink">{campaign.name}</p>
                  <Badge>{campaign.status}</Badge>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
