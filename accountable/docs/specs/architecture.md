# Architecture

## Architecture

### Selected stack and runtime [ARCH-STACK]

- **Frontend:** React and TypeScript, built and served by Vite from `frontend/`. Use typed feature modules and a shared JSON API client; the browser never connects directly to SQLite.
- **Backend:** Python 3.12, FastAPI and request/response validation models in `backend/`. The backend owns CRM rules, visibility filtering, dashboard calculations and all database access.
- **Database:** development and tests use local SQLite databases; deployed and other non-development environments use Postgres on Supabase. Access both through SQLAlchemy Core. Keep queries parameterized through SQLAlchemy Core rather than raw SQL, and keep database-dialect details behind the database layer.
- **Workspace and commands:** Node.js 24 or later (Node.js 26 LTS per `docs/TECH_STACK.md`), npm workspaces and uv for Python dependencies. `npm run dev` starts frontend and backend together, `npm test` runs all tests, and `npm run seed` resets the database to sample data.
- **Runtime:** local development and tests run without an internet connection. The deployed application runs in Chrome and Edge as one Render free-plan web service: FastAPI serves the built frontend and API, migrations run when it starts, and the service answers at its `onrender.com` address. A `render.yaml` describes the service; Supabase settings are entered in Render, not written in that file.

This separates the data-heavy interface from the service while keeping development and testing local and deployment on Supabase simple. Choose mature libraries for tables, charts and drag-and-drop rather than implementing those complex controls from scratch; keep the library choices consistent with the stack and accessible interaction requirements.

Group backend schemas, services and queries by product feature. Keep persistence and database-dialect details behind a small database layer; domain rules must not depend on SQLite-specific behavior. Use SQLAlchemy Core for the MVP rather than introducing a second database or speculative repository abstractions. This reduces future migration work but does not guarantee portability to Supabase/PostgreSQL without adapting and testing queries, migrations and deployment.

### UI modules [ARCH-UI]

Organize the frontend by shared application infrastructure and product feature:

- **App shell and routing:** persistent navigation, page titles, the keyboard-accessible user menu and its `localStorage` theme preference, shared loading/error states, signed-out sign-in screen, and routes for Dashboard, each record list and record detail, and Pipeline.
- **Shared UI:** searchable/sortable tables, labeled form controls, validation messages, confirmation dialogs, status and stage labels, money/date formatting, empty states and accessible buttons/menus. Shared components consume the active color tokens so charts, dialogs and messages follow the selected mode.
- **API client and types:** typed request/response contracts, query serialization, authentication token handling, global search results, and common error handling. Feature screens call the API client rather than making ad hoc requests.
- **Dashboard feature:** summary metrics, monthly line chart, gross-value stage funnel, pipeline summary, recent activity and follow-up lists.
- **Organizations feature:** organization table, create/edit form, detail view, and linked contacts/deals.
- **Contacts feature:** status-filtered table, create/edit form, detail view and timeline.
- **Deals feature:** table, create/edit form, detail view, probability and close-date fields.
- **Pipeline feature:** fixed-order stage columns, deal cards, drag-and-drop placement, accessible stage/priority controls, and per-stage totals.
- **Activities feature:** note/call/email editor, shared contact/deal timeline entries, follow-up completion and history.

Keep feature screens thin: put feature-specific forms, components, API integration and tests alongside their feature instead of combining list, detail and editing behavior into a single page file. Share only genuinely reusable UI and infrastructure. Form and board actions submit to the backend, then render the returned persisted record or refreshed aggregate. Show API failures clearly and retain the user's entered values when a save fails; do not report success before persistence is confirmed.

### Backend modules [ARCH-BACKEND]

Separate HTTP transport from business rules and persistence:

- **Feature packages:** organize organizations, contacts, deals, pipeline, activities and dashboard separately, each with its own routes, request/response schemas, service rules and queries where needed. Keep shared errors, configuration and common infrastructure outside feature packages. Cross-feature operations call explicit services or shared queries rather than duplicating business rules.
- **API routes:** FastAPI routers parse inputs, require a verified Supabase user on every request, apply feature response schemas and map expected validation/not-found errors to clear HTTP responses.
- **Services:** enforce lifecycle rules, validate organization/contact relationships, calculate dashboard aggregates, and coordinate multi-row transactions for stage changes, close snapshots and board ordering.
- **Database access:** isolate engine configuration, transactions, SQLite and Postgres setup, and SQLAlchemy Core table definitions in a database layer; keep feature queries with their features. Centralize active-record visibility predicates so every endpoint and aggregate applies the same soft-delete filtering. Pass a shared transaction through cross-feature operations; do not let an individual query commit independently.
- **Authentication and configuration:** keep Supabase URL, publishable key and database URL in environment settings. Verify tokens in shared backend infrastructure and pass the verified user identity into services; never accept the actor from request data.
- **Initialization and sample data:** use versioned migrations for initial schema creation and upgrades; keep migration scripts separate from data seeding. Apply pending migrations before serving requests or seeding. Seed only a new database; `npm run seed` deliberately resets it.
- **Testing:** frontend unit tests with Vitest, backend unit tests with pytest, and end-to-end tests in `e2e/` with Playwright Test using installed Google Chrome, as specified in `docs/TECH_STACK.md`.

Use a migration tool compatible with SQLAlchemy, SQLite and Postgres. Track applied versions and test upgrades from an older populated database, including relationships, soft-deleted records, stage order, win snapshots and attribution. A normal upgrade must not reset or reseed existing data. Stop startup and report an actionable error if a migration fails; provide a documented backup and recovery procedure rather than silently continuing against a partially upgraded database.

### JSON API [ARCH-API]

Expose REST-style JSON endpoints under `/api`. Every route requires a verified signed-in user. Use explicit request and response models; return the persisted representation after a successful mutation. Use a consistent error shape with a readable message and field details for validation failures: return 404 for missing or hidden records, 422 for invalid fields or references, and 409 for an illegal transition from a closed stage.

| Area          | Endpoints and behavior                                                                                                                                                                                                                                                        |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dashboard     | `GET /api/dashboard` returns 12-month wins/revenue, open-pipeline value and expected revenue, gross current-stage totals, recent activity and upcoming/overdue follow-ups.                                                                                                    |
| Organizations | `GET/POST /api/organizations`, `GET/PATCH/DELETE /api/organizations/{id}`; list supports search and stable sorting. `DELETE` sets `deleted_at` and hides dependent records.                                                                                                   |
| Contacts      | `GET/POST /api/contacts`, `GET/PATCH/DELETE /api/contacts/{id}`; list supports search, status filter and stable sorting. `DELETE` sets `deleted_at` and hides the contact and linked activities, but not its organization or deals.                                           |
| Deals         | `GET/POST /api/deals`, `GET/PATCH/DELETE /api/deals/{id}`; list supports search and stable sorting. `DELETE` soft-deletes and hides linked activities. Creating directly in Won or Lost initializes its actual close date; Won also captures the initial value and win time.  |
| Pipeline      | `GET /api/pipeline` returns visible deals grouped in fixed stage order with counts, gross value and open-stage expected revenue. `PATCH /api/deals/{id}/stage` changes stage and target position atomically; `PATCH /api/deals/{id}/position` reorders within the same stage. |
| Activities    | `GET/POST /api/activities`, `GET/PATCH/DELETE /api/activities/{id}`, and `PATCH /api/activities/{id}/completion` manage visible activities and follow-up completion. Timelines combine activity rows with stage-change events.                                                |
| Search        | `GET /api/search?q=...` returns grouped organization, contact and deal name matches, ignoring case.                                                                                                                                                                           |

Use pagination for unbounded activity/timeline results; apply search, status and sort filters in the backend, with a stable identifier as a final sort key. The generic deal update endpoint must not change stage or board position; those changes go through the dedicated pipeline operations. Do not return hidden entities or their details; aggregate visible deals even if their primary contact is deleted. Validate new or changed references on writes, including that a deal's active primary contact belongs to its organization.

### Backend rules and stage-change transaction [ARCH-RULES]

The backend is the source of truth for default probability, expected revenue, stage legality, board order, soft-delete visibility and historical revenue. The frontend may display calculated values, but must not be able to bypass these rules.

For a valid move from an open deal to a different stage:

1. Load the visible deal and its live organization; return not found if either is hidden. A deleted primary contact does not prevent the move.
2. Reject a transition if the current stage is Won or Lost. Won and Lost deals are terminal and cannot transition to another stage.
3. In one database transaction, update the stage, assign the destination stage's default probability, and set the destination board position. For Won, set the actual close date, immutable `won_at` and `won_value_cents`; for Lost, set the actual close date. Renumber affected stage positions consistently.
4. Insert one immutable `deal_stage_events` row with prior/new stages and timestamp. Do not emit a stage-change event for an in-column reorder.
5. Commit and return the updated deal. The UI refreshes the pipeline, totals, dashboard and timeline from persisted responses; on error it keeps the old placement and reports the failure.

Creating a deal directly in Won or Lost is supported because deals may be added to any pipeline column. Initialize the stage probability, actual close date and (for Won) immutable win snapshots as part of that create transaction. Once created or moved into either closed stage, the deal cannot move to another stage.

Manual probability edits are accepted only within 0-100 and remain in effect until a real stage change. Expected revenue is computed as `value_cents * probability / 100`, rounded to the nearest cent using half-up rounding. Open-pipeline totals include only New, Qualified, Proposal and Negotiation deals. Won/Lost deal values are retained in history but excluded from current open-pipeline and expected-revenue totals.

### Data model and integrity [ARCH-MODEL]

Use relational tables with stable primary keys, foreign keys and created/updated timestamps. Store USD values as integer cents; store probability as a bounded whole percentage from 0 through 100. Store close and follow-up dates as ISO dates, and event/completion times as timezone-aware timestamps. Store the authenticated user who added and last changed each organization, contact, deal and activity.

- **`organizations`:** name, website, industry, notes, creator and last editor references, and nullable `deleted_at`.
- **`contacts`:** name, email, phone, job title, organization reference, status, creator and last editor references, and nullable `deleted_at`.
- **`deals`:** name, required organization and primary-contact references, stage, value in cents, probability, expected and actual close dates, immutable `won_value_cents` and `won_at` snapshots, position within its stage, creator and last editor references, and nullable `deleted_at`. Set the win snapshots once when a deal enters Won; validate that the primary contact belongs to the selected organization.
- **`activities`:** note/call/email type, description, event or scheduled time, optional follow-up date and completion time, optional contact and deal references, creator and last editor references. Require at least one reference.
- **`deal_stage_events`:** deal reference, prior stage, new stage and event timestamp. These immutable events provide the deal timeline; the deal's separate win snapshots preserve historical revenue if its current value is edited.

Keep foreign-key relationships when records are soft-deleted; do not cascade-delete related rows. A deleted organization hides its contacts, deals, related activities and deal stage events. A deleted contact hides itself and activities linked to it, but not its organization, deals, their stage events or deal-only activities. A deleted deal hides itself, its activities and stage events, but not its organization, contacts or contact-only activities. An activity linked to both a contact and a deal is hidden if either is hidden. Apply these rules in list, search, detail, pipeline, timeline and dashboard queries, not just in the frontend. Direct reads or mutations of hidden records return not found, and new or changed references to hidden records are rejected. The underlying rows remain stored.

The deal's primary-contact foreign key remains non-null in storage after contact deletion. The API returns a null primary-contact representation rather than the hidden contact's identifier or details; the UI labels it "Contact unavailable". A deal can otherwise be edited or moved without replacing that contact. Creating a deal, selecting a new contact or changing organization requires an active primary contact from the selected organization.
