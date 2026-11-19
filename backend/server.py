import asyncio
import hashlib
import logging
import os
import re
from datetime import datetime, timezone, timedelta
from pathlib import Path
from typing import List, Optional

import requests
from fastapi import APIRouter, Depends, FastAPI, File, HTTPException, Request, Response, UploadFile
from pydantic import BaseModel, Field
from pymongo import ASCENDING, DESCENDING, IndexModel
from starlette.middleware.cors import CORSMiddleware

from core import (
    APP_NAME, ROLES, VISIBILITY, area_filter, client, create_token, db,
    get_current_user, get_object, get_optional_user, hash_password, init_storage, is_staff, new_id, now_iso,
    public_user, put_object, require_staff, verify_password,
)
from seed import seed_all
from master import active_keys, get_item, router as master_router

logger = logging.getLogger("petprem")
logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")

INDEXES = {
    "users": [IndexModel([("user_id", ASCENDING)], name="user_id", unique=True),
              IndexModel([("email", ASCENDING)], name="email", unique=True)],
    "user_sessions": [IndexModel([("session_token", ASCENDING)], name="token")],
    "login_attempts": [IndexModel([("identifier", ASCENDING)], name="identifier")],
    "posts": [IndexModel([("post_id", ASCENDING)], name="post_id", unique=True),
              IndexModel([("is_featured", DESCENDING), ("urgent_rank", DESCENDING), ("created_at", DESCENDING)], name="feed_sort"),
              IndexModel([("city", ASCENDING), ("kind", ASCENDING)], name="city_kind")],
    "comments": [IndexModel([("post_id", ASCENDING), ("created_at", ASCENDING)], name="post_created")],
    "submissions": [IndexModel([("submission_id", ASCENDING)], name="submission_id", unique=True),
                    IndexModel([("helper_id", ASCENDING)], name="helper"), IndexModel([("task_id", ASCENDING)], name="task")],
    "threads": [IndexModel([("thread_id", ASCENDING)], name="thread_id", unique=True),
                IndexModel([("participants", ASCENDING), ("last_at", DESCENDING)], name="participants")],
    "messages": [IndexModel([("thread_id", ASCENDING), ("created_at", ASCENDING)], name="thread_created")],
    "directory": [IndexModel([("listing_id", ASCENDING)], name="listing_id", unique=True)],
    "files": [IndexModel([("storage_path", ASCENDING)], name="storage_path")],
    "master_data": [IndexModel([("type", ASCENDING), ("key", ASCENDING)], name="type_key", unique=True),
                    IndexModel([("item_id", ASCENDING)], name="item_id", unique=True)],
}


async def ensure_indexes():
    for coll, models in INDEXES.items():
        for m in models:
            try:
                await db[coll].create_indexes([m])
            except Exception as exc:
                logger.error("index %s.%s: %s", coll, m.document["name"], exc)


app = FastAPI()
api = APIRouter(prefix="/api")


def set_session_cookie(response: Response, token: str):
    response.set_cookie("session_token", token, httponly=True, secure=True, samesite="lax", max_age=7 * 86400, path="/")


def me_out(u):
    out = {k: v for k, v in u.items() if k != "password_hash"}
    out["is_staff"] = is_staff(u)
    return out


# ---------------- Auth ----------------
class RegisterIn(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    email: str
    password: str = Field(min_length=6, max_length=128)


class LoginIn(BaseModel):
    email: str
    password: str


def new_user_doc(email, name, picture=None, password_hash=None):
    return {
        "user_id": new_id("user"), "email": email, "name": name, "picture": picture, "password_hash": password_hash,
        "city": None, "neighborhood": "", "pincode": "", "role": None, "phone": "", "whatsapp": "",
        "contact_visibility": "logged_in", "bio": "", "is_verified": False, "specialty_tags": [],
        "helps_completed": 0, "is_admin": False, "is_moderator": False, "profile_complete": False,
        "created_at": now_iso(),
    }


@api.post("/auth/register")
async def register(body: RegisterIn, response: Response):
    email = body.email.strip().lower()
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
        raise HTTPException(400, "Please enter a valid email")
    if await db.users.find_one({"email": email}):
        raise HTTPException(400, "An account with this email already exists")
    doc = new_user_doc(email, body.name.strip(), password_hash=hash_password(body.password))
    await db.users.insert_one(doc)
    token = create_token(doc["user_id"], email)
    set_session_cookie(response, token)
    doc.pop("_id", None)
    return {"user": me_out(doc), "token": token}


@api.post("/auth/login")
async def login(body: LoginIn, request: Request, response: Response):
    email = body.email.strip().lower()
    ident = f"login:{email}"
    attempt = await db.login_attempts.find_one({"identifier": ident}, {"_id": 0})
    if attempt and attempt.get("count", 0) >= 5:
        locked = datetime.fromisoformat(attempt["last"]) + timedelta(minutes=15)
        if locked > datetime.now(timezone.utc):
            raise HTTPException(429, "Too many attempts. Try again in 15 minutes.")
        await db.login_attempts.delete_one({"identifier": ident})
    user = await db.users.find_one({"email": email}, {"_id": 0})
    if not user or not user.get("password_hash") or not verify_password(body.password, user["password_hash"]):
        await db.login_attempts.update_one({"identifier": ident}, {"$inc": {"count": 1}, "$set": {"last": now_iso()}}, upsert=True)
        raise HTTPException(401, "Invalid email or password")
    await db.login_attempts.delete_one({"identifier": ident})
    token = create_token(user["user_id"], email)
    set_session_cookie(response, token)
    return {"user": me_out(user), "token": token}


class GoogleIn(BaseModel):
    session_id: str


@api.post("/auth/google/session")
async def google_session(body: GoogleIn, response: Response):
    r = await asyncio.to_thread(
        requests.get, "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
        headers={"X-Session-ID": body.session_id}, timeout=20,
    )
    if r.status_code != 200:
        raise HTTPException(401, "Google sign-in failed")
    data = r.json()
    email = data["email"].lower()
    user = await db.users.find_one({"email": email}, {"_id": 0})
    if not user:
        user = new_user_doc(email, data.get("name") or email.split("@")[0], picture=data.get("picture"))
        await db.users.insert_one(user)
        user.pop("_id", None)
    elif not user.get("picture") and data.get("picture"):
        await db.users.update_one({"user_id": user["user_id"]}, {"$set": {"picture": data["picture"]}})
        user["picture"] = data["picture"]
    token = data["session_token"]
    await db.user_sessions.insert_one({
        "user_id": user["user_id"], "session_token": token,
        "expires_at": (datetime.now(timezone.utc) + timedelta(days=7)).isoformat(), "created_at": now_iso(),
    })
    set_session_cookie(response, token)
    user.pop("password_hash", None)
    return {"user": me_out(user), "token": token}


@api.get("/auth/me")
async def auth_me(user=Depends(get_current_user)):
    return me_out(user)


@api.post("/auth/logout")
async def logout(request: Request, response: Response):
    token = request.cookies.get("session_token") or request.headers.get("Authorization", "").replace("Bearer ", "")
    if token:
        await db.user_sessions.delete_one({"session_token": token})
    response.delete_cookie("session_token", path="/")
    return {"ok": True}


# ---------------- Profile ----------------
class ProfileIn(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    city: str
    neighborhood: str = ""
    pincode: str = ""
    role: str
    phone: str = ""
    whatsapp: str = ""
    contact_visibility: str = "logged_in"
    bio: str = Field("", max_length=400)


def clean_phone(v: str) -> str:
    digits = re.sub(r"\D", "", v or "")
    if not digits:
        return ""
    if len(digits) > 10 and digits.startswith("91"):
        digits = digits[-10:]
    if len(digits) != 10:
        raise HTTPException(400, "Phone/WhatsApp must be a 10-digit Indian mobile number")
    return digits


async def validate_location(city, neighborhood, pincode):
    if city not in await active_keys("city"):
        raise HTTPException(400, "Please choose a supported city")
    pincode = (pincode or "").strip()
    if pincode and not re.fullmatch(r"\d{6}", pincode):
        raise HTTPException(400, "Pin code must be 6 digits")
    if not (neighborhood or "").strip() and not pincode:
        raise HTTPException(400, "Add a neighborhood or pin code")
    return (neighborhood or "").strip(), pincode


@api.put("/users/me")
async def update_me(body: ProfileIn, user=Depends(get_current_user)):
    if body.role not in ROLES or body.contact_visibility not in VISIBILITY:
        raise HTTPException(400, "Invalid role or visibility")
    nb, pin = await validate_location(body.city, body.neighborhood, body.pincode)
    upd = {
        "name": body.name.strip(), "city": body.city, "neighborhood": nb, "pincode": pin, "role": body.role,
        "phone": clean_phone(body.phone), "whatsapp": clean_phone(body.whatsapp),
        "contact_visibility": body.contact_visibility, "bio": body.bio.strip(), "profile_complete": True,
    }
    await db.users.update_one({"user_id": user["user_id"]}, {"$set": upd})
    return me_out({**user, **upd})


async def earnings_for(user_id: str):
    subs = await db.submissions.find({"helper_id": user_id}, {"_id": 0}).sort("created_at", -1).to_list(500)
    summary = {"pending": 0, "payable": 0, "paid": 0}
    for s in subs:
        amt = s.get("payout_amount") or 0
        if s["status"] == "pending":
            summary["pending"] += amt
        elif s["status"] == "approved" and s.get("payout_status") == "payable":
            summary["payable"] += amt
        elif s.get("payout_status") == "paid":
            summary["paid"] += amt
    return summary, subs


@api.get("/users/me/earnings")
async def my_earnings(user=Depends(get_current_user)):
    summary, subs = await earnings_for(user["user_id"])
    return {"summary": summary, "ledger": subs}


@api.get("/users/{user_id}")
async def get_user(user_id: str):
    u = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    if not u:
        raise HTTPException(404, "User not found")
    out = public_user(u)
    out["bio"] = u.get("bio", "")
    out["posts_count"] = await db.posts.count_documents({"author_id": user_id, "is_removed": False})
    return out


# ---------------- Uploads ----------------
LIMITS = {"image": 10, "video": 50, "audio": 20}


@api.post("/upload")
async def upload(file: UploadFile = File(...), user=Depends(get_current_user)):
    ctype = (file.content_type or "").lower()
    kind = ctype.split("/")[0]
    if kind not in LIMITS:
        raise HTTPException(400, "Only photos, videos or audio files are allowed")
    limit = LIMITS[kind] * 1024 * 1024
    data = await file.read(limit + 1)
    if len(data) > limit:
        msg = "Video file exceeds 50 MB. Choose a shorter clip or paste a YouTube/Drive link." if kind == "video" else f"File exceeds {LIMITS[kind]} MB"
        raise HTTPException(413, msg)
    ext = (file.filename or "").rsplit(".", 1)[-1].lower() if "." in (file.filename or "") else kind
    path = f"{APP_NAME}/uploads/{user['user_id']}/{new_id('f')}.{ext[:6]}"
    try:
        result = await asyncio.to_thread(put_object, path, data, ctype)
    except Exception as exc:
        logger.error("upload failed: %s", exc)
        raise HTTPException(502, "Upload failed, please try again")
    await db.files.insert_one({
        "file_id": new_id("file"), "storage_path": result["path"], "original_filename": file.filename,
        "content_type": ctype, "size": len(data), "owner_id": user["user_id"], "is_deleted": False, "created_at": now_iso(),
    })
    return {"path": result["path"], "content_type": ctype, "kind": kind}


CACHE_DIR = Path("/tmp/petprem_cache")
CACHE_DIR.mkdir(exist_ok=True)


@api.get("/files/{path:path}")
async def serve_file(path: str, request: Request):
    record = await db.files.find_one({"storage_path": path, "is_deleted": False}, {"_id": 0})
    if not record:
        raise HTTPException(404, "File not found")
    cache = CACHE_DIR / hashlib.sha1(path.encode()).hexdigest()
    if cache.exists():
        data = cache.read_bytes()
    else:
        data, _ = await asyncio.to_thread(get_object, path)
        cache.write_bytes(data)
    ctype = record["content_type"]
    total = len(data)
    headers = {"Accept-Ranges": "bytes", "Cache-Control": "public, max-age=86400"}
    rng = request.headers.get("range")
    m = re.match(r"bytes=(\d*)-(\d*)", rng or "")
    if m and (m.group(1) or m.group(2)):
        if m.group(1):
            start = int(m.group(1))
            end = int(m.group(2)) if m.group(2) else total - 1
        else:
            start, end = max(0, total - int(m.group(2))), total - 1
        end = min(end, total - 1)
        if start > end:
            return Response(status_code=416, headers={"Content-Range": f"bytes */{total}"})
        headers["Content-Range"] = f"bytes {start}-{end}/{total}"
        return Response(content=data[start:end + 1], status_code=206, media_type=ctype, headers=headers)
    return Response(content=data, media_type=ctype, headers=headers)


# ---------------- Posts (alerts & tasks) ----------------
class AnimalIn(BaseModel):
    species: str = ""
    name: str = ""
    breed: str = ""
    age: str = ""
    color: str = ""
    gender: str = ""


class PostIn(BaseModel):
    kind: str
    title: str = Field(min_length=3, max_length=120)
    description: str = Field(min_length=5, max_length=5000)
    photos: List[str] = []
    video_file: Optional[str] = None
    video_link: str = ""
    city: str
    neighborhood: str = ""
    pincode: str = ""
    urgency: str = "normal"
    show_contact: bool = False
    animal: AnimalIn = AnimalIn()
    alert_type: Optional[str] = None
    category: Optional[str] = None
    preferred_time: str = ""
    duration: str = ""
    behavior_notes: str = Field("", max_length=2000)
    reward_amount: int = Field(0, ge=0, le=1000000)


async def users_map(ids):
    ids = list({i for i in ids if i})
    docs = await db.users.find({"user_id": {"$in": ids}}, {"_id": 0, "password_hash": 0}).to_list(len(ids) + 1)
    return {d["user_id"]: d for d in docs}


def serialize_post(p, umap, viewer):
    author = umap.get(p["author_id"])
    out = {k: v for k, v in p.items() if k not in ("_id",)}
    out["author"] = public_user(author)
    out["claimer"] = public_user(umap.get(p.get("claimed_by")))
    contact, state = None, "hidden"
    has_number = author and (author.get("phone") or author.get("whatsapp"))
    if p.get("show_contact") and has_number and author.get("contact_visibility") != "hidden":
        if author.get("contact_visibility") == "public" or viewer:
            contact = {"phone": author.get("phone") or "", "whatsapp": author.get("whatsapp") or author.get("phone") or ""}
            state = "visible"
        else:
            state = "login_required"
    out["contact"] = contact
    out["contact_state"] = state
    vid = viewer["user_id"] if viewer else None
    out["is_mine"] = bool(vid and vid == p["author_id"])
    out["is_claimer"] = bool(vid and vid == p.get("claimed_by"))
    return out


@api.post("/posts")
async def create_post(body: PostIn, user=Depends(get_current_user)):
    if not user.get("profile_complete"):
        raise HTTPException(400, "Please complete your profile first")
    if body.kind not in ("alert", "task") or body.urgency not in ("normal", "urgent"):
        raise HTTPException(400, "Invalid post type or urgency")
    if len(body.photos) > 6:
        raise HTTPException(400, "Up to 6 photos per post")
    nb, pin = await validate_location(body.city, body.neighborhood, body.pincode)
    doc = {
        "post_id": new_id("post"), "kind": body.kind, "author_id": user["user_id"], "title": body.title.strip(),
        "description": body.description.strip(), "photos": body.photos, "video_file": body.video_file,
        "video_link": body.video_link.strip(), "city": body.city, "neighborhood": nb, "pincode": pin,
        "urgency": body.urgency, "urgent_rank": 1 if body.urgency == "urgent" else 0, "show_contact": body.show_contact,
        "animal": body.animal.model_dump(), "is_featured": False, "is_removed": False, "is_sample": False,
        "comment_count": 0, "created_at": now_iso(), "updated_at": now_iso(),
    }
    if body.kind == "alert":
        if body.alert_type not in await active_keys("alert_type"):
            raise HTTPException(400, "Choose an alert type")
        doc.update({"alert_type": body.alert_type, "status": "open"})
    else:
        cat = await get_item("task_category", body.category or "")
        if not cat or not cat["active"]:
            raise HTTPException(400, "Choose a task category")
        doc.update({
            "category": body.category, "group": cat["meta"]["group"],
            "preferred_time": body.preferred_time.strip(), "duration": body.duration.strip(),
            "behavior_notes": body.behavior_notes.strip(), "reward_amount": body.reward_amount,
            "status": "open", "claimed_by": None, "claimed_at": None,
        })
    await db.posts.insert_one(doc)
    doc.pop("_id", None)
    return serialize_post(doc, {user["user_id"]: user}, user)


@api.get("/posts")
async def list_posts(request: Request, kind: str = "", tab: str = "all", city: str = "", area: str = "",
                     alert_type: str = "", status: str = "", category: str = "", group: str = "",
                     author: str = "", claimed_by: str = "", limit: int = 40, skip: int = 0):
    viewer = await get_optional_user(request)
    q = {"is_removed": False}
    if tab == "alerts":
        q["kind"] = "alert"
    elif tab in ("pet_care", "rescue"):
        q.update({"kind": "task", "group": tab})
    if kind in ("alert", "task"):
        q["kind"] = kind
    if city:
        q["city"] = city
    q.update(area_filter(area))
    if alert_type:
        q["alert_type"] = alert_type
    if status:
        q["status"] = status
    if category:
        q["category"] = category
    if group in ("pet_care", "rescue"):
        q["group"] = group
    if author:
        q["author_id"] = viewer["user_id"] if author == "me" and viewer else author
    if claimed_by == "me" and viewer:
        q["claimed_by"] = viewer["user_id"]
    limit = max(1, min(limit, 60))
    docs = await db.posts.find(q, {"_id": 0}).sort([("is_featured", -1), ("urgent_rank", -1), ("created_at", -1)]).skip(skip).limit(limit).to_list(limit)
    umap = await users_map([d["author_id"] for d in docs] + [d.get("claimed_by") for d in docs])
    return [serialize_post(d, umap, viewer) for d in docs]


async def get_post_or_404(post_id):
    p = await db.posts.find_one({"post_id": post_id}, {"_id": 0})
    if not p:
        raise HTTPException(404, "Post not found")
    return p


@api.get("/posts/{post_id}")
async def get_post(post_id: str, request: Request):
    viewer = await get_optional_user(request)
    p = await get_post_or_404(post_id)
    if p.get("is_removed") and not is_staff(viewer):
        raise HTTPException(404, "Post not found")
    umap = await users_map([p["author_id"], p.get("claimed_by")])
    out = serialize_post(p, umap, viewer)
    out["submissions"] = []
    if p["kind"] == "task" and viewer and (out["is_mine"] or out["is_claimer"] or is_staff(viewer)):
        out["submissions"] = await db.submissions.find({"task_id": post_id}, {"_id": 0}).sort("created_at", -1).to_list(20)
    return out


@api.post("/posts/{post_id}/resolve")
async def toggle_resolve(post_id: str, user=Depends(get_current_user)):
    p = await get_post_or_404(post_id)
    if p["kind"] != "alert" or p["author_id"] != user["user_id"]:
        raise HTTPException(403, "Only the poster can resolve this alert")
    new = "open" if p["status"] == "resolved" else "resolved"
    await db.posts.update_one({"post_id": post_id}, {"$set": {"status": new, "updated_at": now_iso()}})
    return {"status": new}


@api.post("/posts/{post_id}/claim")
async def claim_task(post_id: str, user=Depends(get_current_user)):
    if user.get("role") not in ("rescuer", "care_helper"):
        raise HTTPException(403, "Only Rescuers and Care Helpers can claim tasks")
    p = await get_post_or_404(post_id)
    if p["kind"] != "task" or p["author_id"] == user["user_id"]:
        raise HTTPException(400, "You can't claim this task")
    res = await db.posts.find_one_and_update(
        {"post_id": post_id, "status": "open", "is_removed": False},
        {"$set": {"status": "claimed", "claimed_by": user["user_id"], "claimed_at": now_iso(), "updated_at": now_iso()}},
    )
    if not res:
        raise HTTPException(409, "This task has already been claimed")
    return {"status": "claimed"}


@api.post("/posts/{post_id}/release")
async def release_task(post_id: str, user=Depends(get_current_user)):
    p = await get_post_or_404(post_id)
    if p.get("status") != "claimed":
        raise HTTPException(400, "Only claimed tasks can be released")
    if user["user_id"] not in (p["author_id"], p.get("claimed_by")) and not is_staff(user):
        raise HTTPException(403, "Not allowed")
    await db.posts.update_one({"post_id": post_id}, {"$set": {"status": "open", "claimed_by": None, "claimed_at": None, "updated_at": now_iso()}})
    return {"status": "open"}


class SummaryIn(BaseModel):
    observed_behavior: str = ""
    emotional_state: str = ""
    concerns: str = ""
    suggestions: str = ""
    follow_up: str = ""


class Attachment(BaseModel):
    path: str
    kind: str


class SubmissionIn(BaseModel):
    note: str = Field("", max_length=3000)
    video_file: Optional[str] = None
    video_link: str = ""
    summary: Optional[SummaryIn] = None
    attachments: List[Attachment] = []


@api.post("/posts/{post_id}/submit")
async def submit_proof(post_id: str, body: SubmissionIn, user=Depends(get_current_user)):
    p = await get_post_or_404(post_id)
    if p["kind"] != "task" or p.get("claimed_by") != user["user_id"] or p["status"] != "claimed":
        raise HTTPException(403, "Only the assigned helper can submit for a claimed task")
    cat = await get_item("task_category", p["category"])
    completion = cat["meta"]["completion"] if cat else ("video" if p["group"] == "rescue" else "note")
    is_comm = completion == "summary"
    if is_comm:
        s = body.summary
        if not s or not s.observed_behavior.strip() or not s.suggestions.strip():
            raise HTTPException(400, "Add at least observed behaviour and suggestions")
    elif completion == "video" and not (body.video_file or body.video_link.strip()):
        raise HTTPException(400, "Upload a rescue proof video or add a video link")
    if not is_comm and not body.note.strip():
        raise HTTPException(400, "Add a short completion note")
    doc = {
        "submission_id": new_id("sub"), "task_id": post_id, "task_title": p["title"], "task_category": p["category"],
        "task_city": p["city"], "helper_id": user["user_id"], "kind": "communication" if is_comm else "proof",
        "note": body.note.strip(), "video_file": body.video_file, "video_link": body.video_link.strip(),
        "summary": body.summary.model_dump() if body.summary else None,
        "attachments": [a.model_dump() for a in body.attachments][:4], "status": "pending", "reject_reason": "",
        "payout_amount": p.get("reward_amount") or 0, "payout_status": "none", "payout_ref": "",
        "reviewed_by": None, "reviewed_at": None, "paid_at": None, "created_at": now_iso(),
    }
    await db.submissions.insert_one(doc)
    await db.posts.update_one({"post_id": post_id}, {"$set": {"status": "submitted", "updated_at": now_iso()}})
    doc.pop("_id", None)
    return doc


class CommentIn(BaseModel):
    text: str = Field("", max_length=2000)
    photos: List[str] = []
    video_file: Optional[str] = None
    video_link: str = ""


@api.get("/posts/{post_id}/comments")
async def list_comments(post_id: str):
    docs = await db.comments.find({"post_id": post_id}, {"_id": 0}).sort("created_at", 1).to_list(300)
    umap = await users_map([d["author_id"] for d in docs])
    for d in docs:
        d["author"] = public_user(umap.get(d["author_id"]))
    return docs


@api.post("/posts/{post_id}/comments")
async def add_comment(post_id: str, body: CommentIn, user=Depends(get_current_user)):
    await get_post_or_404(post_id)
    if not (body.text.strip() or body.photos or body.video_file or body.video_link.strip()):
        raise HTTPException(400, "Write something or attach a photo/video")
    doc = {
        "comment_id": new_id("cmt"), "post_id": post_id, "author_id": user["user_id"], "text": body.text.strip(),
        "photos": body.photos[:4], "video_file": body.video_file, "video_link": body.video_link.strip(), "created_at": now_iso(),
    }
    await db.comments.insert_one(doc)
    await db.posts.update_one({"post_id": post_id}, {"$inc": {"comment_count": 1}})
    doc.pop("_id", None)
    doc["author"] = public_user(user)
    return doc


# ---------------- Messages ----------------
class ThreadIn(BaseModel):
    post_id: str
    text: str = Field(min_length=1, max_length=2000)
    to_user_id: Optional[str] = None


class MessageIn(BaseModel):
    text: str = Field(min_length=1, max_length=2000)


async def push_message(thread, sender_id, text):
    other = [p for p in thread["participants"] if p != sender_id][0]
    msg = {"message_id": new_id("msg"), "thread_id": thread["thread_id"], "sender_id": sender_id, "text": text.strip(), "created_at": now_iso()}
    await db.messages.insert_one(msg)
    await db.threads.update_one({"thread_id": thread["thread_id"]}, {
        "$set": {"last_message": msg["text"][:140], "last_at": msg["created_at"], "last_sender": sender_id},
        "$inc": {f"unread.{other}": 1},
    })
    msg.pop("_id", None)
    return msg


@api.post("/threads")
async def start_thread(body: ThreadIn, user=Depends(get_current_user)):
    p = await get_post_or_404(body.post_id)
    other = body.to_user_id if p["author_id"] == user["user_id"] else p["author_id"]
    if not other or other == user["user_id"] or not await db.users.find_one({"user_id": other}):
        raise HTTPException(400, "Choose who to message")
    pair = sorted([user["user_id"], other])
    thread = await db.threads.find_one({"post_id": p["post_id"], "participants": pair}, {"_id": 0})
    if not thread:
        thread = {"thread_id": new_id("thr"), "post_id": p["post_id"], "post_title": p["title"], "post_kind": p["kind"],
                  "post_photo": (p.get("photos") or [None])[0], "participants": pair, "unread": {},
                  "last_message": "", "last_at": now_iso(), "created_at": now_iso()}
        await db.threads.insert_one(thread)
    await push_message(thread, user["user_id"], body.text)
    return {"thread_id": thread["thread_id"]}


@api.get("/threads")
async def list_threads(user=Depends(get_current_user)):
    docs = await db.threads.find({"participants": user["user_id"]}, {"_id": 0}).sort("last_at", -1).to_list(200)
    umap = await users_map([p for d in docs for p in d["participants"]])
    for d in docs:
        other = [p for p in d["participants"] if p != user["user_id"]][0]
        d["other"] = public_user(umap.get(other))
        d["unread_count"] = (d.get("unread") or {}).get(user["user_id"], 0)
    return docs


@api.get("/threads/unread-count")
async def unread_count(user=Depends(get_current_user)):
    docs = await db.threads.find({"participants": user["user_id"]}, {"_id": 0, "unread": 1}).to_list(500)
    return {"count": sum((d.get("unread") or {}).get(user["user_id"], 0) for d in docs)}


async def get_thread_for(thread_id, user):
    t = await db.threads.find_one({"thread_id": thread_id}, {"_id": 0})
    if not t or user["user_id"] not in t["participants"]:
        raise HTTPException(404, "Conversation not found")
    return t


@api.get("/threads/{thread_id}")
async def get_thread(thread_id: str, user=Depends(get_current_user)):
    t = await get_thread_for(thread_id, user)
    await db.threads.update_one({"thread_id": thread_id}, {"$set": {f"unread.{user['user_id']}": 0}})
    msgs = await db.messages.find({"thread_id": thread_id}, {"_id": 0}).sort("created_at", 1).to_list(500)
    other = [p for p in t["participants"] if p != user["user_id"]][0]
    t["other"] = public_user(await db.users.find_one({"user_id": other}, {"_id": 0}))
    t["messages"] = msgs
    return t


@api.post("/threads/{thread_id}/messages")
async def send_message(thread_id: str, body: MessageIn, user=Depends(get_current_user)):
    t = await get_thread_for(thread_id, user)
    return await push_message(t, user["user_id"], body.text)


# ---------------- Directory ----------------


class ListingIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    category: str
    city: str
    neighborhood: str = ""
    pincode: str = ""
    phone: str = ""
    address: str = ""
    is_verified: bool = False
    is_featured: bool = False


@api.get("/directory")
async def list_directory(city: str = "", category: str = "", area: str = ""):
    q = {"is_removed": {"$ne": True}}
    if city:
        q["city"] = city
    if category:
        q["category"] = category
    q.update(area_filter(area))
    return await db.directory.find(q, {"_id": 0}).sort([("is_featured", -1), ("is_verified", -1), ("name", 1)]).to_list(300)


async def listing_doc(body: ListingIn):
    if body.category not in await active_keys("directory_category"):
        raise HTTPException(400, "Invalid category")
    nb, pin = await validate_location(body.city, body.neighborhood, body.pincode)
    return {**body.model_dump(), "neighborhood": nb, "pincode": pin, "phone": clean_phone(body.phone)}


@api.post("/directory")
async def add_listing(body: ListingIn, user=Depends(require_staff)):
    doc = {"listing_id": new_id("lst"), **(await listing_doc(body)), "is_sample": False, "created_at": now_iso()}
    await db.directory.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api.put("/directory/{listing_id}")
async def edit_listing(listing_id: str, body: ListingIn, user=Depends(require_staff)):
    res = await db.directory.update_one({"listing_id": listing_id}, {"$set": await listing_doc(body)})
    if not res.matched_count:
        raise HTTPException(404, "Listing not found")
    return await db.directory.find_one({"listing_id": listing_id}, {"_id": 0})


@api.delete("/directory/{listing_id}")
async def delete_listing(listing_id: str, user=Depends(require_staff)):
    await db.directory.update_one({"listing_id": listing_id}, {"$set": {"is_removed": True}})
    return {"ok": True}


# ---------------- Admin ----------------
@api.get("/admin/stats")
async def admin_stats(user=Depends(require_staff)):
    payable = await db.submissions.aggregate([
        {"$match": {"status": "approved", "payout_status": "payable"}},
        {"$group": {"_id": None, "total": {"$sum": "$payout_amount"}, "n": {"$sum": 1}}},
    ]).to_list(1)
    return {
        "pending_reviews": await db.submissions.count_documents({"status": "pending"}),
        "payable_total": payable[0]["total"] if payable else 0, "payable_count": payable[0]["n"] if payable else 0,
        "users": await db.users.count_documents({}), "posts": await db.posts.count_documents({"is_removed": False}),
    }


@api.get("/admin/users")
async def admin_users(q: str = "", user=Depends(require_staff)):
    query = {}
    if q.strip():
        rx = {"$regex": re.escape(q.strip()), "$options": "i"}
        query = {"$or": [{"name": rx}, {"email": rx}, {"city": rx}]}
    docs = await db.users.find(query, {"_id": 0, "password_hash": 0}).sort("created_at", -1).to_list(300)
    return docs


class AdminUserIn(BaseModel):
    is_verified: Optional[bool] = None
    specialty_tags: Optional[List[str]] = None
    is_moderator: Optional[bool] = None


@api.patch("/admin/users/{user_id}")
async def admin_update_user(user_id: str, body: AdminUserIn, user=Depends(require_staff)):
    upd = {k: v for k, v in body.model_dump().items() if v is not None}
    if "is_moderator" in upd and not user.get("is_admin"):
        raise HTTPException(403, "Only admins can assign moderators")
    if "specialty_tags" in upd:
        upd["specialty_tags"] = [t.strip()[:40] for t in upd["specialty_tags"] if t.strip()][:8]
    res = await db.users.update_one({"user_id": user_id}, {"$set": upd})
    if not res.matched_count:
        raise HTTPException(404, "User not found")
    return await db.users.find_one({"user_id": user_id}, {"_id": 0, "password_hash": 0})


@api.get("/admin/posts")
async def admin_posts(kind: str = "", q: str = "", user=Depends(require_staff)):
    query = {}
    if kind in ("alert", "task"):
        query["kind"] = kind
    if q.strip():
        query["title"] = {"$regex": re.escape(q.strip()), "$options": "i"}
    docs = await db.posts.find(query, {"_id": 0}).sort("created_at", -1).to_list(300)
    umap = await users_map([d["author_id"] for d in docs])
    return [serialize_post(d, umap, user) for d in docs]


class AdminPostIn(BaseModel):
    is_featured: Optional[bool] = None
    is_removed: Optional[bool] = None


@api.patch("/admin/posts/{post_id}")
async def admin_update_post(post_id: str, body: AdminPostIn, user=Depends(require_staff)):
    upd = {k: v for k, v in body.model_dump().items() if v is not None}
    res = await db.posts.update_one({"post_id": post_id}, {"$set": upd})
    if not res.matched_count:
        raise HTTPException(404, "Post not found")
    return {"ok": True, **upd}


@api.get("/admin/submissions")
async def admin_submissions(status: str = "pending", payout_status: str = "", user=Depends(require_staff)):
    q = {}
    if status:
        q["status"] = status
    if payout_status:
        q["payout_status"] = payout_status
    docs = await db.submissions.find(q, {"_id": 0}).sort("created_at", -1).to_list(300)
    umap = await users_map([d["helper_id"] for d in docs])
    for d in docs:
        h = umap.get(d["helper_id"]) or {}
        d["helper"] = {**(public_user(h) or {}), "phone": h.get("phone", ""), "whatsapp": h.get("whatsapp", "")}
    return docs


class ApproveIn(BaseModel):
    payout_amount: int = Field(ge=0, le=1000000)


class RejectIn(BaseModel):
    reason: str = Field(min_length=3, max_length=500)


class PaidIn(BaseModel):
    reference: str = Field("", max_length=80)


async def get_sub(sid):
    s = await db.submissions.find_one({"submission_id": sid}, {"_id": 0})
    if not s:
        raise HTTPException(404, "Submission not found")
    return s


@api.post("/admin/submissions/{sid}/approve")
async def approve_submission(sid: str, body: ApproveIn, user=Depends(require_staff)):
    s = await get_sub(sid)
    if s["status"] != "pending":
        raise HTTPException(400, "Already reviewed")
    await db.submissions.update_one({"submission_id": sid}, {"$set": {
        "status": "approved", "payout_amount": body.payout_amount,
        "payout_status": "payable" if body.payout_amount > 0 else "none",
        "reviewed_by": user["user_id"], "reviewed_at": now_iso(),
    }})
    await db.posts.update_one({"post_id": s["task_id"]}, {"$set": {"status": "completed", "updated_at": now_iso()}})
    await db.users.update_one({"user_id": s["helper_id"]}, {"$inc": {"helps_completed": 1}})
    return await get_sub(sid)


@api.post("/admin/submissions/{sid}/reject")
async def reject_submission(sid: str, body: RejectIn, user=Depends(require_staff)):
    s = await get_sub(sid)
    if s["status"] != "pending":
        raise HTTPException(400, "Already reviewed")
    await db.submissions.update_one({"submission_id": sid}, {"$set": {
        "status": "rejected", "reject_reason": body.reason.strip(), "reviewed_by": user["user_id"], "reviewed_at": now_iso(),
    }})
    await db.posts.update_one({"post_id": s["task_id"]}, {"$set": {"status": "claimed", "updated_at": now_iso()}})
    return await get_sub(sid)


@api.post("/admin/submissions/{sid}/paid")
async def mark_paid(sid: str, body: PaidIn, user=Depends(require_staff)):
    s = await get_sub(sid)
    if s["status"] != "approved" or s.get("payout_status") != "payable":
        raise HTTPException(400, "Only approved, payable items can be marked paid")
    await db.submissions.update_one({"submission_id": sid}, {"$set": {
        "payout_status": "paid", "payout_ref": body.reference.strip(), "paid_at": now_iso(), "paid_by": user["user_id"],
    }})
    return await get_sub(sid)


@api.get("/")
async def root():
    return {"app": "PetPrem", "ok": True}


app.include_router(api)
app.include_router(master_router)
app.add_middleware(
    CORSMiddleware, allow_credentials=True, allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"], allow_headers=["*"],
)


@app.on_event("startup")
async def startup():
    app.state.index_task = asyncio.create_task(ensure_indexes())
    await seed_all()
    try:
        await asyncio.to_thread(init_storage)
        logger.info("Storage initialized")
    except Exception as exc:
        logger.error("Storage init failed: %s", exc)


@app.on_event("shutdown")
async def shutdown():
    app.state.index_task.cancel()
    client.close()
