# Product scope

## Concerns

No unresolved product concerns are known. The design below treats contact status and deal stage as independent, makes Won and Lost terminal, applies directional soft-delete visibility, and requires every deal to retain a primary-contact reference.

## Product scope [SCOPE]

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies they deal with, who their contacts are, what is in the sales pipeline, what happened last with a customer or what needs doing next. Accountable addresses that problem as a business management system: it is a shared web CRM for the everyday essentials, with a longer-term direction toward a broader Business OS including ERP.

The main users are a small team managing the same organizations, contacts, deals, activities and follow-ups. The pipeline is the primary workspace; the dashboard is the landing page. Accountable should feel sharp, modern and professional, and be a pleasure to use. The current product is intentionally a test bed for future development, organized around product features so it can grow without concentrating unrelated behavior in a few large files. Integrations, custom stages, mobile layouts and non-USD currencies are out of scope for the current product.

Development and tests use local SQLite databases and do not require an internet connection. Deployed and other non-development environments use Postgres on Supabase and require an internet connection. Use the stack in `docs/TECH_STACK.md`: React, TypeScript and Vite in `frontend/`; FastAPI and Python in `backend/`; SQLAlchemy Core for database access. The frontend communicates with the backend through a JSON API.
