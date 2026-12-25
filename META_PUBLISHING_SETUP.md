# NOMAD Meta publishing setup

## Required environment variables

- `META_APP_ID`
- `META_APP_SECRET`
- `META_OAUTH_REDIRECT_URI`
- `META_GRAPH_API_VERSION`
- `META_MARKETING_API_VERSION`
- `ENABLE_META_PUBLISHING=false` until the real account test is complete.

## Database migration

Review the generated migration, then run `npx prisma migrate deploy` against the intended database and `npx prisma generate`. Do not run against production until the migration has been reviewed and a backup exists.

## Important safety notes

All campaign, ad-set and ad creation requests are sent with `PAUSED` status. This implementation requires a selected Facebook Page, product checkout URL, public HTTPS image URL and positive ad-set budget. Meta permission approval and a live test are still required.

Audience values in existing AI strategy data are descriptive labels, not verified Meta targeting IDs. Do not enable publishing until the targeting resolver is implemented and verified for each selected market.

## Creative image overrides

Each generated creative inherits the product image URL when the campaign draft is created. Before publishing starts, a workspace member can replace that creative image independently on the campaign detail page. The replacement must be a public HTTPS URL.
