# Somali review rollout

Open /review from the Home or AI vision link. Anyone can rate the priority questions, optionally add a correction and submit a partial packet. Blind answers and teacher drafts have separate consent. Administrators can load the original private V5.1 key.json into browser memory after signing in. The website does not store or distribute that mapping.

## Before launch

- Run the checks under the project's supported Node 24 runtime.
- Apply supabase/migrations/202612280001_somali_reviews.sql after the existing migrations. It reuses the contributor budget function and the existing technical_admin role.
- Use the existing server-only Supabase service key and public Supabase URL and publishable key. APP_ORIGIN must match the browser origin when set. No credentials are needed in the browser beyond the existing public configuration.
- Smoke-test both consent modes and the receipt in staging. Check that unauthenticated readers and signed-in non-admins cannot retrieve answers. The server applies a shared budget off Vercel. Review hosting limits before opening participation.
- Check /admin/somali-reviews as a technical administrator. Each expanded submission shows the prompt, scores, notes, consent and receipt. The JSON export uses the V5.1 offline importer format. Store it privately. Use the receipt to identify withdrawal requests, including exported copies. The web inbox is read-only.
- Treat public submissions as unverified. A receipt identifies a submission and cannot establish reviewer independence. Do not mix public responses with an independent benchmark. No automated training feed is connected.

## Checks

Run pnpm test, pnpm test:db, pnpm lint, pnpm typecheck and pnpm build. The Playwright spec in apps/web/tests/e2e/somali-review.spec.ts tests the phone flow and a synthetic administrator export. The API tests mock Supabase, and the migration test uses local PGlite. These do not confirm a hosted configuration.
