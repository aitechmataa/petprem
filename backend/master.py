import re
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from core import ROLES, VISIBILITY, db, hash_password, is_staff, new_id, now_iso, require_admin

router = APIRouter(prefix="/api")

TYPES = ["task_category", "alert_type", "city", "specialty_tag", "directory_category"]
GROUPS = ["pet_care", "rescue"]
COMPLETIONS = ["video", "summary", "note"]


async def items(type_: str, active_only: bool = True):
    q = {"type": type_}
    if active_only:
        q["active"] = True
    return await db.master_data.find(q, {"_id": 0}).sort([("sort", 1), ("label", 1)]).to_list(500)


async def active_keys(type_: str):
    return {d["key"] for d in await items(type_)}


async def get_item(type_: str, key: str):
    return await db.master_data.find_one({"type": type_, "key": key}, {"_id": 0})


def clean_meta(type_: str, meta: dict):
    meta = meta or {}
    if type_ == "task_category":
        group, completion = meta.get("group"), meta.get("completion")
        if group not in GROUPS or completion not in COMPLETIONS:
            raise HTTPException(400, "Task categories need a group and a completion type")
        return {"group": group, "completion": completion, "safety": bool(meta.get("safety"))}
    if type_ == "city":
        areas = []
        for a in meta.get("areas") or []:
            name, pin = str(a.get("name", "")).strip()[:60], str(a.get("pincode", "")).strip()
            if not name:
                continue
            if pin and not re.fullmatch(r"\d{6}", pin):
                raise HTTPException(400, f"Pin code for {name} must be 6 digits")
            areas.append({"name": name, "pincode": pin})
        return {"areas": areas[:200]}
    return {}


@router.get("/master")
async def all_master():
    docs = await db.master_data.find({}, {"_id": 0}).sort([("sort", 1), ("label", 1)]).to_list(2000)
    out = {t: [] for t in TYPES}
    for d in docs:
        out[d["type"]].append(d)
    return out


class MasterIn(BaseModel):
    type: str
    label: str = Field(min_length=2, max_length=60)
    meta: dict = {}
    sort: int = 100


class MasterUpdate(BaseModel):
    label: Optional[str] = Field(None, min_length=2, max_length=60)
    active: Optional[bool] = None
    sort: Optional[int] = None
    meta: Optional[dict] = None


@router.post("/admin/master")
async def add_master(body: MasterIn, user=Depends(require_admin)):
    if body.type not in TYPES:
        raise HTTPException(400, "Unknown master data type")
    label = body.label.strip()
    key = label if body.type in ("city", "specialty_tag") else re.sub(r"[^a-z0-9]+", "_", label.lower()).strip("_")
    if not key or await get_item(body.type, key):
        raise HTTPException(400, "An entry with this name already exists")
    doc = {"item_id": new_id("md"), "type": body.type, "key": key, "label": label, "active": True, "sort": body.sort,
           "meta": clean_meta(body.type, body.meta), "is_default": False, "created_by": user["user_id"], "created_at": now_iso()}
    await db.master_data.insert_one(doc)
    doc.pop("_id", None)
    return doc


@router.put("/admin/master/{item_id}")
async def edit_master(item_id: str, body: MasterUpdate, user=Depends(require_admin)):
    doc = await db.master_data.find_one({"item_id": item_id}, {"_id": 0})
    if not doc:
        raise HTTPException(404, "Entry not found")
    upd = {}
    if body.label is not None:
        if doc["type"] in ("city", "specialty_tag") and body.label.strip() != doc["label"]:
            raise HTTPException(400, "City and tag names can't be renamed; add a new one and switch this off instead")
        upd["label"] = body.label.strip()
    if body.active is not None:
        upd["active"] = body.active
    if body.sort is not None:
        upd["sort"] = body.sort
    if body.meta is not None:
        upd["meta"] = clean_meta(doc["type"], body.meta)
    upd["updated_at"] = now_iso()
    await db.master_data.update_one({"item_id": item_id}, {"$set": upd})
    return await db.master_data.find_one({"item_id": item_id}, {"_id": 0})


class MemberIn(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    email: str
    password: str = Field(min_length=8, max_length=128)
    role: str
    city: str
    neighborhood: str = ""
    pincode: str = ""
    phone: str = ""
    whatsapp: str = ""
    contact_visibility: str = "logged_in"
    is_verified: bool = False
    specialty_tags: List[str] = []
    bio: str = Field("", max_length=400)


@router.post("/admin/users")
async def add_member(body: MemberIn, user=Depends(require_admin)):
    from server import clean_phone, validate_location
    email = body.email.strip().lower()
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
        raise HTTPException(400, "Please enter a valid email")
    if body.role not in ROLES or body.contact_visibility not in VISIBILITY:
        raise HTTPException(400, "Invalid role or visibility")
    if await db.users.find_one({"email": email}):
        raise HTTPException(400, "An account with this email already exists")
    nb, pin = await validate_location(body.city, body.neighborhood, body.pincode)
    phone = clean_phone(body.phone)
    doc = {
        "user_id": new_id("user"), "email": email, "name": body.name.strip(), "picture": None,
        "password_hash": hash_password(body.password), "city": body.city, "neighborhood": nb, "pincode": pin,
        "role": body.role, "phone": phone, "whatsapp": clean_phone(body.whatsapp) or phone,
        "contact_visibility": body.contact_visibility, "bio": body.bio.strip(), "is_verified": body.is_verified,
        "specialty_tags": [t.strip()[:40] for t in body.specialty_tags if t.strip()][:8], "helps_completed": 0,
        "is_admin": False, "is_moderator": False, "profile_complete": True,
        "created_by": user["user_id"], "created_at": now_iso(),
    }
    await db.users.insert_one(doc)
    doc.pop("_id", None)
    doc.pop("password_hash", None)
    doc["is_staff"] = is_staff(doc)
    return doc
