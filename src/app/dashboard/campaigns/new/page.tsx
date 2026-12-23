import { requireWorkspace } from "@/lib/session";
import { prisma } from "@/lib/db";
import { notFound } from "next/navigation";
import { CampaignStrategyForm } from "./strategy-form";

export default async function NewCampaignPage({
  searchParams,
}: {
  searchParams: Promise<{ productId?: string }>;
}) {
  const { workspace } = await requireWorkspace();
  const { productId } = await searchParams;
  if (!productId) notFound();

  const product = await prisma.product.findFirst({
    where: { id: productId, workspaceId: workspace.id },
  });
  if (!product) notFound();

  const adAccounts = await prisma.metaAdAccount.findMany({
    where: { metaIntegration: { workspaceId: workspace.id } },
  });

  return (
    <div className="w-full max-w-2xl min-w-0">
      <h1 className="text-2xl font-semibold text-ink">Build an advertising strategy</h1>
      <p className="mt-1 text-sm text-ink-muted">
        Describe your goal for <strong>{product.name}</strong> in plain language. Nomad will
        propose an audience, budget, and ad copy for you to review.
      </p>

      <CampaignStrategyForm
        productId={product.id}
        productName={product.name}
        adAccounts={adAccounts.map((a) => ({ id: a.id, name: a.name, isSelected: a.isSelected }))}
      />
    </div>
  );
}
