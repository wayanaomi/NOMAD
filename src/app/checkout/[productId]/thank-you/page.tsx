export default function ThankYouPage() {
  return (
    <div className="mx-auto flex min-h-screen w-full max-w-md flex-col items-center justify-center px-6 py-12 text-center">
      <h1 className="text-xl font-semibold text-ink">Thank you</h1>
      <p className="mt-2 text-sm text-ink-muted">
        If your payment was successful, you&apos;ll receive confirmation from the payment
        provider shortly. The seller will follow up with delivery details.
      </p>
    </div>
  );
}
