from sqlalchemy import and_, exists
from backend.db.tables import organizations, contacts, deals, activities, deal_stage_events

def visible_org():
    return organizations.c.deleted_at.is_(None)

def visible_contact():
    return and_(contacts.c.deleted_at.is_(None), organizations.c.deleted_at.is_(None))

def visible_deal():
    return and_(deals.c.deleted_at.is_(None), organizations.c.deleted_at.is_(None))
