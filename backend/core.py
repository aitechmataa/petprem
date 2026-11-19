import os
import re
import uuid
from datetime import datetime, timezone, timedelta
from pathlib import Path

import bcrypt
import jwt
import requests
from dotenv import load_dotenv
from fastapi import HTTPException, Request
from motor.motor_asyncio import AsyncIOMotorClient

load_dotenv(Path(__file__).parent / ".env")

client = AsyncIOMotorClient(os.environ["MONGO_URL"])
db = client[os.environ["DB_NAME"]]

APP_NAME = os.environ["APP_NAME"]
JWT_ALGORITHM = "HS256"

CITIES = ["Mumbai", "Bengaluru", "Delhi NCR", "Pune", "Hyderabad", "Chennai", "Kolkata", "Nashik"]
ROLES = ["pet_parent", "rescuer", "care_helper"]
VISIBILITY = ["public", "logged_in", "hidden"]
ALERT_TYPES = ["lost", "found", "foster"]
PET_CARE = ["board_my_pet", "pet_sitting", "grooming", "vet_transport"]
RESCUE = ["bird_rescue", "snake_rescue", "trapped_animal", "injured_animal", "animal_communication", "short_term_foster", "supplies_drop"]
SAFETY_CATEGORIES = ["snake_rescue", "trapped_animal", "injured_animal"]


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def new_id(prefix: str) -> str:
    return f"{prefix}_{uuid.uuid4().hex[:12]}"


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))


def create_token(user_id: str, email: str) -> str:
    payload = {"sub": user_id, "email": email, "type": "access", "exp": datetime.now(timezone.utc) + timedelta(days=7)}
    return jwt.encode(payload, os.environ["JWT_SECRET"], algorithm=JWT_ALGORITHM)


def _extract_token(request: Request):
    token = request.cookies.get("session_token")
    auth = request.headers.get("Authorization", "")
    if auth.startswith("Bearer "):
        token = auth[7:] or token
    return token


async def _user_from_token(token: str):
    if not token:
        return None
    if token.startswith("eyJ"):
        try:
            payload = jwt.decode(token, os.environ["JWT_SECRET"], algorithms=[JWT_ALGORITHM])
        except jwt.InvalidTokenError:
            return None
        if payload.get("type") != "access":
            return None
        user_id = payload["sub"]
    else:
        session = await db.user_sessions.find_one({"session_token": token}, {"_id": 0})
        if not session:
            return None
        expires_at = session["expires_at"]
        if isinstance(expires_at, str):
            expires_at = datetime.fromisoformat(expires_at)
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        if expires_at < datetime.now(timezone.utc):
            return None
        user_id = session["user_id"]
    return await db.users.find_one({"user_id": user_id}, {"_id": 0, "password_hash": 0})


async def get_optional_user(request: Request):
    return await _user_from_token(_extract_token(request))


async def get_current_user(request: Request):
    user = await get_optional_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Please sign in to continue")
    return user


def is_staff(user) -> bool:
    return bool(user and (user.get("is_admin") or user.get("is_moderator")))


async def require_staff(request: Request):
    user = await get_current_user(request)
    if not is_staff(user):
        raise HTTPException(status_code=403, detail="Admins or moderators only")
    return user


async def require_admin(request: Request):
    user = await get_current_user(request)
    if not user.get("is_admin"):
        raise HTTPException(status_code=403, detail="Admins only")
    return user


def public_user(u):
    if not u:
        return None
    return {k: u.get(k) for k in [
        "user_id", "name", "picture", "city", "neighborhood", "pincode", "role", "is_verified",
        "specialty_tags", "helps_completed", "is_admin", "is_moderator", "is_sample",
    ]}


def area_filter(area: str):
    area = (area or "").strip()
    if not area:
        return {}
    if re.fullmatch(r"\d{6}", area):
        return {"pincode": area}
    return {"neighborhood": {"$regex": re.escape(area), "$options": "i"}}


# Object storage (Emergent)
STORAGE_BASE = (os.environ.get("INTEGRATION_PROXY_URL") or "").strip() or "https://integrations.emergentagent.com"
STORAGE_URL = STORAGE_BASE.rstrip("/") + "/objstore/api/v1/storage"
_storage_key = None


def init_storage(force: bool = False):
    global _storage_key
    if _storage_key and not force:
        return _storage_key
    resp = requests.post(f"{STORAGE_URL}/init", json={"emergent_key": os.environ["EMERGENT_LLM_KEY"]}, timeout=30)
    resp.raise_for_status()
    _storage_key = resp.json()["storage_key"]
    return _storage_key


def put_object(path: str, data: bytes, content_type: str) -> dict:
    resp = requests.put(f"{STORAGE_URL}/objects/{path}", headers={"X-Storage-Key": init_storage(), "Content-Type": content_type}, data=data, timeout=180)
    if resp.status_code == 404:
        resp = requests.put(f"{STORAGE_URL}/objects/{path}", headers={"X-Storage-Key": init_storage(True), "Content-Type": content_type}, data=data, timeout=180)
    resp.raise_for_status()
    return resp.json()


def get_object(path: str):
    resp = requests.get(f"{STORAGE_URL}/objects/{path}", headers={"X-Storage-Key": init_storage()}, timeout=120)
    resp.raise_for_status()
    return resp.content, resp.headers.get("Content-Type", "application/octet-stream")
