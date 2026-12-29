# Organizations, contacts and deals

### Organizations, Contacts and Deals [RECORD-UI]

- Each section has a searchable, sortable table, an add action, and row actions to view/edit/delete.
- Contact lists can be filtered by contact status: Lead, Qualified or Customer.
- Deal rows show stage, organization, primary contact, value, probability and expected or actual close date. Late open deals are visually distinct.
- Organization detail pages show linked contacts and deals. Contact detail pages show the organization and a newest-first timeline. Deal detail pages show its fields and a newest-first timeline.
- Add and edit forms use visible labels, field-level validation and clear save/cancel actions. Confirm destructive actions before applying them.
- Every organization, contact and deal view shows who added the record and who last changed it. Display a user's display name when available; otherwise display their email.
- Before deletion, explain what happens to linked records. Organizations, contacts and deals are soft-deleted without cascading deletion; retain their rows and relationships. A deleted organization hides its contacts and deals. A deleted contact does not hide its organization or deals; a deleted deal does not hide its organization or contacts. Hide activities linked to a hidden contact or deal and stage events linked to a hidden deal. Apply visibility to all backend responses and aggregates as well as the UI; direct reads or mutations of hidden records return not found.
- If a visible deal's primary contact is deleted, do not expose that contact's ID or details in the deal response. Return a null primary-contact representation, and show "Contact unavailable" in the UI with an option to select an active replacement from the deal's organization. The deal remains visible and usable in lists, pipeline, reporting and stage changes.
