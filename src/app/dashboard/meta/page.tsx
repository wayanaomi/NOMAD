import { requireWorkspace } from "@/lib/session";
import { prisma } from "@/lib/db";
import { Card, EmptyState, Badge } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  selectAdAccountAction,
  disconnectMetaAction,
  syncAdAccountsAction,
  selectMetaPageAction,
} from "@/lib/actions/meta-actions";

export default async function MetaConnectionPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; connected?: string }>;
}) {
  const { workspace } = await requireWorkspace();
  const { error, connected } = await searchParams;

  const integration = await prisma.metaIntegration.findUnique({
    where: { workspaceId: workspace.id },
    include: { adAccounts: true, pages: true },
  });

  return (
    <div className="w-full max-w-3xl min-w-0">
      <h1 className="text-2xl font-semibold text-ink">Meta connection</h1>
      <p className="mt-1 text-sm text-ink-muted">
        Connect your own Meta account to let Nomad read and publish campaigns on your behalf.
      </p>

      {error === "not_configured" && (
        <p className="mt-4 rounded-md bg-danger/10 px-3 py-2 text-sm text-danger">
          Meta integration isn&apos;t configured on this deployment yet (missing META_APP_ID /
          META_APP_SECRET / META_OAUTH_REDIRECT_URI). Contact your administrator.
        </p>
      )}
      {error === "invalid_state" && (
        <p className="mt-4 rounded-md bg-danger/10 px-3 py-2 text-sm text-danger">
          That connection attempt could not be verified. Please try connecting again.
        </p>
      )}
      {error === "connect_failed" && (
        <p className="mt-4 rounded-md bg-danger/10 px-3 py-2 text-sm text-danger">
          We couldn&apos;t complete the connection to Meta. Please try again.
        </p>
      )}
      {connected === "1" && (
        <p className="mt-4 rounded-md bg-success/10 px-3 py-2 text-sm text-success">
          Meta account connected.
        </p>
      )}

      {!integration || integration.status !== "CONNECTED" ? (
        <div className="mt-6">
          <EmptyState
            title="No Meta account connected"
            description="You'll be redirected to Meta to log in and grant advertising permissions. Nomad requests advertising and Page permissions required to prepare and publish ads."
            action={
              <a href="/api/meta/oauth/start">
                <Button>Connect Meta account</Button>
              </a>
            }
          />
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          <Card className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-medium text-ink">Connection status</p>
              <p className="mt-1 text-sm text-ink-muted">
                Connected
                {integration.lastSyncedAt &&
                  ` · last synced ${integration.lastSyncedAt.toLocaleString()}`}
              </p>
            </div>
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
              <form action={syncAdAccountsAction}>
                <Button variant="secondary" type="submit">
                  Sync ad accounts
                </Button>
              </form>
              <form action={disconnectMetaAction}>
                <Button variant="danger" type="submit">
                  Disconnect
                </Button>
              </form>
            </div>
          </Card>

          <div>
            <h2 className="text-sm font-semibold text-ink">Ad accounts</h2>
            {integration.adAccounts.length === 0 ? (
              <p className="mt-2 text-sm text-ink-muted">
                No ad accounts returned yet. Try syncing ad accounts above.
              </p>
            ) : (
              <div className="mt-3 space-y-3">
                {integration.adAccounts.map((account) => (
                  <Card key={account.id} className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                      <p className="text-sm font-medium text-ink">{account.name}</p>
                      <p className="text-xs text-ink-muted">
                        {account.metaAdAccountId} · {account.currency}
                      </p>
                    </div>
                    {account.isSelected ? (
                      <Badge tone="success">Selected</Badge>
                    ) : (
                      <form action={selectAdAccountAction}>
                        <input type="hidden" name="adAccountId" value={account.id} />
                        <Button variant="secondary" type="submit">
                          Select
                        </Button>
                      </form>
                    )}
                  </Card>
                ))}
              </div>
            )}
          </div>

          <div>
            <h2 className="text-sm font-semibold text-ink">Facebook Pages</h2>
            {integration.pages.length === 0 ? (
              <p className="mt-2 text-sm text-ink-muted">No Pages were returned. Reconnect Meta and grant Page permissions, then sync again.</p>
            ) : (
              <div className="mt-3 space-y-3">
                {integration.pages.map((page) => (
                  <Card key={page.id} className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
                    <div><p className="text-sm font-medium text-ink">{page.name}</p><p className="text-xs text-ink-muted">{page.category ?? "Facebook Page"}</p></div>
                    {page.isSelected ? <Badge tone="success">Selected</Badge> : <form action={selectMetaPageAction}><input type="hidden" name="pageId" value={page.id} /><Button variant="secondary" type="submit">Select Page</Button></form>}
                  </Card>
                ))}
              </div>
            )}
          </div>

          <Card className="bg-surface">
            <p className="text-sm font-medium text-ink">Funding &amp; billing</p>
            <p className="mt-1 text-sm text-ink-muted">
              Nomad never holds or processes your advertising budget. Fund your selected ad
              account directly through Meta&apos;s Ads Manager billing settings.
            </p>
          </Card>
        </div>
      )}
    </div>
  );
}
