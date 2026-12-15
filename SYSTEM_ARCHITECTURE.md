# SYSTEM_ARCHITECTURE.md

## 1. Stack

- **Next.js 16 (App Router), TypeScript (strict), React 19.**
- **PostgreSQL + Prisma ORM** — see [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md).
- **NextAuth (Auth.js) v5**, JWT session strategy, Credentials provider (email + bcrypt).
- **Zod** for all input validation (forms, API routes, AI structured output).
- **Tailwind CSS v4** for styling, against the tokens in [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md).
- No ORM/SDK dependency for Meta, WhatsApp, OpenAI, Anthropic, or Paystack — these are
  thin, typed `fetch` wrappers in `src/lib/{meta,whatsapp,ai,payments}/`, so the vendor
  contract is explicit and easy to audit.

## 2. Layering

```
app/                     Route handlers + Server Components (presentation only)
  dashboard/**           Authenticated, workspace-scoped pages
  api/**                 Webhooks + OAuth redirects (thin — delegate to lib/services)
  checkout/**             Public checkout pages
lib/
  actions/**             "use server" Server Actions — the only way pages mutate data
  services/**             Business logic. Owns Prisma calls + cross-cutting rules
                           (ownership checks, idempotency, audit logging).
  meta/ whatsapp/ ai/ payments/   Vendor adapters. No Prisma imports, no business logic.
  validations/**          Zod schemas shared between actions and (future) REST API routes.
  db.ts crypto.ts env.ts session.ts slug.ts clsx.ts    Cross-cutting infra.
auth.config.ts / auth.ts / middleware.ts   NextAuth edge/node split (see below).
prisma/schema.prisma      Source of truth for the data model.
```

Pages and API routes never call `prisma` directly for anything sensitive — they call a
`lib/services/*` function, which is where workspace-ownership checks, idempotency, and
audit logging live. This is what makes the multi-tenant isolation rule ("every sensitive
operation verifies ownership server-side") enforceable in one place per entity instead of
being re-implemented per route.

## 3. Multi-tenancy model

- `Workspace` is the tenant boundary. Every domain table has a `workspaceId` foreign key
  (or is reachable from one via a required parent, e.g. `CampaignAdSet.campaignId`).
- `requireWorkspace()` (`src/lib/session.ts`) is the single entry point every dashboard
  page and Server Action calls to resolve `{ userId, workspace }` from the session — there
  is no code path that trusts a client-supplied workspace/user id.
- Every service function that reads/writes a specific row re-scopes the query by
  `workspaceId` (e.g. `prisma.advertisingCampaign.findFirst({ where: { id, workspaceId } })`)
  rather than trusting the id alone — a row that exists but belongs to another workspace
  resolves to "not found," not "forbidden," to avoid leaking existence.

## 4. Auth edge/node split

`auth.config.ts` contains only session/JWT callbacks and route-authorization logic and is
safe to import from `middleware.ts` (edge runtime). `auth.ts` extends it with the Prisma +
bcrypt Credentials provider and is only imported from Node-runtime route handlers. This
avoids bundling bcrypt/Prisma into the edge middleware.

## 5. Idempotency & reliability

- Campaign publish: `AdvertisingCampaign.idempotencyKey` + a `metaCampaignId` short-circuit
  in `publishCampaign()` — a retried publish call is a no-op once Meta has accepted it.
- WhatsApp inbound messages: `Message.whatsappMessageId` is unique; a redelivered webhook
  event would collide on insert rather than creating a duplicate message (enforced at the
  DB layer; the webhook handler should additionally be made to catch and ignore that
  specific unique-constraint error in a future hardening pass — tracked in
  IMPLEMENTATION_ROADMAP.md).
- Paystack purchases: `Purchase.providerReference` is unique; `recordConfirmedPurchase`
  uses `upsert`, so redelivered webhooks update rather than duplicate.

## 6. AI subsystem boundary

AI output never reaches a Meta API call directly. `generateCampaignStrategy()` validates
the model's JSON against `campaignStrategySchema` (Zod) and throws if it doesn't match —
it is never passed through. A human must then explicitly approve (`approveCampaign`) and
publish (`publishCampaign`) before anything is sent to Meta. See
[AI_ENGINE_ARCHITECTURE.md](AI_ENGINE_ARCHITECTURE.md).

## 7. What's intentionally NOT built yet

See [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) for the full list (e.g.
multi-tenant WhatsApp/payment credentials, Instagram/web chat channels, FAQ CRUD UI,
automated test suite, Google/TikTok ad platforms).
