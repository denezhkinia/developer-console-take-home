# AGENTS.md

White-label developer console (React 19, Vite, Tailwind 4, React Router 7). One code base, one build per brand. Domain terms (Provider, Brand, Organization, Member, Role, Permission) are defined in `CONTEXT.md`: use them in code, tests and commits. Read `README.md` for setup, demo users, the directory map, the conventions list and the tickets in `tickets/`.

## Done means green

`npm run check` is CI: typecheck, lint, unit tests, build of both brands, e2e on both brands. A change is done when it is green and you have looked at it on **both brands × light/dark × desktop/390 px phone**. Report what you verified and what you assumed.

## Backend is read-only

`contract/openapi.yaml` and `mock-api/` belong to another team. Change neither. When the contract or the mock looks wrong or incomplete, write it down as a finding and work around it on the client side.

The contract is the source of truth for the API. `src/api/types.ts` is hand-written from it and lags behind: before using an endpoint or field, read its schema and description in the contract and bring the type up to date.

## Permissions, never roles

Role ids differ per brand (Polarfox: owner/admin/developer/viewer; Brickyard: owner/maintainer/member/auditor) and can change without an API version bump. Gate UI on `session.permissions.*` (e.g. `keys_create`, `keys_update`, `keys_revoke`), the same flags the backend checks. Show a role only through `role_label`.

## Brands

Brand = Vite mode (`vite.config.ts`). Brand-specific behaviour goes through the brand pack in `src/brands/<id>/` (`features` switches, theme tokens in `theme.css`), read via `brand` from `@/brands`. A feature enabled for one brand only gets a `features` flag, not a `brand.id` check.

## Money, time, errors, copy

- Money is nano-USD in a decimal string. Parse with `BigInt`, format with `src/lib/money.ts`. User input in USD is converted to nano with string/BigInt arithmetic.
- Timestamps are UTC and are shown in UTC (`src/lib/dates.ts`).
- Errors reach the user only through `errorMessage` / `fieldMessage` in `src/lib/error-messages.ts`. A new error code from the contract gets an entry there.
- User-facing text lives in the screen's copy object (`*.copy.ts`).
- Colours come from semantic tokens (`bg-background`, `text-muted-foreground`, …).

## E2E tests

The mock API answers `/v1/keys` with a random 60–300 ms latency, so a test that passes locally can still race in CI. Wait on an observable state: a web-first assertion on the row count or text, or `page.waitForResponse` for the request you triggered. Fixed sleeps, longer timeouts and retries only hide the race.

Every test gets fresh seed data through the auto fixture in `e2e/support.ts`. Use `signInAs(page, userId)` before `page.goto` to switch users. Specs run against both brands, so a brand-specific test checks `brand`/project and skips the other.

## Git

Work sits on top of the starter commit. Keep history linear and readable: one logical change per commit, message names the ticket (`DEV-101: …`).
