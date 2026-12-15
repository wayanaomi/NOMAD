# PROJECT_AUDIT.md — Nomad

_Last updated: 2026-12-13 (Phase 1 discovery)_

## 1. Discovery findings

The workspace (`/Users/onestopinnovations/Documents/NOMAD`) was **empty** prior to this
engineering session. It contained only a leftover `.github/modernize/.runtime/agent-hooks/`
folder (tooling scaffolding from an unrelated VS Code extension, not application code).

There was:
- No existing source code.
- No `package.json`, no git repository.
- No README, no PRD file committed to the repo.
- No database, no migrations, no `.env`.

The only product specification available is the **"nomad — AI-powered digital product sales
and advertising platform" PRD (v1.0)**, supplied as an attachment in this conversation (a
14-slide presentation deck), plus a **Master Engineering Directive** supplied by the user in
the same message.

**Conclusion:** this is a greenfield build. Phase 1 "preserve existing functionality" does not
apply — there is nothing to preserve. All architecture, schema, and code in this repo are
being created fresh, starting from this session.

## 2. Reconciling the PRD against the Master Engineering Directive

The Master Directive explicitly instructs: *"Where the existing PRD conflicts with the
explicit requirements below, identify the conflict, update the relevant documentation, and
implement the clarified requirements."* The two documents mostly agree, but differ in scope
and in one specific area (funding model). Decisions below are final for this build and are
reflected in [PRODUCT_REQUIREMENTS.md](PRODUCT_REQUIREMENTS.md).

| Topic | PRD (v1.0) | Master Directive | Resolution |
|---|---|---|---|
| Number of tenants | MVP = **one creator account** (the founder). "Multiple products and creator accounts" listed explicitly as **future work** (slide 13, item 4). | Full multi-user, multi-tenant platform **from day one**, with strict per-user data isolation. | **Directive wins.** The PRD's own roadmap already plans multi-tenancy; the directive simply pulls it into v1 instead of a later phase. Build proper multi-tenancy (Workspace-scoped data, ownership checks in every service/API call) from the start, but the *product* ships with zero seeded tenants — the founder signs up as the first real user like anyone else. |
| Product categories | PRD is written around **digital products** (ebooks, courses, templates, coaching). | Directive requires supporting physical products **and** services, with flexible classification, not hardcoded around digital goods. | **Directive wins**, implemented as an additive generalization. `Product.type` is an enum (`DIGITAL`, `PHYSICAL`, `SERVICE`) with category metadata, so the MVP (digital products) still works unmodified while the data model doesn't block physical/service products later. |
| Ad platform scope | PRD MVP = **Meta only**, "multiple advertising platforms" explicitly out of MVP scope (slide 7). | Directive focuses entirely on Meta Marketing API as well — it does not actually require Google/TikTok in v1. | **No conflict.** Meta-only for this build. Provider-abstraction interfaces are still used internally so Google/TikTok (PRD roadmap item 2, slide 13) can be added later without a rewrite. |
| Advertising funding model | PRD doesn't propose any internal wallet; it only mentions ad spend as a cost metric. | Directive makes **Direct Meta Funding** an "ABSOLUTE REQUIREMENT": no internal ad wallet, no platform-held advertising balance, users fund their Meta ad account directly through Meta. | **No conflict — directive is authoritative and is implemented as written.** No `Wallet`/`AdBalance` model exists anywhere in the schema. The platform only *reads* account spend/billing status via the Marketing API and links out to Meta's own billing UI for funding actions. |
| AI sales agent (WhatsApp) | Core MVP feature (slide 5C, 6, 7-#4, 9 FR-05/06/10). | Directive's AI section (§3) focuses on the *advertising* engine (strategy/copy/creative) and doesn't mention a customer-facing sales chat agent at all. | **No conflict — additive.** Both AI subsystems are built: `AdvertisingIntelligenceService` (campaign strategy/copy/creative per directive §3) and `SalesAgentService` (WhatsApp conversation handling per PRD §AI sales agent). They are separate services sharing the same AI provider abstraction. |
| Checkout / payments | PRD requires checkout-link integration + verified purchase tracking via a **payment provider** (Paystack/Flutterwave-style, Nigeria-first) — this is platform *product revenue*, unrelated to ad spend. | Directive requires **platform subscription billing, if any, to remain completely separate from ad spend** and reiterates no ad-spend wallet. | **No conflict.** Checkout/payment-provider integration here is for the creator's own **product sales** (e.g. the ebook), fully separate from Meta ad billing. This is explicitly allowed and required by the PRD and is not the forbidden "ad wallet." |
| Messaging channel | PRD: WhatsApp first, "built to add Instagram messaging and website chat" later. | Not addressed. | PRD wins (no conflict) — WhatsApp Business Platform is the only messaging channel in this build; `MessageChannel` is an enum so Instagram/web chat can be added later. |

## 3. Technology decisions (none pre-existed; chosen per directive §6 decision hierarchy)

Because there was no existing stack to preserve, the following stack was selected using
official docs + established conventions:

- **Next.js 15 (App Router) + TypeScript (strict)** — directive explicitly calls this out as the
  expected convention if used ("follow established Next.js conventions... strictly typed").
- **PostgreSQL + Prisma ORM** — relational integrity, migrations, and the directive's explicit
  guidance to "maintain a properly structured Prisma schema" if Prisma is used.
- **NextAuth.js (Auth.js) v5** — credentials (email+password, bcrypt) with an edge-safe
  `auth.config.ts` / Node-only `auth.ts` split, email verification & password reset tokens
  modeled explicitly (not left to a magic-link-only flow) since the PRD/directive both require
  classic sign up/in/out/reset/verify.
- **Zod** — single validation library across API routes, forms, and AI structured outputs.
- **Tailwind CSS v4** — utility styling base for a bespoke design system (see
  [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md)).
- **Provider-abstracted AI layer** (`src/lib/ai/`) — concrete provider (OpenAI/Anthropic) is
  swappable via `AI_PROVIDER` env var; no feature hard-codes a specific vendor SDK outside the
  provider adapter.
- **Provider-abstracted payments layer** (`src/lib/payments/`) — Paystack first (Nigeria-first
  per user preference captured in product context), Flutterwave adapter stubbed.
- **Meta Graph/Marketing API** accessed only from server-side services (`src/lib/meta/`), tokens
  encrypted at rest (AES-256-GCM) with a server-only key, never sent to the browser.

## 4. What exists at the end of this session vs. what is still required

See [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) for the phase-by-phase breakdown and
[DEVELOPMENT_HANDOFF.md](DEVELOPMENT_HANDOFF.md) for the live "what's done / what's next" ledger
that must be read at the start of every future session.

## 5. External dependencies that block full production activation

These cannot be created by an engineering session alone — they require the product owner's
credentials/accounts/legal approval (directive §11 explicitly reserves these for the user):

1. A **Meta Developer App** (App ID + App Secret), configured for Facebook Login for Business and
   the Marketing API, with the exact OAuth redirect URI registered.
2. **Meta App Review / Advanced Access** for `ads_management`, `ads_read`, ` business_management`
   (and `pages_show_list`/`whatsapp_business_messaging` if Instagram/WhatsApp features are
   activated) — required before any real user outside the developer's own test accounts can
   connect their Meta account.
3. **Meta Business Verification** — typically required before Advanced Access is granted.
4. A **WhatsApp Business Platform** (Cloud API) phone number + permanent access token + verified
   webhook, for the AI sales agent channel.
5. An **AI provider API key** (OpenAI and/or Anthropic) for the advertising intelligence engine
   and the sales agent.
6. A **payment provider** account (Paystack and/or Flutterwave) for product checkout/sales
   tracking (separate from Meta ad billing).
7. A **production Postgres database** (e.g. Neon/Supabase/RDS) and its connection string.
8. A **domain + hosting target** (e.g. Vercel) and production environment variable configuration.

Until these are supplied, the corresponding integrations run in a documented "not configured"
state — they return explicit configuration errors, never fabricated success responses (per the
Zero Demo Data / no-fake-integration rules in directive §7, §10, §15).
