from sqlalchemy import select
from sqlalchemy.engine import Connection

from backend.db.tables import contacts, deals, organizations
from backend.db.visibility import visible_contact, visible_deal, visible_org


def search_records(
    connection: Connection, query: str
) -> dict[str, list[dict[str, int | str]]]:
    term = query.strip().casefold()
    if not term:
        return {"organizations": [], "contacts": [], "deals": []}

    organizations_result = connection.execute(
        select(organizations.c.id, organizations.c.name)
        .where(visible_org())
        .order_by(organizations.c.name.asc(), organizations.c.id.asc())
    ).mappings()
    contacts_result = connection.execute(
        select(contacts.c.id, contacts.c.name, contacts.c.organization_id)
        .join(organizations, organizations.c.id == contacts.c.organization_id)
        .where(visible_contact())
        .order_by(contacts.c.name.asc(), contacts.c.id.asc())
    ).mappings()
    deals_result = connection.execute(
        select(deals.c.id, deals.c.name, deals.c.organization_id)
        .join(organizations, organizations.c.id == deals.c.organization_id)
        .where(visible_deal())
        .order_by(deals.c.name.asc(), deals.c.id.asc())
    ).mappings()
    return {
        "organizations": [
            dict(row)
            for row in organizations_result
            if term in str(row["name"]).casefold()
        ],
        "contacts": [
            dict(row) for row in contacts_result if term in str(row["name"]).casefold()
        ],
        "deals": [
            dict(row) for row in deals_result if term in str(row["name"]).casefold()
        ],
    }
