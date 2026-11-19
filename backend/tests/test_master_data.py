# PetPrem Admin Master Data + Add Member regression tests (iteration 2)
# Covers: GET /api/master, POST/PUT /api/admin/master (all 5 types), validation via active master entries,
# completion-type driven submissions, POST /api/admin/users, RBAC (admin vs moderator vs user).
import json
import os
import uuid

import pytest
import requests

from test_petprem_api import API, ADMIN_EMAIL, ADMIN_PW, make_user, record, sess

RUN = uuid.uuid4().hex[:5]
MD_FILE = "/tmp/petprem_master_ids.json"
S = {}


def rec_md(item_id):
    data = json.load(open(MD_FILE)) if os.path.exists(MD_FILE) else []
    data.append(item_id)
    json.dump(data, open(MD_FILE, "w"))


def master():
    r = requests.get(f"{API}/master")
    assert r.status_code == 200
    return r.json()


def find(m, type_, key):
    return next((d for d in m[type_] if d["key"] == key), None)


def task_body(cat, city="Pune", nb="Kothrud", pin="411038", title="TEST_ md task"):
    return {"kind": "task", "category": cat, "title": f"{title} {RUN}", "description": "Testing master data task",
            "city": city, "neighborhood": nb, "pincode": pin, "reward_amount": 100}


class TestMasterData:
    def test_00_setup(self):
        r = requests.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PW})
        assert r.status_code == 200, r.text
        S["admin"] = sess(r.json()["token"])
        S["parent"], S["parent_id"], _ = make_user("pet_parent", "public", "9876544441")
        S["resc"], S["resc_id"], _ = make_user("rescuer", "public", "9876544442")

    # Seeded defaults
    def test_01_defaults(self):
        m = master()
        counts = {t: len([d for d in m[t] if d.get("is_default")]) for t in m}
        assert counts == {"task_category": 11, "alert_type": 3, "city": 8, "specialty_tag": 6, "directory_category": 4}, counts
        assert "_id" not in m["task_category"][0]
        snake = find(m, "task_category", "snake_rescue")
        assert snake["meta"]["safety"] is True and snake["meta"]["group"] == "rescue"

    # Task category with video + safety: create, duplicate/invalid, post, claim, submit rules
    def test_02_add_task_category_video(self):
        a = S["admin"]
        r = a.post(f"{API}/admin/master", json={"type": "task_category", "label": f"TEST_Cow Rescue {RUN}",
                                                 "meta": {"group": "rescue", "completion": "video", "safety": True}})
        assert r.status_code == 200, r.text
        d = r.json()
        rec_md(d["item_id"])
        assert d["key"] == f"test_cow_rescue_{RUN}" and d["active"] is True and d["meta"]["safety"] is True
        S["cow"] = d
        assert find(master(), "task_category", d["key"]) is not None
        dup = a.post(f"{API}/admin/master", json={"type": "task_category", "label": f"TEST_Cow Rescue {RUN}",
                                                   "meta": {"group": "rescue", "completion": "video"}})
        assert dup.status_code == 400
        bad = a.post(f"{API}/admin/master", json={"type": "task_category", "label": "TEST_bad", "meta": {"group": "x"}})
        assert bad.status_code == 400
        assert a.post(f"{API}/admin/master", json={"type": "foo", "label": "TEST_x"}).status_code == 400

    def test_03_post_claim_submit_video(self):
        r = S["parent"].post(f"{API}/posts", json=task_body(S["cow"]["key"]))
        assert r.status_code == 200, r.text
        p = r.json()
        record("posts", p["post_id"])
        assert p["group"] == "rescue" and p["category"] == S["cow"]["key"]
        lst = requests.get(f"{API}/posts", params={"category": S["cow"]["key"]}).json()
        assert any(x["post_id"] == p["post_id"] for x in lst)
        assert S["resc"].post(f"{API}/posts/{p['post_id']}/claim").status_code == 200
        r = S["resc"].post(f"{API}/posts/{p['post_id']}/submit", json={"note": "done"})
        assert r.status_code == 400 and "video" in r.text.lower()
        r = S["resc"].post(f"{API}/posts/{p['post_id']}/submit", json={"note": "done", "video_link": "https://youtu.be/x"})
        assert r.status_code == 200, r.text
        assert r.json()["kind"] == "proof"

    def test_04_summary_category(self):
        a = S["admin"]
        r = a.post(f"{API}/admin/master", json={"type": "task_category", "label": f"TEST_Behaviour Consult {RUN}",
                                                 "meta": {"group": "pet_care", "completion": "summary", "safety": False}})
        assert r.status_code == 200, r.text
        d = r.json()
        rec_md(d["item_id"])
        p = S["parent"].post(f"{API}/posts", json=task_body(d["key"])).json()
        record("posts", p["post_id"])
        assert p["group"] == "pet_care"
        assert S["resc"].post(f"{API}/posts/{p['post_id']}/claim").status_code == 200
        r = S["resc"].post(f"{API}/posts/{p['post_id']}/submit", json={"note": "only note"})
        assert r.status_code == 400
        r = S["resc"].post(f"{API}/posts/{p['post_id']}/submit",
                           json={"summary": {"observed_behavior": "calm", "suggestions": "walks"}})
        assert r.status_code == 200, r.text
        assert r.json()["kind"] == "communication"

    def test_05_switch_off_grooming(self):
        a = S["admin"]
        g = find(master(), "task_category", "grooming")
        existing = S["parent"].post(f"{API}/posts", json=task_body("grooming")).json()
        record("posts", existing["post_id"])
        try:
            r = a.put(f"{API}/admin/master/{g['item_id']}", json={"active": False})
            assert r.status_code == 200 and r.json()["active"] is False
            r = S["parent"].post(f"{API}/posts", json=task_body("grooming"))
            assert r.status_code == 400, r.text
            # Existing posts still retrievable, master still lists it (inactive) for labels
            assert requests.get(f"{API}/posts/{existing['post_id']}").json()["category"] == "grooming"
            assert find(master(), "task_category", "grooming")["active"] is False
        finally:
            r = a.put(f"{API}/admin/master/{g['item_id']}", json={"active": True})
            assert r.status_code == 200 and r.json()["active"] is True
        r = S["parent"].post(f"{API}/posts", json=task_body("grooming", title="TEST_ md groom2"))
        assert r.status_code == 200, r.text
        record("posts", r.json()["post_id"])

    def test_06_edit_label(self):
        a = S["admin"]
        r = a.put(f"{API}/admin/master/{S['cow']['item_id']}", json={"label": f"TEST_Cow & Cattle Rescue {RUN}"})
        assert r.status_code == 200, r.text
        d = find(master(), "task_category", S["cow"]["key"])
        assert d["label"] == f"TEST_Cow & Cattle Rescue {RUN}" and d["meta"]["safety"] is True
        assert a.put(f"{API}/admin/master/md_nope", json={"active": True}).status_code == 404

    def test_07_city_with_areas(self):
        a = S["admin"]
        bad = a.post(f"{API}/admin/master", json={"type": "city", "label": f"TEST_Bad {RUN}", "meta": {"areas": [{"name": "X", "pincode": "12"}]}})
        assert bad.status_code == 400
        label = f"TEST_Nagpur {RUN}"
        r = a.post(f"{API}/admin/master", json={"type": "city", "label": label,
                                                 "meta": {"areas": [{"name": "Dharampeth", "pincode": "440010"}]}})
        assert r.status_code == 200, r.text
        d = r.json()
        rec_md(d["item_id"])
        S["city"] = d
        assert d["key"] == label and d["meta"]["areas"] == [{"name": "Dharampeth", "pincode": "440010"}]
        r = S["parent"].post(f"{API}/posts", json=task_body("grooming", city=label, nb="Dharampeth", pin="440010"))
        assert r.status_code == 200, r.text
        record("posts", r.json()["post_id"])
        assert any(x["city"] == label for x in requests.get(f"{API}/posts", params={"city": label}).json())
        # rename blocked, same label allowed, switch off allowed
        assert a.put(f"{API}/admin/master/{d['item_id']}", json={"label": "TEST_Renamed"}).status_code == 400
        assert a.put(f"{API}/admin/master/{d['item_id']}", json={"label": label}).status_code == 200
        assert a.put(f"{API}/admin/master/{d['item_id']}", json={"active": False}).status_code == 200
        r = S["parent"].post(f"{API}/posts", json=task_body("grooming", city=label, nb="Dharampeth"))
        assert r.status_code == 400
        assert a.put(f"{API}/admin/master/{d['item_id']}", json={"active": True}).status_code == 200

    def test_08_tag_and_alert_type(self):
        a = S["admin"]
        r = a.post(f"{API}/admin/master", json={"type": "specialty_tag", "label": f"TEST_Cattle Handling {RUN}"})
        assert r.status_code == 200, r.text
        rec_md(r.json()["item_id"])
        S["tag"] = r.json()
        assert a.put(f"{API}/admin/master/{r.json()['item_id']}", json={"label": "TEST_Renamed tag"}).status_code == 400
        r = a.post(f"{API}/admin/master", json={"type": "alert_type", "label": f"TEST_Injured Sighting {RUN}"})
        assert r.status_code == 200, r.text
        at = r.json()
        rec_md(at["item_id"])
        body = {"kind": "alert", "alert_type": at["key"], "title": f"TEST_ md alert {RUN}", "description": "Testing alert",
                "city": "Pune", "neighborhood": "Kothrud"}
        r = S["parent"].post(f"{API}/posts", json=body)
        assert r.status_code == 200, r.text
        record("posts", r.json()["post_id"])
        a.put(f"{API}/admin/master/{at['item_id']}", json={"active": False})
        assert S["parent"].post(f"{API}/posts", json=body).status_code == 400

    def test_09_directory_category(self):
        a = S["admin"]
        r = a.post(f"{API}/admin/master", json={"type": "directory_category", "label": f"TEST_Pet Pharmacy {RUN}"})
        assert r.status_code == 200, r.text
        d = r.json()
        rec_md(d["item_id"])
        r = a.post(f"{API}/directory", json={"name": f"TEST_ Pharmacy {RUN}", "category": d["key"], "city": "Pune",
                                              "neighborhood": "Kothrud", "pincode": "411038", "phone": "9876544449"})
        assert r.status_code == 200, r.text
        record("directory", r.json()["listing_id"])
        assert any(x["listing_id"] == r.json()["listing_id"] for x in requests.get(f"{API}/directory", params={"category": d["key"]}).json())

    # Admin > Add member
    def test_10_add_member_and_login(self):
        a = S["admin"]
        email = f"test_member_{RUN}@example.com"
        body = {"name": "TEST_Member Rescuer", "email": email, "password": "Temp@12345", "role": "rescuer", "city": "Pune",
                "neighborhood": "Kothrud", "pincode": "411038", "phone": "9876544443", "is_verified": True,
                "specialty_tags": [S["tag"]["label"]], "contact_visibility": "logged_in"}
        r = a.post(f"{API}/admin/users", json=body)
        assert r.status_code == 200, r.text
        u = r.json()
        record("users", u["user_id"])
        assert "password_hash" not in u and u["profile_complete"] is True and u["is_verified"] is True
        assert u["specialty_tags"] == [S["tag"]["label"]] and u["is_admin"] is False
        assert a.post(f"{API}/admin/users", json=body).status_code == 400  # duplicate email
        assert a.post(f"{API}/admin/users", json={**body, "email": f"test_x_{RUN}@example.com", "city": "Atlantis"}).status_code == 400
        assert a.post(f"{API}/admin/users", json={**body, "email": f"test_y_{RUN}@example.com", "password": "short"}).status_code == 422
        r = requests.post(f"{API}/auth/login", json={"email": email.upper(), "password": "Temp@12345"})
        assert r.status_code == 200, r.text
        m = sess(r.json()["token"])
        me = m.get(f"{API}/auth/me").json()
        assert me["profile_complete"] is True and me["role"] == "rescuer"
        p = S["parent"].post(f"{API}/posts", json=task_body("snake_rescue", title="TEST_ md member claim")).json()
        record("posts", p["post_id"])
        assert m.post(f"{API}/posts/{p['post_id']}/claim").status_code == 200

    # RBAC
    def test_11_rbac(self):
        a = S["admin"]
        mod, mod_id, _ = make_user("pet_parent", "public", "9876544444")
        assert a.patch(f"{API}/admin/users/{mod_id}", json={"is_moderator": True}).status_code == 200
        payload = {"type": "specialty_tag", "label": f"TEST_mod {RUN}"}
        member = {"name": "TEST_x", "email": f"test_mod_{RUN}@example.com", "password": "Temp@12345", "role": "rescuer",
                  "city": "Pune", "neighborhood": "Kothrud"}
        assert mod.get(f"{API}/admin/stats").status_code == 200
        assert mod.post(f"{API}/admin/master", json=payload).status_code == 403
        assert mod.put(f"{API}/admin/master/{S['cow']['item_id']}", json={"active": False}).status_code == 403
        assert mod.post(f"{API}/admin/users", json=member).status_code == 403
        assert S["parent"].post(f"{API}/admin/master", json=payload).status_code == 403
        assert S["parent"].post(f"{API}/admin/users", json=member).status_code == 403
        assert requests.post(f"{API}/admin/master", json=payload).status_code == 401
        assert find(master(), "task_category", S["cow"]["key"])["active"] is True
