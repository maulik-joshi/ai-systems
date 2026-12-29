# Validation and acceptance

## Validation and acceptance [ACCEPT]

- Unit-test stage defaults, manual probability edits and resets on stage changes; calculations use cents and exclude closed stages from open totals.
- Unit-test win-value snapshots, stage-event creation, rejection of transitions out of Won/Lost, soft deletion without cascading and with linked-record filtering, same-organization primary-contact validation, activity links and follow-up completion.
- Test clean schema creation and versioned upgrades from an older populated database, including repeated startup, preservation of relationships/history and failure handling without reseeding.
- End-to-end test adding, searching, editing and deleting records; contact status filters; detail timelines; activity/follow-up flows; and all Dashboard sections.
- End-to-end test moving and reordering cards, adding a deal to a column, refreshing to confirm position and stage persistence, and verifying probability and totals update immediately.
- Unit-test signed-out request rejection, verified-user attribution, case-insensitive cross-record search and SQLite/Postgres-compatible search behavior.
- End-to-end test sign-in, signed-out page and API protection, attribution on organizations, contacts, deals and activities, and grouped global search for an organization, contact and deal.
- End-to-end test the user menu's Light, Dark and System choices, verify the selected mode remains active after a browser reload, and verify System follows device-theme changes.
- Verify the seed command restores sample data and all changes survive refresh and restart.
- Use the local app end to end in Chrome or Edge without Supabase. Check each screen visually against this brand direction and confirm there are no browser-console errors.
- Verify the built app runs as one Render web service, applies migrations on startup, serves the frontend and API, and signs in against Supabase using settings supplied by Render.
- Save dashboard and pipeline screenshots in both modes under `docs/changes/dark-mode/` as `dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png` and `pipeline-dark.png`.
- Confirm light mode is visually unchanged apart from the mode toggle.
- `npm test` runs the frontend unit tests, backend tests and browser end-to-end tests, using a test database that does not alter the user's data.
