# API_DOCUMENTATION.md

Most mutations in this app go through **Next.js Server Actions** (`src/lib/actions/**`), not a
traditional REST API — they're invoked directly from Server/Client Components via `<form action=...>`
or `useActionState`. This document covers (1) the Server Actions as the effective "API" for the
authenticated product, and (2) the real HTTP endpoints (OAuth redirects + webhooks).

## HTTP endpoints

| Method | Path | Purpose | Auth |
|---|---|---|---|
| `GET`/`POST` | `/api/auth/[...nextauth]` | NextAuth session/sign-in/sign-out machinery | n/a |
| `GET` | `/api/meta/oauth/start` | Builds the Meta authorization URL, sets a CSRF `state` cookie, redirects to Meta | Session required |
| `GET` | `/api/meta/oauth/callback` | Verifies `state`, exchanges `code` for a long-lived token, stores it encrypted | Session required |
| `GET` | `/api/webhooks/whatsapp` | Meta's webhook subscription verification handshake | `hub.verify_token` must match `WHATSAPP_VERIFY_TOKEN` |
| `POST` | `/api/webhooks/whatsapp` | Inbound WhatsApp messages → AI sales agent reply | `X-Hub-Signature-256` HMAC verified against `WHATSAPP_APP_SECRET` |
| `POST` | `/api/webhooks/paystack` | Payment confirmation → `Purchase` record | `x-paystack-signature` HMAC verified against `PAYSTACK_SECRET_KEY` |

All three webhook/OAuth routes validate their trust boundary (signature or session) **before**
touching the database, and return a generic `503`/`401`/`403` rather than a stack trace when
misconfigured or invalid.

## Server Actions (by domain)

### Auth — `src/lib/actions/auth-actions.ts`
- `registerAction` — creates `User` + `Workspace`, sends a verification email (best-effort).
- `signInAction` — NextAuth Credentials sign-in.
- `forgotPasswordAction` — always returns success (no email enumeration).
- `resetPasswordAction` — consumes a one-time, 30-minute token.
- `verifyEmailAction` — consumes a one-time, 24-hour token.

### Meta — `src/lib/actions/meta-actions.ts`
- `selectAdAccountAction` — marks one `MetaAdAccount` as selected for the workspace.
- `disconnectMetaAction` — revokes the stored integration.
- `syncAdAccountsAction` — re-pulls `GET /me/adaccounts` from Meta.

### Products — `src/lib/actions/product-actions.ts`
- `createProductAction` — validated by `createProductSchema` (Zod).
- `activateProductAction` — `DRAFT` → `ACTIVE`.

### Campaigns — `src/lib/actions/campaign-actions.ts`
- `generateStrategyAction` — calls the AI advertising intelligence service; returns a validated
  `CampaignStrategy` or a schema-validation error. Nothing is persisted as a campaign yet.
- `createCampaignFromStrategyAction` — persists the reviewed strategy as a `DRAFT` campaign.
- `approveCampaignAction` — `DRAFT` → `APPROVED` (requires explicit user action).
- `publishCampaignAction` — `APPROVED` → Meta API calls → `PAUSED` (idempotent).
- `setCampaignActiveAction` — toggles `ACTIVE`/`PAUSED` on the real Meta campaign.
- `syncInsightsAction` — pulls `CampaignInsight` rows from Meta's Insights API.

### Conversations — `src/lib/actions/conversation-actions.ts`
- `takeOverConversationAction` / `releaseConversationToAIAction` — toggles AI vs. human handling.
- `sendHumanReplyAction` — sends a WhatsApp message as the seller, recorded with `sender: HUMAN`.

### Checkout — `src/lib/actions/checkout-actions.ts`
- `startCheckoutAction` — initializes a Paystack transaction for one product and redirects the
  customer to Paystack's hosted payment page.

## Error semantics

Services throw typed errors (`ConfigurationError`, `MetaNotConfiguredError`,
`AIProviderNotConfiguredError`, `PaymentsNotConfiguredError`, `WorkspaceAuthorizationError`,
`CampaignAuthorizationError`, `AIOutputValidationError`, `DuplicateEmailError`) that Server
Actions/route handlers catch to render a specific, honest message — never a generic success.


## NOMAD Premium Paystack environments

Premium subscriptions use environment-specific Paystack credentials, independently of customer product purchases. Configure `PAYSTACK_TEST_SECRET_KEY`, `PAYSTACK_TEST_WEBHOOK_SECRET`, and `PAYSTACK_TEST_PREMIUM_PLAN_CODE` for Test Mode; configure `PAYSTACK_LIVE_SECRET_KEY`, `PAYSTACK_LIVE_WEBHOOK_SECRET`, and `PAYSTACK_LIVE_PREMIUM_PLAN_CODE` for Live Mode. Set `PAYSTACK_PREMIUM_MODE` to `TEST` or `LIVE` to select the checkout environment. Keep `ENABLE_PAYSTACK_PREMIUM=false` until the selected environment has been configured and verified. Existing `PAYSTACK_SECRET_KEY`, `PAYSTACK_WEBHOOK_SECRET`, and `PAYSTACK_PREMIUM_PLAN_CODE` are supported only as Test Mode fallbacks. Customer product checkout continues to use its existing `PAYSTACK_SECRET_KEY` and `ENABLE_PAYSTACK` configuration and is not switched by `PAYSTACK_PREMIUM_MODE`.

Premium subscription and payment rows record `paymentMode` (`TEST`, `LIVE`, or `MANUAL`). Existing Paystack payment history is migrated as Test Mode; manual grants are marked `MANUAL`. Admin revenue totals include only verified `LIVE` payments. Test payments remain visible in the payment ledger but are excluded from revenue.
