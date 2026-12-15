# PRODUCT_REQUIREMENTS.md — Nomad

This document is the authoritative, reconciled product specification for this build. It merges
the PRD v1.0 (slides, attached) with the Master Engineering Directive, resolving conflicts as
recorded in [PROJECT_AUDIT.md](PROJECT_AUDIT.md) §2. Where this document and the original PRD
slides disagree, **this document governs** implementation.

## 1. Product statement

Nomad is an AI-native platform that helps product/service sellers (creators and small
businesses) advertise on Meta, talk to prospective customers, and track verified sales — without
requiring the seller to understand advertising jargon, audience configuration, or campaign
structures.

Advertising should be accessible to everyone, not just people who understand advertising
platforms. The AI translates plain-language business goals into a structured, Meta-compliant
advertising strategy, which the seller reviews and explicitly approves before anything is
published or spent.

## 2. Users and tenancy

- The platform is **multi-user and multi-tenant from the first release**. Every registrant gets
  an isolated workspace.
- A user can:
  - Register, sign in, sign out, recover a forgotten password, verify their email.
  - Manage their profile and account settings.
  - Connect their own Meta account and select their own ad account(s).
  - Create and manage their own product/service listings.
  - Create, review, approve, and manage their own advertising campaigns.
  - View their own advertising performance and sales history.
  - Disconnect their Meta integration at any time.
- **Strict isolation:** no user can read or act on another user's profile, Meta credentials, ad
  accounts, campaigns, creatives, analytics, conversations, or purchases. Every sensitive
  read/write is authorized server-side against the authenticated user's own `Workspace`, never by
  trusting a client-supplied ID alone.

## 3. Product/service catalog

- Product types: `DIGITAL` (ebook, course, template, software, digital download),
  `PHYSICAL` (retail goods), `SERVICE` (coaching, consulting, events, professional services).
- The AI's recommendations (audience, copy, creative, objective) must adapt to the product type
  and category rather than assuming a digital product.
- Meta Advertising Policy / Special Ad Category checks apply per category (e.g. housing,
  employment, credit, and health-adjacent categories carry targeting restrictions that must be
  respected, not bypassed).

## 4. Meta advertising integration

- OAuth connection via Facebook Login for Business, requesting only the scopes actually needed
  (`ads_management`, `ads_read`, `business_management`, and `pages_show_list` if Page-backed ads
  are used).
- Retrieve the user's accessible ad accounts; let the user pick the one(s) to use.
- Read: account info, campaigns, ad sets, ads, insights, and billing/spend status *as exposed by
  the API* — never fabricated.
- Write (with explicit user approval at each publish step): create Campaign → AdSet → AdCreative
  → Ad; pause/resume; update permitted fields.
- Tokens are encrypted at rest, never sent to the browser, refreshed/exchanged for long-lived
  tokens per Meta's documented flow, and expiration/invalidation is handled with clear
  re-connect prompts (not silent failure).
- Integration health (token valid/expired, permissions granted, last sync time, last error) is
  tracked and surfaced to the user.

## 5. Direct Meta funding (absolute requirement)

- The platform **never** holds, collects, or simulates advertising funds. There is no wallet,
  balance, or internal "ad credit" of any kind.
- Users fund their Meta ad account directly through Meta's own payment arrangements.
- The platform only displays account spending/billing data that Meta's API actually exposes
  (e.g. campaign spend, account currency, funding source presence/absence) and links out to
  Meta's billing UI for anything the API doesn't support reading/writing.
- Any product subscription billing (Nomad's own SaaS fee, if introduced later) is a fully
  separate system from ad spend and must never be conflated with it.

## 6. AI advertising engine

Workflow: **Discover → Understand → Research → Strategize → Generate → Configure → Review →
Approve → Publish → Monitor → Optimize.**

1. **Business understanding** — collected via natural-language conversation, not rigid forms:
   business name, product/service, category, description, price (if applicable), target
   location, destination URL, objective, intended audience, available creative assets.
2. **Audience intelligence** — AI-recommended location/age/interest/behavior targeting using only
   Meta-supported targeting options; respects Special Ad Category restrictions; never fabricates
   reach/audience-size numbers not returned by the API.
3. **Campaign strategy** — objective, conversion location, performance goal, budget and duration
   recommendation, placement strategy.
4. **Ad copy generation** — primary text, headlines, descriptions, CTAs, multiple angles, adapted
   to product category and audience.
5. **Creative intelligence** — user-uploaded images/video, or AI-generated image concepts via an
   image-generation provider; previews before publish; nothing is marked "uploaded"/"published"
   unless the corresponding API call actually succeeded.
6. **Campaign configuration** — the approved strategy is translated into the real Meta hierarchy
   (Campaign → AdSet → AdCreative → Ad) with field-level validation before submission.
7. **Review & approval** — the user sees a complete, human-readable preview (objective, audience,
   budget, duration, placements, copy, creative, destination URL) and must explicitly approve.
   The AI never auto-publishes or auto-increases spend.
8. **Publishing** — validated against account/permission/spend-limit state, submitted, Meta IDs
   recorded, publish is idempotent (a stored idempotency key prevents duplicate submission on
   retry/double-click).
9. **Performance intelligence** — impressions, reach, clicks, link clicks, CTR, CPC, CPM, spend,
   conversions, conversion value, frequency, and ROAS where the inputs for it exist. Unavailable
   metrics are shown as "not available," never silently rendered as `0`.
10. **Optimization** — AI reviews actual stored insights and proposes specific, explainable
    recommendations; any action that changes budget/targeting/spend requires explicit user
    approval before being applied.

## 7. AI sales agent (WhatsApp)

- Responds to customer enquiries about an approved product listing, using only that listing's
  approved information (description, price, FAQs).
- May explain benefits/pricing, handle common objections, recommend next steps, point the buyer
  to the checkout link, and follow up with an eligible prospect who hasn't purchased yet.
- Must never invent product claims, testimonials, guarantees, or payment confirmations.
- The creator can view every conversation and take over from the AI at any time; once a human has
  taken over, the AI does not reply to that conversation until released back.

## 8. Checkout & sales tracking

- A verified purchase is only recorded when a configured payment provider's webhook/confirmation
  authoritatively confirms payment (signature-verified, idempotent on the provider's event ID).
- Purchases are linked back to the originating campaign only where real attribution data exists
  (e.g. a tracked referral/checkout parameter); otherwise they are recorded as unattributed —
  never guessed.
- This payment/checkout system is for the seller's **product revenue**, and is architecturally
  and financially separate from Meta ad spend (§5).

## 9. Dashboard & reporting

- Ad spend, enquiries, purchases, attributed revenue, CAC, ROAS.
- Verified (payment-confirmed) sales are visually and semantically distinct from any estimated
  figures; if there is nothing to show, the UI presents an explanatory empty state, not a zero
  that could be mistaken for "no sales yet when data syncing just hasn't happened."

## 10. Non-functional requirements

- Secure storage of customer, credential, and ad-account data (encryption at rest for secrets,
  least-privilege access).
- Idempotent handling of inbound webhooks (WhatsApp messages, payment notifications) to prevent
  duplicate messages/records.
- Explicit error classification and messaging whenever an external integration fails (Meta,
  WhatsApp, AI provider, payment provider) — never a silently swallowed failure.
- Compliance with Meta Advertising Policies, WhatsApp Business Messaging requirements, and
  applicable data-protection obligations (including Nigerian NDPR where relevant to user data).
- Human approval gates on every financially consequential action during this phase of the
  product (campaign publish, budget change, spend-affecting update).

## 11. Explicitly out of scope for this build

- Any internal advertising wallet, ad-spend balance, or simulated funding of any kind (forbidden,
  not merely deferred).
- Non-Meta ad platforms (Google, TikTok) — architecture must not block adding them later, but no
  implementation is included now.
- Public marketplace for digital products, affiliate management, performance-based pricing.
- Fully autonomous (human-out-of-the-loop) campaign publishing or optimization.
- Instagram messaging / website chat (WhatsApp only for now, but the data model supports adding
  channels later).

## 12. Zero demo data

No fake users, businesses, products, campaigns, ads, Meta accounts, transactions, balances,
analytics, conversions, or notifications are ever seeded or fabricated by the UI. Empty states
are explicit and instructive. Development-only fixtures, if any are added later, must be
isolated behind a non-production flag and never resemble real operational data.
