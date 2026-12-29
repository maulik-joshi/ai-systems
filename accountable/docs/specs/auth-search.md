# Authentication, search and user menu

## Authentication [AUTH]

- Use Supabase Auth with email and password.
- The browser holds only the Supabase publishable key. There is no sign-up page; people are added in Supabase's dashboard.
- The backend checks the Supabase token on every API request and takes the user identity from the verified token, never from request data.
- Signed-out users see the sign-in screen on every page, and every API route refuses unauthenticated requests. Signed-in users can use the product normally.
- End-to-end tests and `ui-check` use a deterministic test sign-in without anyone's real password and never contact Supabase. CI requires no Supabase secrets.
- Everyone can do everything. Roles and permissions are out of scope.

## Search [SEARCH]

- Provide a search box in the top bar.
- Search shows grouped live results for organizations, contacts and deals.
- Search matches record names only, ignores case, and behaves the same on SQLite and Postgres.
- Selecting a result opens that record's detail page.

## User attribution [ATTRIBUTION]

- Every organization, contact, deal and activity records who added it and who last changed it.
- Record and activity views show the creator and last editor. Display a user's display name when available; otherwise display their email.

## User menu and theme

- The user menu under the user's initials contains the Light, Dark and System theme choices and Sign out.
- Remember the selected theme. System follows the device's setting.
