# Plan: sign-in, search and a user menu

## Files that change

The work is divided into parts with non-overlapping file ownership. Each part exposes the interfaces the next part needs instead of editing the same files.

### Part 1: sign-in and database

- `backend/config.py`
- `backend/main.py`
- `backend/auth.py`
- `backend/db/engine.py`
- `backend/db/migrate.py`
- `backend/db/sqlite.py`
- `backend/db/tables.py`
- `backend/db/visibility.py`
- `backend/migrations/versions/0002_multi_user.py`
- `backend/routes/auth.py`
- `backend/services/attribution.py`
- `backend/tests/conftest.py`
- `backend/tests/test_auth.py`
- `backend/tests/test_attribution.py`
- `backend/tests/test_migrations.py`
- existing backend route tests that must supply the verified test identity (`backend/tests/test_smoke.py`, `test_records.py`, `test_activities.py`, `test_dashboard.py`, `test_pipeline.py`, `test_visibility.py`)
- `frontend/src/api/client.ts`
- `frontend/src/api/types.ts`
- `frontend/src/features/auth/AuthGate.tsx`
- `frontend/src/features/auth/SignIn.tsx`
- `frontend/src/features/auth/auth.test.tsx`
- `frontend/src/main.tsx`
- `frontend/src/test/mockApi.ts`
- `e2e/fixtures.ts`
- `render.yaml`
- environment and startup configuration needed to serve the built frontend and API on Render

### Part 2: search

- `backend/routes/search.py`
- `backend/services/search.py`
- `backend/tests/test_search.py`
- `frontend/src/features/search/SearchBox.tsx`
- `frontend/src/features/search/search.test.tsx`
- `frontend/src/features/search/types.ts`

### Part 3: user menu and theme

- `frontend/src/App.tsx`
- `frontend/src/styles.css`
- `frontend/src/components/UserMenu.tsx`
- `frontend/src/components/UserMenu.test.tsx`
- `e2e/dark-mode.spec.ts`
- new end-to-end coverage for the signed-in user menu and theme persistence

## Order of work

### Phase 1: sign-in and the database

1. Add environment-backed `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` configuration.
2. Keep development and tests on isolated local SQLite databases. Add the Postgres/Supabase engine path without making tests or `npm run check` contact Supabase.
3. Add a migration for creator and last-editor attribution on organizations, contacts, deals and activities. Apply the authenticated user on create and update, and preserve the actor from the verified token rather than request data.
4. Add Supabase email/password authentication, backend token verification on every API request, signed-out API rejection and the sign-in screen. Do not add sign-up, password reset, Google, magic-link, roles or permissions.
5. Add deterministic test authentication for Playwright and `ui-check` that uses no real password, Supabase project or CI secret.
6. Add the Render web-service configuration and startup path: migrate before serving, serve the built frontend and API, and read Supabase settings from Render environment values.
7. Expose a generic authenticated API request primitive for later feature clients; the search part adds its endpoint-specific adapter without changing the shared client file.

### Phase 2: search

1. Add the authenticated search endpoint for visible organizations, contacts and deals.
2. Implement case-insensitive name matching through SQLAlchemy Core so SQLite and Postgres return the same grouped result shape.
3. Add the top-bar search box with grouped live results and navigation to each selected record.
4. Verify search does not expose hidden records or records from another unauthenticated request.

### Phase 3: user menu and theme

1. Replace the standalone dark-mode control with the signed-in user's initials menu.
2. Show the user's display name when available and email otherwise, plus Sign out.
3. Add Light, Dark and System choices, keeping Light as the default and persisting the choice in `localStorage`.
4. Make System respond to later device color-scheme changes while preserving the shared brand tokens, accessible labels and contrast rules.
5. Verify the menu and theme behavior on every authenticated page without changing the existing Forecast Desk layout or brand palette.

## Risks

- **Authentication boundary:** a test-only bypass or request-supplied actor could accidentally reach production. Keep verification and test authentication separate, require a verified user for every API route, and never accept creator/editor identity from the request body.
- **Database portability:** case-insensitive search, migrations, timestamps and user identifiers may behave differently across SQLite and Postgres. Exercise both dialect paths and keep SQLAlchemy Core queries parameterized.
- **Existing data and attribution:** adding non-null creator/editor fields must preserve seeded data and migration upgrades without resetting databases. Define the migration and seed behavior before changing write paths.
- **Test isolation:** browser tests must prove signed-out rejection and signed-in behavior without Supabase, internet access or real credentials. Do not make local test configuration depend on production environment variables.
- **Deployment startup:** Render must migrate before serving, serve both frontend and API from one process, and receive secrets through environment settings rather than `render.yaml`.
- **Shell integration:** search, authentication state and the user menu all use the shared shell. The part boundaries avoid shared-file edits, but their interfaces must be agreed before integration.
- **Theme behavior:** System mode adds a reactive state that Light and Dark do not have. Keep the persisted preference distinct from the resolved theme and continue using the brand tokens in both modes.

## Proof

### Unit and backend proof

- Configuration tests select local SQLite for development/tests and Supabase Postgres for deployed settings without requiring Supabase.
- Authentication tests accept a valid verified test identity, reject missing or invalid tokens on every API route, and ignore any actor supplied in request data.
- Attribution tests set creator and last-editor identities for organizations, contacts, deals and activities and return display name with email fallback.
- Migration tests upgrade an older populated SQLite database without reseeding and preserve relationships, soft deletion, stage order, win snapshots and attribution.
- Search tests return grouped organization, contact and deal name matches, ignore case, exclude hidden records and exercise SQLite/Postgres-compatible query behavior.
- Frontend unit tests cover the sign-in state, token/API handling, grouped search result rendering and user-menu theme persistence, including System reacting to device-theme changes.
- Every unit test remains under one second on the development computer.

### End-to-end proof

- Signed out, every page shows the sign-in screen and every API route refuses access.
- The deterministic test sign-in reaches the Dashboard and existing record, pipeline, activity and dashboard workflows still work.
- Creating and editing an organization, contact, deal and activity shows the creator and last editor, with the display-name/email fallback.
- The top-bar search finds an organization, contact and deal by partial name in any case, groups results, and opens the selected record.
- The user menu shows initials and identity, signs out, remembers Light/Dark/System, and System follows emulated device-theme changes after reload.
- The built app serves the frontend and API from one Render-style process, runs migrations at startup, and can sign in against Supabase when Render settings are supplied.
- `npm test` passes all backend, frontend and Playwright suites; `npm run check` passes without contacting Supabase, with or without the Supabase settings in `.env`.
