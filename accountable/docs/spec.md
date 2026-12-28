# Accountable product spec

This is the authoritative description of Accountable as it exists today. Bracketed IDs identify requirement groups for traceability in the current change plan at `docs/changes/mvp/plan.md`. Each ID covers the entire section under its heading, including its paragraphs, lists and tables.

## Concerns

No unresolved product concerns are known. The design below treats contact status and deal stage as independent, makes Won and Lost terminal, applies directional soft-delete visibility, and requires every deal to retain a primary-contact reference.

## Product scope [SCOPE]

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies they deal with, who their contacts are, what is in the sales pipeline, what happened last with a customer or what needs doing next. Accountable addresses that problem as a business management system: today it is a complete local, single-user sales CRM for the everyday essentials, with a longer-term direction toward a broader Business OS including ERP.

The main user is one salesperson managing organizations, contacts, deals, activities and follow-ups. The pipeline is the primary workspace; the dashboard is the landing page. Accountable should feel sharp, modern and professional, and be a pleasure to use. The current product is intentionally a test bed for future development, organized around product features so it can grow without concentrating unrelated behavior in a few large files. Sign-in, collaboration, integrations, custom stages, mobile layouts and non-USD currencies are out of scope for the current product.

The app runs in Chrome and Edge without an internet connection after setup. Use the stack in `docs/TECH_STACK.md`: React, TypeScript and Vite in `frontend/`; FastAPI and Python in `backend/`; a local SQLite database accessed through SQLAlchemy Core. The frontend communicates with the backend through a JSON API.

## Information architecture and visual design

### App shell [SHELL]

- Land on the Dashboard after startup.
- Provide persistent navigation to Dashboard, Organizations, Contacts, Deals and Pipeline.
- Provide one persistent, keyboard-accessible light/dark mode toggle in the shared app shell so it is available on every page. Give the control a clear text and ARIA label.
- Use light mode as the default. Remember the user's choice in `localStorage` for the current browser profile; do not follow the device's color-scheme setting.
- Use clear page titles, concise action labels, and an obvious primary action for adding a record.
- On desktop, keep navigation and content within a restrained, consistent layout. Do not design a phone layout for this MVP.
- Use Instrument Sans for headings and body text, Instrument Serif sparingly for an accent, and JetBrains Mono for numbers and identifiers.

### Brand system [BRAND]

- Define colors as shared light and dark mode tokens. Do not scatter theme-specific overrides through feature components.
- In light mode, use a page background of `#F0F4F5` with white, rounded panels and cards. In dark mode, use a page background of `#04232E` with black panels and cards. Avoid panel outlines and one-edge borders in both modes.
- Use Midnight (`#073B4C`) for ink on light surfaces and Sea Mist (`#CDD8DB`) for ink on dark surfaces. Use Sea Green (`#06D6A0`) for primary actions, Marigold (`#FFC145`) and Coral (`#F78C6B`) as supporting accents. Darken bright accent colors where needed for readable small text on light backgrounds and lighten them where needed on dark backgrounds.
- Use Cerulean (`#118AB2`, white text) for information and Raspberry (`#EF476F`, white text) for alerts. Use the brand colors consistently across charts and pipeline stages; never use color alone to communicate meaning.
- Preserve the same semantic colors and visible labels in both modes. Text and UI graphics must meet WCAG 2.2 AA contrast targets: 4.5:1 for normal text and 3:1 for large text and UI graphics.
- Charts, dialogs, messages and empty states must use the active mode's tokens and remain readable.
- Keep gradients rare. Format every monetary amount with its USD currency symbol.
- Keep interface copy plain and businesslike, with short labels and no exclamation marks.

### Dashboard [DASH]

Show sales performance for the most recent 12 months, grouped by calendar month, plus current work and follow-ups:

- Summary values for deals won, revenue won, total open pipeline value and expected revenue.
- A line chart of monthly won revenue and deals won. Revenue uses the amount captured when a deal entered Won.
- A bar-chart funnel of gross value for deals currently in each stage, excluding records hidden by soft deletion. Do not probability-weight these bars.
- Show probability-weighted expected revenue separately as a dashboard summary and in the open-stage pipeline totals. This lets the gross-value funnel be compared with the open-pipeline total without conflating it with forecast revenue.
- A compact pipeline visualization showing stage order, deal counts and gross value, with stage probability available in the stage summary.
- Recent activity, including automatic deal-stage changes, and follow-ups grouped as upcoming or overdue. Marking a follow-up done removes it from active tasks while retaining its completion history.
- Provide useful empty states when a chart, activity list or task list has no data.

The weighted expected revenue for an open deal is `deal value * probability / 100`. Won and Lost deals are excluded from open-pipeline and expected-revenue totals, but remain available in historical reporting unless hidden because of soft deletion of the deal or its organization. Deleting a primary contact does not remove a visible deal from dashboard figures.

### Organizations, Contacts and Deals [RECORD-UI]

- Each section has a searchable, sortable table, an add action, and row actions to view/edit/delete.
- Contact lists can be filtered by contact status: Lead, Qualified or Customer.
- Deal rows show stage, organization, primary contact, value, probability and expected or actual close date. Late open deals are visually distinct.
- Organization detail pages show linked contacts and deals. Contact detail pages show the organization and a newest-first timeline. Deal detail pages show its fields and a newest-first timeline.
- Add and edit forms use visible labels, field-level validation and clear save/cancel actions. Confirm destructive actions before applying them.
- Before deletion, explain what happens to linked records. Organizations, contacts and deals are soft-deleted without cascading deletion; retain their rows and relationships. A deleted organization hides its contacts and deals. A deleted contact does not hide its organization or deals; a deleted deal does not hide its organization or contacts. Hide activities linked to a hidden contact or deal and stage events linked to a hidden deal. Apply visibility to all backend responses and aggregates as well as the UI; direct reads or mutations of hidden records return not found.
- If a visible deal's primary contact is deleted, do not expose that contact's ID or details in the deal response. Return a null primary-contact representation, and show "Contact unavailable" in the UI with an option to select an active replacement from the deal's organization. The deal remains visible and usable in lists, pipeline, reporting and stage changes.

### Pipeline [BOARD]

- Show six columns in this fixed order: New, Qualified, Proposal, Negotiation, Won, Lost.
- Show each deal as a card with its name, organization, value, probability and close date. Make overdue open deals stand out.
- Show total value and expected revenue for open deals on the board and for each open stage. Closed stages show their deal count and value but do not contribute to open totals.
- Allow a deal to be dragged between columns to change stage and dragged within a column to change its manual priority. Dropping anywhere in a column inserts it at the chosen position. Persist order after refresh.
- A stage change is recorded automatically in the deal timeline and Dashboard recent activity. Changing stage applies that stage's default probability; reordering within the same stage does not.
- Allow a deal to be added directly to a chosen column, initialized at that stage and its default probability.
- Won and Lost are terminal: cards in either column cannot move to another stage, though their order within that closed column may be changed.
- Provide a keyboard-accessible alternative for changing a deal's stage and priority. Keep stage names visible so color is not the only cue.

## Functional requirements

### Organizations [ORG]

An organization has a name, website, industry and notes. It can have multiple contacts and deals. Name is required; other fields may be blank. Search and sorting operate on visible records. Soft deletion preserves the organization, linked records and history in storage, but hides them from UI and backend responses.

### Contacts [CONTACT]

A contact has a name, email, phone, job title, organization and status (`lead`, `qualified` or `customer`). A contact is the lead; there is no separate Lead record or list. Contact status is independent of deal stage and does not set a deal's probability; "Qualified" as a contact status and "Qualified" as a deal stage are separate concepts. Contacts can be searched, sorted, filtered by status, edited and soft-deleted. Soft-deleting a contact hides that contact and its linked activities, but not its organization or deals; all rows remain in storage.

### Deals and probability [DEAL]

A deal has a name, organization, required primary-contact reference, stage, USD value, probability of close and expected or actual close date. On creation or when changing the primary contact or organization, require an active primary contact belonging to the selected organization. If that contact is later deleted, preserve the required stored reference while redacting the contact in responses; allow unrelated edits and stage changes, or selection of an active replacement. Deal stages and default probabilities are:

| Deal stage  | Default probability |
| ----------- | ------------------: |
| New         |                 10% |
| Qualified   |                 25% |
| Proposal    |                 50% |
| Negotiation |                 75% |
| Won         |                100% |
| Lost        |                  0% |

- Creating a deal in a stage initializes its probability to that stage's default.
- Moving a deal to a different stage replaces its probability with the new stage's default, including after a manual probability edit.
- Probability can be edited by hand from 0% to 100%. The manual value remains until the deal changes stage.
- Value must be non-negative. Store and calculate USD amounts without floating-point rounding errors.
- An open deal past its expected close date is late. Won and Lost are terminal closed stages and cannot be reopened or changed into one another.
- When a deal enters Won or Lost, record its actual close date. When it enters Won, retain the value and date from that transition for historical revenue, even if the deal's current value later changes. Record every stage change, including its previous and new stage and timestamp.
- Stage changes and value/probability updates must be persisted and reflected immediately in the pipeline, tables and dashboard.

### Activities and follow-ups [ACTIVITY]

An activity is a note, call or email related to a contact, a deal, or both. It has a description, an event or scheduled date/time, and optionally a follow-up date and completion state. Require at least one related contact or deal.

- Show activities newest first in relevant timelines. An activity related to both a contact and a deal appears in both timelines.
- Support past events and future scheduled events. Follow-ups appear on the Dashboard until marked done; overdue follow-ups are distinguished from upcoming ones.
- Marking a follow-up done records its completion time. Activity records can be edited and deleted, with confirmation before deletion.
- Automatically create a timeline/recent-activity entry for every deal-stage change; users do not have to log it themselves.

### Data lifecycle and sample data [DATA]

- Persist all changes across browser refreshes and application restarts.
- Seed realistic sample organizations, contacts at every status, deals at every stage (including historical wins/losses, future closes and late deals) and activities with upcoming and overdue follow-ups.
- Seed two open deals in each open stage, with gross stage totals of New $800,000, Qualified $600,000, Proposal $500,000 and Negotiation $400,000. Seed 18 Won deals totaling $247,850 and two Lost deals totaling $300,000; show Lost as a separate outcome, outside the funnel. The open deals total $2,300,000 gross and $780,000 probability-weighted expected revenue. This creates a funnel where New is largest and Won is smallest by gross value.
- The documented seed command resets the local database to the sample data.
- Support approximately 50 organizations, 100 contacts and 50 deals, plus an effectively unbounded number of activities for the local SQLite database.

## Architecture

### Selected stack and runtime [ARCH-STACK]

- **Frontend:** React and TypeScript, built and served by Vite from `frontend/`. Use typed feature modules and a shared JSON API client; the browser never connects directly to SQLite.
- **Backend:** Python 3.12, FastAPI and request/response validation models in `backend/`. The backend owns CRM rules, visibility filtering, dashboard calculations and all database access.
- **Database:** local SQLite, accessed through SQLAlchemy Core. Keep queries parameterized through SQLAlchemy Core rather than raw SQL. Persist the database on disk so changes survive refreshes and restarts.
- **Workspace and commands:** Node.js 24 or later (Node.js 26 LTS per `docs/TECH_STACK.md`), npm workspaces and uv for Python dependencies. `npm run dev` starts frontend and backend together, `npm test` runs all tests, and `npm run seed` resets the database to sample data.
- **Runtime:** local single-user use in Chrome and Edge; no network service, sign-in or external API is required. Keep the implementation compatible with the documented Mac, Linux and Windows startup command.

This separates the data-heavy interface from the local service while keeping deployment and data storage simple for an offline, single-user MVP. Choose mature libraries for tables, charts and drag-and-drop rather than implementing those complex controls from scratch; keep the library choices consistent with the stack and accessible interaction requirements.

Group backend schemas, services and queries by product feature. Keep persistence and database-dialect details behind a small database layer; domain rules must not depend on SQLite-specific behavior. Use SQLAlchemy Core for the MVP rather than introducing a second database or speculative repository abstractions. This reduces future migration work but does not guarantee portability to Supabase/PostgreSQL without adapting and testing queries, migrations and deployment.

### UI modules [ARCH-UI]

Organize the frontend by shared application infrastructure and product feature:

- **App shell and routing:** persistent navigation, page titles, the keyboard-accessible light/dark mode toggle and its `localStorage` preference, shared loading/error states, and routes for Dashboard, each record list and record detail, and Pipeline.
- **Shared UI:** searchable/sortable tables, labeled form controls, validation messages, confirmation dialogs, status and stage labels, money/date formatting, empty states and accessible buttons/menus. Shared components consume the active color tokens so charts, dialogs and messages follow the selected mode.
- **API client and types:** typed request/response contracts, query serialization, and common error handling. Feature screens call the API client rather than making ad hoc requests.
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
- **API routes:** FastAPI routers parse inputs, apply feature response schemas and map expected validation/not-found errors to clear HTTP responses.
- **Services:** enforce lifecycle rules, validate organization/contact relationships, calculate dashboard aggregates, and coordinate multi-row transactions for stage changes, close snapshots and board ordering.
- **Database access:** isolate engine configuration, transactions, SQLite-specific setup and SQLAlchemy Core table definitions in a database layer; keep feature queries with their features. Centralize active-record visibility predicates so every endpoint and aggregate applies the same soft-delete filtering. Pass a shared transaction through cross-feature operations; do not let an individual query commit independently.
- **Initialization and sample data:** use versioned migrations for initial schema creation and upgrades; keep migration scripts separate from data seeding. Apply pending migrations before serving requests or seeding. Seed only a new database; `npm run seed` deliberately resets it.
- **Testing:** frontend unit tests with Vitest, backend unit tests with pytest, and end-to-end tests in `e2e/` with Playwright Test using installed Google Chrome, as specified in `docs/TECH_STACK.md`.

Use a migration tool compatible with SQLAlchemy and SQLite. Track applied versions and test upgrades from an older populated schema, including relationships, soft-deleted records, stage order and win snapshots. A normal upgrade must not reset or reseed existing data. Stop startup and report an actionable error if a migration fails; provide a documented backup and recovery procedure rather than silently continuing against a partially upgraded database.

### Data model and integrity [ARCH-MODEL]

Use relational tables with stable primary keys, foreign keys and created/updated timestamps. Store USD values as integer cents; store probability as a bounded whole percentage from 0 through 100. Store close and follow-up dates as ISO dates, and event/completion times as timezone-aware timestamps.

- **`organizations`:** name, website, industry, notes and nullable `deleted_at`.
- **`contacts`:** name, email, phone, job title, organization reference, status and nullable `deleted_at`.
- **`deals`:** name, required organization and primary-contact references, stage, value in cents, probability, expected and actual close dates, immutable `won_value_cents` and `won_at` snapshots, position within its stage, and nullable `deleted_at`. Set the win snapshots once when a deal enters Won; validate that the primary contact belongs to the selected organization.
- **`activities`:** note/call/email type, description, event or scheduled time, optional follow-up date and completion time, plus optional contact and deal references. Require at least one reference.
- **`deal_stage_events`:** deal reference, prior stage, new stage and event timestamp. These immutable events provide the deal timeline; the deal's separate win snapshots preserve historical revenue if its current value is edited.

Keep foreign-key relationships when records are soft-deleted; do not cascade-delete related rows. A deleted organization hides its contacts, deals, related activities and deal stage events. A deleted contact hides itself and activities linked to it, but not its organization, deals, their stage events or deal-only activities. A deleted deal hides itself, its activities and stage events, but not its organization, contacts or contact-only activities. An activity linked to both a contact and a deal is hidden if either is hidden. Apply these rules in list, search, detail, pipeline, timeline and dashboard queries, not just in the frontend. Direct reads or mutations of hidden records return not found, and new or changed references to hidden records are rejected. The underlying rows remain stored.

The deal's primary-contact foreign key remains non-null in storage after contact deletion. The API returns a null primary-contact representation rather than the hidden contact's identifier or details; the UI labels it "Contact unavailable". A deal can otherwise be edited or moved without replacing that contact. Creating a deal, selecting a new contact or changing organization requires an active primary contact from the selected organization.

### JSON API [ARCH-API]

Expose REST-style JSON endpoints under `/api`. Use explicit request and response models; return the persisted representation after a successful mutation. Use a consistent error shape with a readable message and field details for validation failures: return 404 for missing or hidden records, 422 for invalid fields or references, and 409 for an illegal transition from a closed stage.

| Area          | Endpoints and behavior                                                                                                                                                                                                                                                        |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dashboard     | `GET /api/dashboard` returns 12-month wins/revenue, open-pipeline value and expected revenue, gross current-stage totals, recent activity and upcoming/overdue follow-ups.                                                                                                    |
| Organizations | `GET/POST /api/organizations`, `GET/PATCH/DELETE /api/organizations/{id}`; list supports search and stable sorting. `DELETE` sets `deleted_at` and hides dependent records.                                                                                                   |
| Contacts      | `GET/POST /api/contacts`, `GET/PATCH/DELETE /api/contacts/{id}`; list supports search, status filter and stable sorting. `DELETE` sets `deleted_at` and hides the contact and linked activities, but not its organization or deals.                                           |
| Deals         | `GET/POST /api/deals`, `GET/PATCH/DELETE /api/deals/{id}`; list supports search and stable sorting. `DELETE` soft-deletes and hides linked activities. Creating directly in Won or Lost initializes its actual close date; Won also captures the initial value and win time.  |
| Pipeline      | `GET /api/pipeline` returns visible deals grouped in fixed stage order with counts, gross value and open-stage expected revenue. `PATCH /api/deals/{id}/stage` changes stage and target position atomically; `PATCH /api/deals/{id}/position` reorders within the same stage. |
| Activities    | `GET/POST /api/activities`, `GET/PATCH/DELETE /api/activities/{id}`, and `PATCH /api/activities/{id}/completion` manage visible activities and follow-up completion. Timelines combine activity rows with stage-change events.                                                |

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

## Validation and acceptance [ACCEPT]

- Unit-test stage defaults, manual probability edits and resets on stage changes; calculations use cents and exclude closed stages from open totals.
- Unit-test win-value snapshots, stage-event creation, rejection of transitions out of Won/Lost, soft deletion without cascading and with linked-record filtering, same-organization primary-contact validation, activity links and follow-up completion.
- Test clean schema creation and versioned upgrades from an older populated database, including repeated startup, preservation of relationships/history and failure handling without reseeding.
- End-to-end test adding, searching, editing and deleting records; contact status filters; detail timelines; activity/follow-up flows; and all Dashboard sections.
- End-to-end test moving and reordering cards, adding a deal to a column, refreshing to confirm position and stage persistence, and verifying probability and totals update immediately.
- End-to-end test the light/dark mode toggle and verify that the selected mode remains active after a browser reload.
- Verify the seed command restores sample data and all changes survive refresh and restart.
- Use the app end to end in Chrome or Edge. Check each screen visually against this brand direction and confirm there are no browser-console errors.
- Save dashboard and pipeline screenshots in both modes under `docs/changes/dark-mode/` as `dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png` and `pipeline-dark.png`.
- Confirm light mode is visually unchanged apart from the mode toggle.
- `npm test` runs the frontend unit tests, backend tests and browser end-to-end tests, using a test database that does not alter the user's data.

## Selected mockup [MOCKUP]

Use [Mockup 1: Forecast desk](mockups/01-forecast-desk.html) as the implementation direction. Its persistent side navigation keeps the five work areas clear, while the dashboard gives revenue history and the stage-by-stage gross-value funnel equal prominence. Expected revenue remains a separate weighted metric, and the pipeline is one click away in the fixed six-stage board. Preserve this hierarchy and the brand palette during implementation.
