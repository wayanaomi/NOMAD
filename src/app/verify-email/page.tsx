import Link from "next/link";
import { verifyEmailAction } from "@/lib/actions/auth-actions";

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  const verified = token ? await verifyEmailAction(token) : false;

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-sm flex-col justify-center px-6 py-12 text-center">
      <h1 className="text-xl font-semibold text-ink">
        {verified ? "Email verified" : "Verification link invalid or expired"}
      </h1>
      <p className="mt-2 text-sm text-ink-muted">
        {verified
          ? "Your email is confirmed. You can continue using your account."
          : "This link may have already been used or expired. You can request a new one from your account settings."}
      </p>
      <Link
        href="/dashboard"
        className="mt-6 text-sm font-medium text-ink underline underline-offset-4"
      >
        Go to dashboard
      </Link>
    </div>
  );
}
