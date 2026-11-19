# PetPrem regression API tests: auth, profile, posts (alerts/tasks), contact privacy, comments,
# task claim/release/submit, admin review/payouts, users/posts/directory admin, messaging.
import json
import os
import uuid

import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
API = f"{BASE_URL}/api"
ADMIN_EMAIL = "aitechmataa.in@gmail.com"
ADMIN_PW = "PetPrem@Admin2026"
IDS_FILE = "/tmp/petprem_test_ids.json"
RUN = uuid.uuid4().hex[:6]
PNG = bytes.fromhex(
    "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082"
)


def record(kind, _id):
    data = json.load(open(IDS_FILE)) if os.path.exists(IDS_FILE) else {}
    data.setdefault(kind, []).append(_id)
    json.dump(data, open(IDS_FILE, "w"))


def sess(token=None):
    s = requests.Session()
    if token:
        s.headers["Authorization"] = f"Bearer {token}"
    return s


def make_user(role, visibility="logged_in", phone="9876500001", city="Pune", nb="Kothrud", pin="411038"):
    email = f"test_{role}_{RUN}_{uuid.uuid4().hex[:4]}@example.com"
    r = requests.post(f"{API}/auth/register", json={"name": f"TEST_{role}", "email": email, "password": "Test@1234"})
    assert r.status_code == 200, r.text
    data = r.json()
    assert data["user"]["profile_complete"] is False
    record("users", data["user"]["user_id"])
    s = sess(data["token"])
    r = s.put(f"{API}/users/me", json={"name": f"TEST_{role}", "city": city, "neighborhood": nb, "pincode": pin,
                                       "role": role, "phone": phone, "whatsapp": phone, "contact_visibility": visibility})
    assert r.status_code == 200, r.text
    assert r.json()["profile_complete"] is True
    return s, data["user"]["user_id"], email


S = {}


class TestPetPremFlow:
    def test_01_admin_login_and_me(self):
        r = requests.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PW})
        assert r.status_code == 200, r.text
        assert "session_token" in r.headers.get("set-cookie", "") and "HttpOnly" in r.headers.get("set-cookie", "")
        S["admin"] = sess(r.json()["token"])
        me = S["admin"].get(f"{API}/auth/me").json()
        assert me["is_admin"] is True and me["is_staff"] is True
        assert "password_hash" not in me

    def test_02_bad_login_and_me_unauth(self):
        r = requests.post(f"{API}/auth/login", json={"email": f"nouser_{RUN}@example.com", "password": "x"})
        assert r.status_code == 401
        assert requests.get(f"{API}/auth/me").status_code == 401

    def test_03_register_dup_and_validation(self):
        S["parent"], S["parent_id"], email = make_user("pet_parent", "logged_in", "9876500001")
        r = requests.post(f"{API}/auth/register", json={"name": "TEST_dup", "email": email, "password": "Test@1234"})
        assert r.status_code == 400
        r = S["parent"].put(f"{API}/users/me", json={"name": "TEST_x", "city": "Pune", "neighborhood": "", "pincode": "12",
                                                       "role": "pet_parent"})
        assert r.status_code == 400
        S["rescuer"], S["rescuer_id"], _ = make_user("rescuer", "public", "9876500002", "Pune", "Baner", "411045")
        S["helper"], S["helper_id"], _ = make_user("care_helper", "hidden", "9876500003")

    def test_04_upload_and_serve(self):
        r = S["parent"].post(f"{API}/upload", files={"file": ("a.png", PNG, "image/png")})
        assert r.status_code == 200, r.text
        S["photo"] = r.json()["path"]
        f = requests.get(f"{API}/files/{S['photo']}")
        assert f.status_code == 200 and f.headers["content-type"].startswith("image/png")
        bad = S["parent"].post(f"{API}/upload", files={"file": ("a.txt", b"hi", "text/plain")})
        assert bad.status_code == 400

    def test_05_create_alert_with_photo_and_youtube(self):
        body = {"kind": "alert", "alert_type": "lost", "title": f"TEST_ lost dog {RUN}", "description": "Lost near park, brown indie",
                "photos": [S["photo"]], "video_link": "https://www.youtube.com/watch?v=dQw4w9WgXcQ", "city": "Pune",
                "neighborhood": "Kothrud", "pincode": "411038", "urgency": "urgent", "show_contact": True}
        r = S["parent"].post(f"{API}/posts", json=body)
        assert r.status_code == 200, r.text
        p = r.json()
        record("posts", p["post_id"])
        S["alert"] = p["post_id"]
        assert p["photos"] == [S["photo"]] and p["video_link"].startswith("https://www.youtube.com")
        assert p["status"] == "open" and p["is_mine"] is True

    def test_06_contact_logged_in_visibility(self):
        g = requests.get(f"{API}/posts/{S['alert']}").json()
        assert g["contact_state"] == "login_required" and g["contact"] is None
        assert "9876500001" not in json.dumps(g)
        v = S["rescuer"].get(f"{API}/posts/{S['alert']}").json()
        assert v["contact_state"] == "visible" and v["contact"]["phone"] == "9876500001"

    def test_07_show_contact_false_no_numbers(self):
        body = {"kind": "alert", "alert_type": "found", "title": f"TEST_ found cat {RUN}", "description": "Found a cat near station",
                "city": "Pune", "neighborhood": "Baner", "pincode": "411045", "show_contact": False}
        p = S["rescuer"].post(f"{API}/posts", json=body).json()
        record("posts", p["post_id"])
        S["alert_nc"] = p["post_id"]
        for s in (requests, S["parent"]):
            d = s.get(f"{API}/posts/{p['post_id']}").json()
            assert d["contact"] is None and d["contact_state"] == "hidden"
            assert "9876500002" not in json.dumps(d)

    def test_08_public_visibility_guest_sees(self):
        body = {"kind": "alert", "alert_type": "foster", "title": f"TEST_ foster pup {RUN}", "description": "Need foster for pup",
                "city": "Pune", "neighborhood": "Baner", "pincode": "411045", "show_contact": True}
        p = S["rescuer"].post(f"{API}/posts", json=body).json()
        record("posts", p["post_id"])
        S["alert_pub"] = p["post_id"]
        g = requests.get(f"{API}/posts/{p['post_id']}").json()
        assert g["contact_state"] == "visible" and g["contact"]["phone"] == "9876500002"

    def test_09_hidden_visibility_never_shows_numbers(self):
        body = {"kind": "alert", "alert_type": "lost", "title": f"TEST_ hidden lost {RUN}", "description": "Hidden visibility author",
                "city": "Pune", "neighborhood": "Kothrud", "pincode": "411038", "show_contact": True}
        p = S["helper"].post(f"{API}/posts", json=body).json()
        record("posts", p["post_id"])
        S["alert_hidden"] = p["post_id"]
        g = requests.get(f"{API}/posts/{p['post_id']}").json()
        assert "9876500003" not in json.dumps(g), "guest sees hidden author's number"
        li = S["parent"].get(f"{API}/posts/{p['post_id']}").json()
        assert "9876500003" not in json.dumps(li), f"logged-in viewer sees number of author with visibility=hidden: {li['contact_state']}"

    def test_10_filters(self):
        r = requests.get(f"{API}/posts", params={"city": "Pune", "area": "411038", "tab": "alerts"}).json()
        assert r and all(p["pincode"] == "411038" and p["kind"] == "alert" for p in r)
        r = requests.get(f"{API}/posts", params={"city": "Pune", "area": "kothr"}).json()
        assert r and all("kothr" in p["neighborhood"].lower() for p in r)
        r = requests.get(f"{API}/posts", params={"kind": "alert", "alert_type": "foster", "status": "open"}).json()
        assert all(p["alert_type"] == "foster" and p["status"] == "open" for p in r)
        r = requests.get(f"{API}/posts", params={"tab": "rescue"}).json()
        assert all(p["kind"] == "task" and p["group"] == "rescue" for p in r)
        allp = requests.get(f"{API}/posts", params={"limit": 60}).json()
        keys = [(p["is_featured"], p["urgent_rank"]) for p in allp]
        assert keys == sorted(keys, reverse=True)

    def test_11_comments_and_resolve(self):
        r = S["rescuer"].post(f"{API}/posts/{S['alert']}/comments", json={"text": "TEST_ seen near gate", "photos": [S["photo"]]})
        assert r.status_code == 200 and r.json()["photos"] == [S["photo"]]
        record("comments", r.json()["comment_id"])
        assert S["rescuer"].post(f"{API}/posts/{S['alert']}/comments", json={"text": ""}).status_code == 400
        cs = requests.get(f"{API}/posts/{S['alert']}/comments").json()
        assert any(c["text"] == "TEST_ seen near gate" for c in cs)
        assert S["rescuer"].post(f"{API}/posts/{S['alert']}/resolve").status_code == 403
        assert S["parent"].post(f"{API}/posts/{S['alert']}/resolve").json()["status"] == "resolved"
        assert requests.get(f"{API}/posts/{S['alert']}").json()["status"] == "resolved"
        assert S["parent"].post(f"{API}/posts/{S['alert']}/resolve").json()["status"] == "open"

    def test_12_messaging_unread(self):
        r = S["rescuer"].post(f"{API}/threads", json={"post_id": S["alert"], "text": "TEST_ hi, I may have seen your dog"})
        assert r.status_code == 200, r.text
        S["thread"] = r.json()["thread_id"]
        record("threads", S["thread"])
        assert S["parent"].get(f"{API}/threads/unread-count").json()["count"] >= 1
        ts = S["parent"].get(f"{API}/threads").json()
        t = [x for x in ts if x["thread_id"] == S["thread"]][0]
        assert t["unread_count"] == 1 and t["other"]["user_id"] == S["rescuer_id"]
        d = S["parent"].get(f"{API}/threads/{S['thread']}").json()
        assert len(d["messages"]) == 1
        assert S["parent"].get(f"{API}/threads/unread-count").json()["count"] == 0
        assert S["parent"].post(f"{API}/threads/{S['thread']}/messages", json={"text": "TEST_ thanks"}).status_code == 200
        assert S["helper"].get(f"{API}/threads/{S['thread']}").status_code == 404

    def test_13_snake_task_claim_release_submit(self):
        body = {"kind": "task", "category": "snake_rescue", "title": f"TEST_ snake in garden {RUN}", "description": "Cobra spotted in garden",
                "city": "Pune", "neighborhood": "Kothrud", "pincode": "411038", "reward_amount": 500, "urgency": "urgent"}
        p = S["parent"].post(f"{API}/posts", json=body).json()
        record("posts", p["post_id"])
        S["task"] = p["post_id"]
        assert p["group"] == "rescue" and p["status"] == "open" and p["reward_amount"] == 500
        assert S["parent"].post(f"{API}/posts/{S['task']}/claim").status_code == 403
        assert S["rescuer"].post(f"{API}/posts/{S['task']}/claim").status_code == 200
        assert S["helper"].post(f"{API}/posts/{S['task']}/claim").status_code == 409
        assert S["helper"].post(f"{API}/posts/{S['task']}/release").status_code == 403
        assert S["parent"].post(f"{API}/posts/{S['task']}/release").status_code == 200
        assert S["rescuer"].post(f"{API}/posts/{S['task']}/claim").status_code == 200
        r = S["rescuer"].post(f"{API}/posts/{S['task']}/submit", json={"note": "Done"})
        assert r.status_code == 400
        r = S["rescuer"].post(f"{API}/posts/{S['task']}/submit", json={"note": "", "video_link": "https://youtu.be/dQw4w9WgXcQ"})
        assert r.status_code == 400
        r = S["rescuer"].post(f"{API}/posts/{S['task']}/submit", json={"note": "TEST_ rescued & released", "video_link": "https://youtu.be/dQw4w9WgXcQ"})
        assert r.status_code == 200, r.text
        S["sub"] = r.json()["submission_id"]
        record("submissions", S["sub"])
        d = S["parent"].get(f"{API}/posts/{S['task']}").json()
        assert d["status"] == "submitted" and len(d["submissions"]) == 1
        e = S["rescuer"].get(f"{API}/users/me/earnings").json()
        assert e["summary"]["pending"] == 500

    def test_14_admin_reject_then_approve_then_paid(self):
        a = S["admin"]
        assert S["parent"].get(f"{API}/admin/submissions").status_code == 403
        q = a.get(f"{API}/admin/submissions", params={"status": "pending"}).json()
        assert any(s["submission_id"] == S["sub"] for s in q)
        r = a.post(f"{API}/admin/submissions/{S['sub']}/reject", json={"reason": "TEST_ video unclear"})
        assert r.status_code == 200 and r.json()["status"] == "rejected"
        assert requests.get(f"{API}/posts/{S['task']}").json()["status"] == "claimed"
        r = S["rescuer"].post(f"{API}/posts/{S['task']}/submit", json={"note": "TEST_ clearer", "video_link": "https://youtu.be/dQw4w9WgXcQ"})
        assert r.status_code == 200
        S["sub2"] = r.json()["submission_id"]
        record("submissions", S["sub2"])
        before = requests.get(f"{API}/users/{S['rescuer_id']}").json()["helps_completed"]
        r = a.post(f"{API}/admin/submissions/{S['sub2']}/approve", json={"payout_amount": 600})
        assert r.status_code == 200 and r.json()["payout_status"] == "payable"
        assert requests.get(f"{API}/posts/{S['task']}").json()["status"] == "completed"
        assert requests.get(f"{API}/users/{S['rescuer_id']}").json()["helps_completed"] == before + 1
        e = S["rescuer"].get(f"{API}/users/me/earnings").json()["summary"]
        assert e["payable"] == 600 and e["pending"] == 0
        assert a.post(f"{API}/admin/submissions/{S['sub2']}/approve", json={"payout_amount": 600}).status_code == 400
        r = a.post(f"{API}/admin/submissions/{S['sub2']}/paid", json={"reference": "TEST_UPI123"})
        assert r.status_code == 200 and r.json()["payout_status"] == "paid" and r.json()["payout_ref"] == "TEST_UPI123"
        e = S["rescuer"].get(f"{API}/users/me/earnings").json()["summary"]
        assert e["paid"] == 600 and e["payable"] == 0

    def test_15_animal_communication(self):
        body = {"kind": "task", "category": "animal_communication", "title": f"TEST_ comm session {RUN}", "description": "Dog is anxious lately",
                "city": "Pune", "neighborhood": "Kothrud", "reward_amount": 300}
        p = S["parent"].post(f"{API}/posts", json=body).json()
        record("posts", p["post_id"])
        assert S["helper"].post(f"{API}/posts/{p['post_id']}/claim").status_code == 200
        r = S["helper"].post(f"{API}/posts/{p['post_id']}/submit", json={"summary": {"observed_behavior": "anxious"}})
        assert r.status_code == 400
        r = S["helper"].post(f"{API}/posts/{p['post_id']}/submit", json={"summary": {"observed_behavior": "anxious", "suggestions": "walks"}})
        assert r.status_code == 200 and r.json()["kind"] == "communication"
        record("submissions", r.json()["submission_id"])

    def test_16_admin_users_posts(self):
        a = S["admin"]
        assert S["parent"].patch(f"{API}/admin/users/{S['rescuer_id']}", json={"is_verified": True}).status_code == 403
        r = a.patch(f"{API}/admin/users/{S['rescuer_id']}", json={"is_verified": True, "specialty_tags": ["Snake Rescue"], "is_moderator": True})
        assert r.status_code == 200 and r.json()["is_verified"] and r.json()["specialty_tags"] == ["Snake Rescue"]
        assert S["rescuer"].get(f"{API}/auth/me").json()["is_staff"] is True
        a.patch(f"{API}/admin/users/{S['rescuer_id']}", json={"is_moderator": False})
        assert a.patch(f"{API}/admin/posts/{S['alert_pub']}", json={"is_featured": True}).status_code == 200
        first = requests.get(f"{API}/posts", params={"city": "Pune", "area": "Baner"}).json()[0]
        assert first["post_id"] == S["alert_pub"]
        assert a.patch(f"{API}/admin/posts/{S['alert_nc']}", json={"is_removed": True}).status_code == 200
        ids = [p["post_id"] for p in requests.get(f"{API}/posts", params={"city": "Pune", "limit": 60}).json()]
        assert S["alert_nc"] not in ids
        assert requests.get(f"{API}/posts/{S['alert_nc']}").status_code == 404

    def test_17_directory_crud(self):
        a = S["admin"]
        body = {"name": f"TEST_ Vet {RUN}", "category": "vet", "city": "Pune", "neighborhood": "Kothrud", "phone": "9876500009"}
        assert S["parent"].post(f"{API}/directory", json=body).status_code == 403
        r = a.post(f"{API}/directory", json=body)
        assert r.status_code == 200
        lid = r.json()["listing_id"]
        record("directory", lid)
        r = a.put(f"{API}/directory/{lid}", json={**body, "name": f"TEST_ Vet2 {RUN}"})
        assert r.json()["name"] == f"TEST_ Vet2 {RUN}"
        lst = requests.get(f"{API}/directory", params={"city": "Pune", "category": "vet"}).json()
        assert any(x["listing_id"] == lid for x in lst)
        a.delete(f"{API}/directory/{lid}")
        lst = requests.get(f"{API}/directory", params={"city": "Pune"}).json()
        assert not any(x["listing_id"] == lid for x in lst)
