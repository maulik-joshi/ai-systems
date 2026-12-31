from contextlib import asynccontextmanager
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Any, Optional
from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from starlette.responses import FileResponse
from starlette.types import Scope
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import select, update, delete as sqldel, func

from backend.db.engine import get_engine
from backend.db.migrate import upgrade_database
from backend.db.tables import (
    organizations,
    contacts,
    deals,
    activities,
    deal_stage_events,
)
from backend.db.visibility import visible_contact, visible_deal, visible_org
from backend.errors import not_found, validation, conflict
from backend.seed import seed_database
from backend.auth import UserIdentity, current_user
from backend.routes.search import router as search_router


@asynccontextmanager
async def lifespan(_app: FastAPI):
    upgrade_database()
    seed_database()
    yield


app = FastAPI(
    title="Accountable",
    lifespan=lifespan,
    dependencies=[Depends(current_user)],
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://127.0.0.1:5173", "http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(search_router)


class SPAStaticFiles(StaticFiles):
    async def get_response(self, path: str, scope: Scope):
        if path.startswith("api/"):
            return await super().get_response(path, scope)
        if "." not in Path(path).name:
            if self.directory is None:
                raise RuntimeError("Frontend directory is not configured")
            return FileResponse(Path(self.directory) / "index.html")
        try:
            return await super().get_response(path, scope)
        except HTTPException as exc:
            if exc.status_code != 404:
                raise
            return await super().get_response("index.html", scope)


STAGES = ["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"]
DEFAULTS = {
    "New": 10,
    "Qualified": 25,
    "Proposal": 50,
    "Negotiation": 75,
    "Won": 100,
    "Lost": 0,
}


def expected_cents(value_cents: int, probability: int) -> int:
    return (value_cents * probability + 50) // 100


class OrgIn(BaseModel):
    name: str = Field(min_length=1)
    website: str = ""
    industry: str = ""
    notes: str = ""

    @field_validator("name")
    @classmethod
    def trim_name(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Name is required")
        return value


class ContactIn(BaseModel):
    name: str = Field(min_length=1)
    email: str = ""
    phone: str = ""
    job_title: str = ""
    organization_id: int
    status: str

    @field_validator("name")
    @classmethod
    def trim_name(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Name is required")
        return value


class DealIn(BaseModel):
    name: str = Field(min_length=1)
    organization_id: int
    primary_contact_id: int
    stage: str = "New"
    value_cents: int = Field(ge=0)
    probability: Optional[int] = Field(default=None, ge=0, le=100)
    expected_close_date: Optional[date] = None

    @field_validator("name")
    @classmethod
    def trim_name(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Name is required")
        return value


class DealUpdate(BaseModel):
    name: str = Field(min_length=1)
    organization_id: int
    primary_contact_id: Optional[int] = None
    stage: str
    value_cents: int = Field(ge=0)
    probability: Optional[int] = Field(default=None, ge=0, le=100)
    expected_close_date: Optional[date] = None

    @field_validator("name")
    @classmethod
    def trim_name(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Name is required")
        return value


def now():
    return datetime.now(timezone.utc)


def attribution(user: UserIdentity) -> dict[str, str]:
    return {
        "created_by": user.label,
        "updated_by": user.label,
        "created_by_id": user.user_id,
        "updated_by_id": user.user_id,
    }


def editor_attribution(user: UserIdentity) -> dict[str, str]:
    return {"updated_by": user.label, "updated_by_id": user.user_id}


def visible_org_row(c, oid):
    r = (
        c.execute(select(organizations).where(organizations.c.id == oid, visible_org()))
        .mappings()
        .first()
    )
    return r


def visible_contact_row(c, cid):
    r = (
        c.execute(
            select(contacts)
            .join(organizations, organizations.c.id == contacts.c.organization_id)
            .where(contacts.c.id == cid, visible_contact())
        )
        .mappings()
        .first()
    )
    return r


def visible_deal_row(c, did):
    r = (
        c.execute(
            select(deals)
            .join(organizations, organizations.c.id == deals.c.organization_id)
            .where(deals.c.id == did, visible_deal())
        )
        .mappings()
        .first()
    )
    return r


def require_visible_org(c, oid):
    row = (
        c.execute(select(organizations).where(organizations.c.id == oid))
        .mappings()
        .first()
    )
    if row is None:
        validation("Organization does not exist")
    if row["deleted_at"] is not None:
        not_found("Organization")
    return row


def require_visible_contact(c, cid):
    row = c.execute(select(contacts).where(contacts.c.id == cid)).mappings().first()
    if row is None:
        validation("Contact does not exist")
    if not visible_contact_row(c, cid):
        not_found("Contact")
    return row


def require_visible_deal(c, did):
    row = c.execute(select(deals).where(deals.c.id == did)).mappings().first()
    if row is None:
        validation("Deal does not exist")
    if not visible_deal_row(c, did):
        not_found("Deal")
    return row


def org_dict(r):
    return dict(r) if r else None


def inserted_id(result: Any) -> int:
    value = result.inserted_primary_key[0]
    if value is None:
        raise RuntimeError("Insert did not return a primary key")
    return int(value)


def result_dict(result: Any) -> dict:
    row = result.mappings().first()
    if row is None:
        raise RuntimeError("Expected inserted row was not found")
    return dict(row)


def row_dict(row: Any) -> dict:
    if row is None:
        raise RuntimeError("Expected row was not found")
    return dict(row)


@app.get("/api/organizations")
def organizations_list(search: str = "", sort: str = "name", order: str = "asc"):
    with get_engine().connect() as c:
        stmt = select(organizations).where(visible_org())
        if search:
            stmt = stmt.where(func.lower(organizations.c.name).contains(search.lower()))
        col = {
            "name": organizations.c.name,
            "industry": organizations.c.industry,
            "id": organizations.c.id,
        }.get(sort, organizations.c.name)
        stmt = stmt.order_by(
            col.asc() if order == "asc" else col.desc(), organizations.c.id.asc()
        )
        return [dict(r) for r in c.execute(stmt).mappings()]


@app.post("/api/organizations", status_code=201)
def organizations_create(body: OrgIn, user: UserIdentity = Depends(current_user)):
    with get_engine().begin() as c:
        r = c.execute(
            organizations.insert().values(
                name=body.name,
                website=body.website,
                industry=body.industry,
                notes=body.notes,
                created_at=now(),
                updated_at=now(),
                **attribution(user),
            )
        )
        oid = inserted_id(r)
        return result_dict(
            c.execute(select(organizations).where(organizations.c.id == oid))
        )


@app.get("/api/organizations/{oid}")
def organization_detail(oid: int):
    with get_engine().connect() as c:
        org = visible_org_row(c, oid)
        if not org:
            not_found("Organization")
        cs = [
            dict(r)
            for r in c.execute(
                select(contacts)
                .join(organizations, organizations.c.id == contacts.c.organization_id)
                .where(contacts.c.organization_id == oid, visible_contact())
                .order_by(contacts.c.name)
            ).mappings()
        ]
        ds = [
            deal_response(c, r)
            for r in c.execute(
                select(deals)
                .join(organizations, organizations.c.id == deals.c.organization_id)
                .where(deals.c.organization_id == oid, visible_deal())
                .order_by(deals.c.position)
            ).mappings()
        ]
        return {"organization": dict(org), "contacts": cs, "deals": ds}


@app.put("/api/organizations/{oid}")
def organizations_update(
    oid: int, body: OrgIn, user: UserIdentity = Depends(current_user)
):
    with get_engine().begin() as c:
        if not visible_org_row(c, oid):
            not_found("Organization")
        c.execute(
            update(organizations)
            .where(organizations.c.id == oid)
            .values(
                name=body.name,
                website=body.website,
                industry=body.industry,
                notes=body.notes,
                updated_at=now(),
                **editor_attribution(user),
            )
        )
        return result_dict(
            c.execute(select(organizations).where(organizations.c.id == oid))
        )


@app.delete("/api/organizations/{oid}")
def organizations_delete(oid: int, user: UserIdentity = Depends(current_user)):
    with get_engine().begin() as c:
        if not visible_org_row(c, oid):
            not_found("Organization")
        c.execute(
            update(organizations)
            .where(organizations.c.id == oid)
            .values(deleted_at=now(), updated_at=now(), **editor_attribution(user))
        )
        return {"deleted": True}


@app.get("/api/contacts")
def contacts_list(
    search: str = "", status: str = "", sort: str = "name", order: str = "asc"
):
    with get_engine().connect() as c:
        stmt = (
            select(contacts)
            .join(organizations, organizations.c.id == contacts.c.organization_id)
            .where(visible_contact())
        )
        if search:
            stmt = stmt.where(func.lower(contacts.c.name).contains(search.lower()))
        if status:
            if status.lower() not in ("lead", "qualified", "customer"):
                validation("Invalid contact status")
            stmt = stmt.where(contacts.c.status == status.lower())
        col = {
            "name": contacts.c.name,
            "status": contacts.c.status,
            "email": contacts.c.email,
            "id": contacts.c.id,
        }.get(sort, contacts.c.name)
        stmt = stmt.order_by(
            col.asc() if order == "asc" else col.desc(), contacts.c.id.asc()
        )
        rows = []
        for r in c.execute(stmt).mappings():
            d = dict(r)
            d["organization"] = result_dict(
                c.execute(
                    select(organizations).where(
                        organizations.c.id == d["organization_id"]
                    )
                )
            )
            rows.append(d)
        return rows


@app.post("/api/contacts", status_code=201)
def contacts_create(body: ContactIn, user: UserIdentity = Depends(current_user)):
    if body.status not in ("lead", "qualified", "customer"):
        validation("Invalid contact status")
    with get_engine().begin() as c:
        require_visible_org(c, body.organization_id)
        r = c.execute(
            contacts.insert().values(
                name=body.name,
                email=body.email,
                phone=body.phone,
                job_title=body.job_title,
                organization_id=body.organization_id,
                status=body.status,
                created_at=now(),
                updated_at=now(),
                **attribution(user),
            )
        )
        cid = inserted_id(r)
        return result_dict(c.execute(select(contacts).where(contacts.c.id == cid)))


@app.get("/api/contacts/{cid}")
def contact_detail(cid: int):
    with get_engine().connect() as c:
        r = visible_contact_row(c, cid)
        if not r:
            not_found("Contact")
        d = dict(r)
        d["organization"] = result_dict(
            c.execute(
                select(organizations).where(organizations.c.id == r["organization_id"])
            )
        )
        deals_visible = [
            deal_response(c, x)
            for x in c.execute(
                select(deals)
                .join(organizations, organizations.c.id == deals.c.organization_id)
                .where(
                    deals.c.primary_contact_id == cid,
                    visible_deal(),
                    deals.c.organization_id == r["organization_id"],
                )
            ).mappings()
        ]
        timeline = timeline_for(c, contact_id=cid)
        return {"contact": d, "deals": deals_visible, "timeline": timeline}


@app.patch("/api/contacts/{cid}")
@app.put("/api/contacts/{cid}")
def contacts_update(
    cid: int, body: ContactIn, user: UserIdentity = Depends(current_user)
):
    if body.status not in ("lead", "qualified", "customer"):
        validation("Invalid contact status")
    with get_engine().begin() as c:
        if not visible_contact_row(c, cid):
            not_found("Contact")
        require_visible_org(c, body.organization_id)
        c.execute(
            update(contacts)
            .where(contacts.c.id == cid)
            .values(
                name=body.name,
                email=body.email,
                phone=body.phone,
                job_title=body.job_title,
                organization_id=body.organization_id,
                status=body.status,
                updated_at=now(),
                **editor_attribution(user),
            )
        )
        return result_dict(c.execute(select(contacts).where(contacts.c.id == cid)))


@app.delete("/api/contacts/{cid}")
def contacts_delete(cid: int, user: UserIdentity = Depends(current_user)):
    with get_engine().begin() as c:
        if not visible_contact_row(c, cid):
            not_found("Contact")
        c.execute(
            update(contacts)
            .where(contacts.c.id == cid)
            .values(deleted_at=now(), updated_at=now(), **editor_attribution(user))
        )
        return {"deleted": True}


def deal_response(c, r):
    d = dict(r)
    cid = d["primary_contact_id"]
    cr = visible_contact_row(c, cid) if cid else None
    d["primary_contact"] = (
        dict(cr) if cr and cr["organization_id"] == d["organization_id"] else None
    )
    if d["primary_contact"] is None:
        d["primary_contact_id"] = None
    d["organization"] = result_dict(
        c.execute(
            select(organizations).where(organizations.c.id == d["organization_id"])
        )
    )
    return d


@app.get("/api/deals")
def deals_list(search: str = "", sort: str = "name", order: str = "asc"):
    with get_engine().connect() as c:
        stmt = (
            select(deals)
            .join(organizations, organizations.c.id == deals.c.organization_id)
            .where(visible_deal())
        )
        if search:
            stmt = stmt.where(func.lower(deals.c.name).contains(search.lower()))
        col = {
            "name": deals.c.name,
            "stage": deals.c.stage,
            "value": deals.c.value_cents,
            "probability": deals.c.probability,
            "id": deals.c.id,
        }.get(sort, deals.c.name)
        stmt = stmt.order_by(
            col.asc() if order == "asc" else col.desc(), deals.c.id.asc()
        )
        return [deal_response(c, r) for r in c.execute(stmt).mappings()]


@app.post("/api/deals", status_code=201)
def deals_create(body: DealIn, user: UserIdentity = Depends(current_user)):
    if body.stage not in STAGES:
        validation("Invalid stage")
    with get_engine().begin() as c:
        require_visible_org(c, body.organization_id)
        cr = visible_contact_row(c, body.primary_contact_id)
        if cr is None:
            require_visible_contact(c, body.primary_contact_id)
        if not cr or cr["organization_id"] != body.organization_id:
            validation("Primary contact must belong to the organization")
        position = c.execute(
            select(func.count())
            .select_from(
                deals.join(organizations, organizations.c.id == deals.c.organization_id)
            )
            .where(deals.c.stage == body.stage, visible_deal())
        ).scalar_one()
        probability = (
            DEFAULTS[body.stage]
            if body.stage in ("Won", "Lost") or body.probability is None
            else body.probability
        )
        vals = dict(
            name=body.name,
            organization_id=body.organization_id,
            primary_contact_id=body.primary_contact_id,
            stage=body.stage,
            value_cents=body.value_cents,
            probability=probability,
            expected_close_date=body.expected_close_date,
            position=position,
            created_at=now(),
            updated_at=now(),
            **attribution(user),
        )
        if body.stage in ("Won", "Lost"):
            vals["actual_close_date"] = now().date()
        if body.stage == "Won":
            vals.update(won_value_cents=body.value_cents, won_at=now())
        r = c.execute(deals.insert().values(**vals))
        did = inserted_id(r)
        rr = visible_deal_row(c, did)
        return deal_response(c, rr)


@app.get("/api/deals/{did}")
def deal_detail(did: int):
    with get_engine().connect() as c:
        r = visible_deal_row(c, did)
        if not r:
            not_found("Deal")
        return {"deal": deal_response(c, r), "timeline": timeline_for(c, deal_id=did)}


@app.patch("/api/deals/{did}")
@app.put("/api/deals/{did}")
def deals_update(
    did: int, body: DealUpdate, user: UserIdentity = Depends(current_user)
):
    if body.stage not in STAGES:
        validation("Invalid stage")
    with get_engine().begin() as c:
        r = visible_deal_row(c, did)
        if not r:
            not_found("Deal")
        if body.stage != r["stage"]:
            conflict("Use the pipeline placement operation to change stage")
        require_visible_org(c, body.organization_id)
        target_contact_id = body.primary_contact_id or r["primary_contact_id"]
        cr = visible_contact_row(c, target_contact_id)
        if cr and cr["organization_id"] != body.organization_id:
            validation("Primary contact must belong to the organization")
        if not cr:
            old_contact_id = r["primary_contact_id"]
            if (
                body.organization_id != r["organization_id"]
                or target_contact_id != old_contact_id
            ):
                if (
                    c.execute(
                        select(contacts.c.id).where(contacts.c.id == target_contact_id)
                    ).scalar_one_or_none()
                    is not None
                ):
                    not_found("Contact")
                validation("Primary contact does not exist")
        probability = r["probability"] if body.probability is None else body.probability
        c.execute(
            update(deals)
            .where(deals.c.id == did)
            .values(
                name=body.name,
                organization_id=body.organization_id,
                primary_contact_id=target_contact_id,
                value_cents=body.value_cents,
                probability=probability,
                expected_close_date=body.expected_close_date,
                updated_at=now(),
                **editor_attribution(user),
            )
        )
        rr = visible_deal_row(c, did)
        return deal_response(c, rr)


@app.delete("/api/deals/{did}")
def deals_delete(did: int, user: UserIdentity = Depends(current_user)):
    with get_engine().begin() as c:
        if not visible_deal_row(c, did):
            not_found("Deal")
        c.execute(
            update(deals)
            .where(deals.c.id == did)
            .values(deleted_at=now(), updated_at=now(), **editor_attribution(user))
        )
        return {"deleted": True}


class PlacementIn(BaseModel):
    stage: str
    position: int = Field(ge=0)


@app.put("/api/pipeline/deals/{did}/placement")
def pipeline_move(
    did: int, body: PlacementIn, user: UserIdentity = Depends(current_user)
):
    if body.stage not in STAGES:
        validation("Invalid stage")
    with get_engine().begin() as c:
        r = visible_deal_row(c, did)
        if not r:
            not_found("Deal")
        old_stage = r["stage"]
        if old_stage in ("Won", "Lost") and body.stage != old_stage:
            conflict("Won and Lost deals are terminal")
        same = old_stage == body.stage
        visible_ordering = deals.join(
            organizations, organizations.c.id == deals.c.organization_id
        )
        destination = [
            dict(x)
            for x in c.execute(
                select(deals)
                .select_from(visible_ordering)
                .where(deals.c.stage == body.stage, visible_deal())
                .order_by(deals.c.position.asc(), deals.c.id.asc())
            ).mappings()
        ]
        source = [
            dict(x)
            for x in c.execute(
                select(deals)
                .select_from(visible_ordering)
                .where(deals.c.stage == old_stage, visible_deal())
                .order_by(deals.c.position.asc(), deals.c.id.asc())
            ).mappings()
        ]
        if same:
            ordered = [x for x in destination if x["id"] != did]
            pos = min(body.position, len(ordered))
            ordered.insert(pos, dict(r))
            for i, x in enumerate(ordered):
                values = {"position": i}
                if x["id"] == did:
                    values.update(editor_attribution(user))
                c.execute(update(deals).where(deals.c.id == x["id"]).values(**values))
        else:
            remaining = [x for x in source if x["id"] != did]
            for i, x in enumerate(remaining):
                c.execute(update(deals).where(deals.c.id == x["id"]).values(position=i))
            ordered = [x for x in destination if x["id"] != did]
            pos = min(body.position, len(ordered))
            ordered.insert(pos, dict(r))
            vals = {
                "stage": body.stage,
                "probability": DEFAULTS[body.stage],
                "position": pos,
                "updated_at": now(),
                **editor_attribution(user),
            }
            if body.stage in ("Won", "Lost"):
                vals["actual_close_date"] = date.today()
            if body.stage == "Won":
                vals.update(won_value_cents=r["value_cents"], won_at=now())
            c.execute(update(deals).where(deals.c.id == did).values(**vals))
            for i, x in enumerate(ordered):
                if x["id"] != did:
                    c.execute(
                        update(deals).where(deals.c.id == x["id"]).values(position=i)
                    )
            c.execute(
                deal_stage_events.insert().values(
                    deal_id=did,
                    prior_stage=old_stage,
                    new_stage=body.stage,
                    event_time=now(),
                )
            )
        rr = visible_deal_row(c, did)
        return deal_response(c, rr)


@app.patch("/api/deals/{did}/stage")
def pipeline_stage_move(
    did: int, body: PlacementIn, user: UserIdentity = Depends(current_user)
):
    return pipeline_move(did, body, user)


class PositionIn(BaseModel):
    position: int = Field(ge=0)


@app.patch("/api/deals/{did}/position")
def pipeline_position_move(
    did: int, body: PositionIn, user: UserIdentity = Depends(current_user)
):
    with get_engine().connect() as c:
        deal = require_visible_deal(c, did)
    return pipeline_move(
        did, PlacementIn(stage=deal["stage"], position=body.position), user
    )


@app.get("/api/pipeline")
def pipeline():
    with get_engine().connect() as c:
        result: dict[str, dict[str, Any]] = {}
        for stage in STAGES:
            rows = [
                dict(r)
                for r in c.execute(
                    select(deals)
                    .join(organizations, organizations.c.id == deals.c.organization_id)
                    .where(deals.c.stage == stage, visible_deal())
                    .order_by(deals.c.position.asc(), deals.c.id.asc())
                ).mappings()
            ]
            gross = sum(r["value_cents"] for r in rows)
            expected = (
                sum(expected_cents(r["value_cents"], r["probability"]) for r in rows)
                if stage not in ("Won", "Lost")
                else 0
            )
            result[stage] = {
                "deals": [deal_response(c, r) for r in rows],
                "gross_cents": gross,
                "expected_cents": expected,
                "count": len(rows),
            }
        open_rows = [x for s in STAGES[:4] for x in result[s]["deals"]]
        return {
            "stages": result,
            "open_gross_cents": sum(r["value_cents"] for r in open_rows),
            "open_expected_cents": sum(
                expected_cents(r["value_cents"], r["probability"]) for r in open_rows
            ),
            "lost_gross_cents": result["Lost"]["gross_cents"],
        }


class ActivityIn(BaseModel):
    type: str
    description: str = Field(min_length=1)
    event_time: datetime
    contact_id: Optional[int] = None
    deal_id: Optional[int] = None
    follow_up_date: Optional[date] = None


def activity_visible(c, r):
    d = dict(r)
    if d["contact_id"]:
        cr = visible_contact_row(c, d["contact_id"])
        if not cr:
            return None
    if d["deal_id"]:
        dr = visible_deal_row(c, d["deal_id"])
        if not dr:
            return None
    return d


def timeline_for(c, contact_id=None, deal_id=None, page: int = 1, page_size: int = 100):
    if page < 1 or page_size < 1 or page_size > 200:
        validation("Page must be positive and page size must be between 1 and 200")
    items = []
    if contact_id:
        stmt = select(activities).where(activities.c.contact_id == contact_id)
        for r in c.execute(stmt).mappings():
            d = activity_visible(c, r)
            if d:
                d["kind"] = "activity"
                d["timestamp"] = d["event_time"]
                items.append(d)
    if deal_id:
        ar = select(activities).where(activities.c.deal_id == deal_id)
        for r in c.execute(ar).mappings():
            d = activity_visible(c, r)
            if d:
                d["kind"] = "activity"
                d["timestamp"] = d["event_time"]
                items.append(d)
        er = select(deal_stage_events).where(deal_stage_events.c.deal_id == deal_id)
        for r in c.execute(er).mappings():
            d = dict(r)
            d["kind"] = "stage"
            d["timestamp"] = d["event_time"]
            deal = c.execute(
                select(deals.c.name).where(deals.c.id == deal_id)
            ).scalar_one_or_none()
            d["description"] = (
                f"{deal} moved from {d['prior_stage']} to {d['new_stage']}"
            )
            items.append(d)
    unique = {(x["kind"], x["id"]): x for x in items}
    items = sorted(unique.values(), key=lambda x: x["timestamp"], reverse=True)
    start = (page - 1) * page_size
    return items[start : start + page_size]


@app.get("/api/activities")
def activities_list(
    contact_id: Optional[int] = None,
    deal_id: Optional[int] = None,
    page: int = 1,
    page_size: int = 100,
):
    if contact_id is None and deal_id is None:
        validation("A contact or deal is required for a timeline")
    with get_engine().connect() as c:
        if contact_id:
            require_visible_contact(c, contact_id)
            return timeline_for(
                c, contact_id=contact_id, page=page, page_size=page_size
            )
        if deal_id:
            require_visible_deal(c, deal_id)
            return timeline_for(c, deal_id=deal_id, page=page, page_size=page_size)
        return []


@app.post("/api/activities", status_code=201)
def activities_create(body: ActivityIn, user: UserIdentity = Depends(current_user)):
    if body.type not in ("note", "call", "email"):
        validation("Invalid activity type")
    if not body.contact_id and not body.deal_id:
        validation("Activity requires a contact or deal")
    with get_engine().begin() as c:
        if body.contact_id:
            require_visible_contact(c, body.contact_id)
        if body.deal_id:
            require_visible_deal(c, body.deal_id)
        r = c.execute(
            activities.insert().values(
                type=body.type,
                description=body.description,
                event_time=body.event_time,
                contact_id=body.contact_id,
                deal_id=body.deal_id,
                follow_up_date=body.follow_up_date,
                created_at=now(),
                updated_at=now(),
                **attribution(user),
            )
        )
        aid = inserted_id(r)
        return result_dict(c.execute(select(activities).where(activities.c.id == aid)))


@app.patch("/api/activities/{aid}")
@app.put("/api/activities/{aid}")
def activities_update(
    aid: int, body: ActivityIn, user: UserIdentity = Depends(current_user)
):
    if body.type not in ("note", "call", "email"):
        validation("Invalid activity type")
    if not body.contact_id and not body.deal_id:
        validation("Activity requires a contact or deal")
    with get_engine().begin() as c:
        r = (
            c.execute(select(activities).where(activities.c.id == aid))
            .mappings()
            .first()
        )
        if not r or not activity_visible(c, r):
            not_found("Activity")
        if body.contact_id:
            require_visible_contact(c, body.contact_id)
        if body.deal_id:
            require_visible_deal(c, body.deal_id)
        c.execute(
            update(activities)
            .where(activities.c.id == aid)
            .values(
                type=body.type,
                description=body.description,
                event_time=body.event_time,
                contact_id=body.contact_id,
                deal_id=body.deal_id,
                follow_up_date=body.follow_up_date,
                updated_at=now(),
                **editor_attribution(user),
            )
        )
        return result_dict(c.execute(select(activities).where(activities.c.id == aid)))


@app.get("/api/activities/{aid}")
def activities_read(aid: int):
    with get_engine().connect() as c:
        r = (
            c.execute(select(activities).where(activities.c.id == aid))
            .mappings()
            .first()
        )
        if not r or not activity_visible(c, r):
            not_found("Activity")
        return row_dict(r)


@app.delete("/api/activities/{aid}")
def activities_delete(aid: int, user: UserIdentity = Depends(current_user)):
    with get_engine().begin() as c:
        r = (
            c.execute(select(activities).where(activities.c.id == aid))
            .mappings()
            .first()
        )
        if not r or not activity_visible(c, r):
            not_found("Activity")
        c.execute(sqldel(activities).where(activities.c.id == aid))
        return {"deleted": True}


@app.patch("/api/activities/{aid}/completion")
@app.post("/api/activities/{aid}/complete")
def activities_complete(aid: int, user: UserIdentity = Depends(current_user)):
    with get_engine().begin() as c:
        r = (
            c.execute(select(activities).where(activities.c.id == aid))
            .mappings()
            .first()
        )
        if not r or not activity_visible(c, r):
            not_found("Activity")
        c.execute(
            update(activities)
            .where(activities.c.id == aid)
            .values(
                follow_up_done_at=now(),
                updated_at=now(),
                **editor_attribution(user),
            )
        )
        return result_dict(c.execute(select(activities).where(activities.c.id == aid)))


@app.get("/api/dashboard")
def dashboard():
    with get_engine().connect() as c:
        pipeline_data = pipeline()
        open_gross = pipeline_data["open_gross_cents"]
        open_expected = pipeline_data["open_expected_cents"]
        won = c.execute(
            select(deals)
            .join(organizations, organizations.c.id == deals.c.organization_id)
            .where(deals.c.stage == "Won", visible_deal())
        ).mappings()
        won_rows = [dict(r) for r in won]
        today = date.today()
        first_month = today.replace(day=1)
        start_year = first_month.year
        start_month = first_month.month - 11
        while start_month <= 0:
            start_month += 12
            start_year -= 1
        first_month = date(start_year, start_month, 1)
        won_rows = [
            r for r in won_rows if r["won_at"] and r["won_at"].date() >= first_month
        ]
        won_revenue = sum(
            r["won_value_cents"]
            if r["won_value_cents"] is not None
            else r["value_cents"]
            for r in won_rows
        )
        recent = []
        timeline_rows = c.execute(
            select(deal_stage_events)
            .join(deals, deals.c.id == deal_stage_events.c.deal_id)
            .join(organizations, organizations.c.id == deals.c.organization_id)
            .where(visible_deal())
            .order_by(deal_stage_events.c.event_time.desc())
            .limit(10)
        ).mappings()
        for r in timeline_rows:
            d = dict(r)
            d["kind"] = "stage"
            d["description"] = f"Deal moved from {d['prior_stage']} to {d['new_stage']}"
            recent.append(d)
        ar = c.execute(
            select(activities).order_by(activities.c.event_time.desc()).limit(20)
        ).mappings()
        for r in ar:
            d = activity_visible(c, r)
            if d:
                d["kind"] = "activity"
                recent.append(d)
        recent = sorted(
            recent,
            key=lambda x: (
                x["event_time"]
                if "event_time" in x and x["kind"] == "stage"
                else x["event_time"]
            ),
            reverse=True,
        )[:10]
        followups = []
        fr = c.execute(
            select(activities)
            .where(
                activities.c.follow_up_date.is_not(None),
                activities.c.follow_up_done_at.is_(None),
            )
            .order_by(activities.c.follow_up_date.asc())
        ).mappings()
        for r in fr:
            d = activity_visible(c, r)
            if d:
                d["overdue"] = d["follow_up_date"] < today
                followups.append(d)
        months: list[dict[str, Any]] = []
        for i in range(11, -1, -1):
            month = today.replace(day=1)
            y = month.year
            m = month.month - i
            while m <= 0:
                m += 12
                y -= 1
            bucket = date(y, m, 1)
            months.append({"month": bucket.isoformat(), "revenue_cents": 0, "deals": 0})
        for r in won_rows:
            won_at = r["won_at"]
            if won_at:
                bucket = won_at.date().replace(day=1)
                for m in months:
                    if m["month"] == bucket.isoformat():
                        m["revenue_cents"] += (
                            r["won_value_cents"]
                            if r["won_value_cents"] is not None
                            else r["value_cents"]
                        )
                        m["deals"] += 1
        return {
            "summary": {
                "won_count": len(won_rows),
                "won_revenue_cents": won_revenue,
                "open_gross_cents": open_gross,
                "open_expected_cents": open_expected,
            },
            "months": months,
            "pipeline": pipeline_data["stages"],
            "lost_gross_cents": pipeline_data["lost_gross_cents"],
            "recent": recent,
            "followups": followups,
        }


frontend_dist = Path(__file__).resolve().parent.parent / "frontend" / "dist"
if frontend_dist.is_dir():
    app.mount(
        "/",
        SPAStaticFiles(directory=str(frontend_dist), html=True),
        name="frontend",
    )
