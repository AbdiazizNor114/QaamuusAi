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

## Language mistake reports (local release candidate)

Apply 202612290002_language_reports.sql after the existing review migrations before deploying the matching web build. Do not apply without release approval. Revert the web build first if needed. Keep the additive database fields and reports intact.

Use Ask QaamuusAI on /ai or the starter list on /technology. For chat, paste a short exact excerpt into the initially empty box. The browser checks that the excerpt occurs in the selected reply. The service deliberately has no transcript to authenticate it. Treat all submissions as untrusted claims. Term reports carry the stable planning seed ID, not a contributor ID. If variants exist ask reporters to specify which wording in notes. Text limits are 240 characters per field. Pattern checks cannot identify all personal information.

Technical administrators can filter /admin/somali-reviews to pending language reports. Inspect privacy and rights first. A qualified human should check meaning, dialect and context. Mark reviewed after assessment or dismissed for spam or invalid reports. Neither action publishes, verifies a translation, exports reports or authorizes training. Only a separately opted-in correction is a candidate for later rights, withdrawal, overlap and quality checks. Never use excerpts or notes for training. Existing review rate limits apply. Identical pending field sets collapse across submissions, so duplicate counts are not votes.
