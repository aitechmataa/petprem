# Helper: creates TEST_ users + posts for UI testing; prints JSON with credentials/ids
import json, os, sys, uuid
sys.path.insert(0, os.path.dirname(__file__))
os.environ.setdefault("REACT_APP_BACKEND_URL", "https://petprem--3eeow7yl.preview.emergentagent.com")
import test_petprem_api as t

parent, pid, pemail = t.make_user("pet_parent", "logged_in", "9876511111")
resc, rid, remail = t.make_user("rescuer", "public", "9876522222")
helper, hid, hemail = t.make_user("care_helper", "public", "9876533333")
snake = parent.post(f"{t.API}/posts", json={"kind": "task", "category": "snake_rescue", "title": f"TEST_ UI snake {t.RUN}",
                                            "description": "Snake under the car, please help", "city": "Pune", "neighborhood": "Kothrud",
                                            "pincode": "411038", "reward_amount": 700}).json()
comm = parent.post(f"{t.API}/posts", json={"kind": "task", "category": "animal_communication", "title": f"TEST_ UI comm {t.RUN}",
                                           "description": "Cat hiding all day", "city": "Pune", "neighborhood": "Kothrud", "reward_amount": 200}).json()
t.record("posts", snake["post_id"]); t.record("posts", comm["post_id"])
print(json.dumps({"parent": pemail, "rescuer": remail, "helper": hemail, "pw": "Test@1234", "snake": snake["post_id"], "comm": comm["post_id"]}))
