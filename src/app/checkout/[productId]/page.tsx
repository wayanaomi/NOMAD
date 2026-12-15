import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { CheckoutForm } from "./checkout-form";

export default async function CheckoutPage({
  params,
}: {
  params: Promise<{ productId: string }>;
}) {
  const { productId } = await params;
  const product = await prisma.product.findFirst({ where: { id: productId, status: "ACTIVE" } });
  if (!product) notFound();

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-6 py-12">
      <h1 className="text-xl font-semibold text-ink">{product.name}</h1>
      <p className="mt-2 text-sm text-ink-muted">{product.description}</p>
      {product.price && (
        <p className="mt-4 text-2xl font-semibold text-ink">
          ₦{Number(product.price).toLocaleString()}
        </p>
      )}
      <CheckoutForm productId={product.id} />
    </div>
  );
}
