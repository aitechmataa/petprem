# Deletes only the TEST_ records created by test_petprem_api.py / ui_setup.py / UI run, by recorded ids
import json, os, sys
from pymongo import MongoClient
from dotenv import load_dotenv
load_dotenv("/app/backend/.env")
db = MongoClient(os.environ["MONGO_URL"])[os.environ["DB_NAME"]]
ids = json.load(open("/tmp/petprem_test_ids.json"))
users = ids.get("users", []) + sys.argv[1].split(",") if len(sys.argv) > 1 else ids.get("users", [])
posts = ids.get("posts", []) + (sys.argv[2].split(",") if len(sys.argv) > 2 else [])
lst = ids.get("directory", []) + (sys.argv[3].split(",") if len(sys.argv) > 3 else [])
assert all(u.startswith("user_") for u in users) and all(p.startswith("post_") for p in posts)
emails = [u["email"] for u in db.users.find({"user_id": {"$in": users}}, {"email": 1})]
assert all(e.startswith("test_") for e in emails), emails
thr = [t["thread_id"] for t in db.threads.find({"post_id": {"$in": posts}}, {"thread_id": 1})]
print("messages", db.messages.delete_many({"thread_id": {"$in": thr}}).deleted_count)
print("threads", db.threads.delete_many({"thread_id": {"$in": thr}}).deleted_count)
print("comments", db.comments.delete_many({"post_id": {"$in": posts}}).deleted_count)
print("submissions", db.submissions.delete_many({"task_id": {"$in": posts}}).deleted_count)
print("posts", db.posts.delete_many({"post_id": {"$in": posts}}).deleted_count)
print("directory", db.directory.delete_many({"listing_id": {"$in": lst}}).deleted_count)
print("files", db.files.delete_many({"owner_id": {"$in": users}}).deleted_count)
print("sessions", db.user_sessions.delete_many({"user_id": {"$in": users}}).deleted_count)
print("login_attempts", db.login_attempts.delete_many({"identifier": {"$in": [a["identifier"] for a in db.login_attempts.find() if a["identifier"].split(":", 1)[-1] in emails]}}).deleted_count)
print("users", db.users.delete_many({"user_id": {"$in": users}}).deleted_count)
