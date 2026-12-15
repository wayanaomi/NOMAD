# DATABASE_SCHEMA.md

Full source of truth: [prisma/schema.prisma](prisma/schema.prisma). This document explains the
*why* behind the model, not a field-by-field restatement.

## Tenant boundary

`User` → `Workspace` is 1:1 at signup (`Workspace.ownerId` is `@unique`). Every other domain
model hangs off `workspaceId` directly, or transitively through a required parent that itself
has `workspaceId` (e.g. `CampaignCreative` → `CampaignAdSet` → `AdvertisingCampaign`). This keeps
every authorization check to a single, consistent shape:
`prisma.<model>.findFirst({ where: { id, workspaceId } })`.

## Why `Workspace` instead of `workspaceId` directly on `User`

Keeping `Workspace` as its own table (even though it's 1:1 with `User` today) means adding team
members later is a column addition (`WorkspaceMember` join table) rather than a breaking change
to every foreign key in the schema — directly relevant to the PRD's own roadmap item "multiple
products and creator accounts."

## Meta integration

- One `MetaIntegration` per workspace (`workspaceId @unique`). `accessTokenCiphertext` is AES-256-GCM
  ciphertext (see `src/lib/crypto.ts`) — the plaintext token never touches the database.
- `MetaAdAccount` rows are a local cache of `GET /me/adaccounts`, refreshed by
  `syncAdAccounts()`. `isSelected` marks which account campaigns are created against.
- No `Wallet`/`AdBalance`/`AdCredit` model exists anywhere — this is deliberate (see
  [PRODUCT_REQUIREMENTS.md](PRODUCT_REQUIREMENTS.md) §5). Spend/billing data is read live from
  Meta, not mirrored as a source of truth in Postgres beyond `CampaignInsight.spend`.

## Campaign hierarchy

`AdvertisingCampaign` → `CampaignAdSet` → `CampaignCreative` + `Advertisement` mirrors Meta's own
Campaign → AdSet → Creative → Ad hierarchy 1:1, so publishing is a straightforward tree walk
(`publishCampaign()` in `campaign-service.ts`). `CampaignAdSet.targeting` is `Json` rather than a
fully normalized set of columns because Meta's targeting spec is large, nested, and evolves
independently of our schema — validating its *content* is the AI schema's job
(`campaignStrategySchema`), not the database's.

`AdvertisingCampaign.idempotencyKey` (`@unique`) plus the `metaCampaignId` short-circuit in
`publishCampaign()` together satisfy the "campaign publication must be idempotent" requirement.

## `CampaignInsight`

One row per campaign per day (`@@unique([campaignId, date])`). All metric columns are nullable —
a `null` means "Meta did not return this field for this date," which the UI renders as "not
available," never as `0` (per the Zero Demo Data / no-fabricated-analytics rule).

## Sales agent (WhatsApp)

`Conversation` is unique per `(workspaceId, customerPhone)` — one thread per customer. `Message`
has a nullable but unique `whatsappMessageId`, used both for audit purposes and as a future
dedup key for redelivered webhooks.

## Purchases vs. ad spend

`Purchase` (confirmed via Paystack webhook) is completely separate from `CampaignInsight.spend`
(read from Meta). A `Purchase.campaignId` link is set only when real attribution metadata exists
(see `checkout-service.ts` → `metadata.productId`/`workspaceId` passed to Paystack at
initialization) — it is never guessed or backfilled.

## `AIRecommendation` / `AIConversation`

Every AI-generated campaign strategy is persisted as an `AIRecommendation` (`type: STRATEGY`)
*before* it's shown to the user, giving a permanent record of what the AI actually proposed,
independent of what a human later edits/approves.

## `AuditLog`

Append-only. Written by services, never by UI code directly, for every financially-consequential
or credential-affecting action: registration, password reset, Meta connect/disconnect, campaign
approve/publish/pause/resume.
