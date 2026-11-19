import os
from datetime import datetime, timezone, timedelta

from core import CITIES, PET_CARE, RESCUE, SAFETY_CATEGORIES, db, hash_password, new_id

LABELS = {
    "board_my_pet": "Board My Pet (Travel)", "pet_sitting": "Pet Sitting / Seating", "grooming": "Grooming",
    "vet_transport": "Vet Transport", "bird_rescue": "Bird Rescue", "snake_rescue": "Snake Rescue",
    "trapped_animal": "Trapped Animal/Bird", "injured_animal": "Injured Animal/Bird",
    "animal_communication": "Animal Communication", "short_term_foster": "Short-Term Foster", "supplies_drop": "Supplies Drop",
}
DEFAULT_TAGS = ["Snake / Wildlife Trained", "Animal Communication", "Bird Rescue", "Canine First Aid", "Foster Home", "Vet Transport"]

AREAS = {
    "Mumbai": [("Bandra West", "400050"), ("Andheri East", "400069")],
    "Bengaluru": [("Indiranagar", "560038"), ("Koramangala", "560034")],
    "Delhi NCR": [("Saket", "110017"), ("Gurugram Sector 45", "122003")],
    "Pune": [("Kothrud", "411038"), ("Baner", "411045")],
    "Hyderabad": [("Gachibowli", "500032"), ("Banjara Hills", "500034")],
    "Chennai": [("Adyar", "600020"), ("Anna Nagar", "600040")],
    "Kolkata": [("Salt Lake", "700091"), ("Ballygunge", "700019")],
    "Nashik": [("College Road", "422005"), ("Gangapur Road", "422013")],
}

SAMPLE_USERS = [
    ("Sample Rescuer Aarav", "rescuer", ["Snake / Wildlife Trained"], True),
    ("Sample Pet Parent Meera", "pet_parent", [], False),
    ("Sample Care Helper Kavya", "care_helper", ["Animal Communication"], True),
    ("Sample Pet Parent Rohan", "pet_parent", [], False),
]

ALERTS = [
    {"alert_type": "lost", "title": "Lost: Golden Retriever 'Bruno' near the park", "photos": ["/samples/golden.jpg"],
     "animal": {"species": "Dog", "name": "Bruno", "breed": "Golden Retriever", "age": "2 years", "color": "Golden", "gender": "Male"},
     "description": "**Bruno slipped his leash** during the evening walk.\n- Wearing a blue collar\n- Friendly, responds to his name\n- Please share sightings in the comments", "urgency": "urgent"},
    {"alert_type": "found", "title": "Found: Brown indie dog with a limp", "photos": ["/samples/dog1.jpg", "/samples/dog3.jpg"],
     "animal": {"species": "Dog", "breed": "Indie", "age": "Adult", "color": "Brown", "gender": "Female"},
     "description": "Found this sweet girl near the market lane. **She is limping on her back leg** and is being fed by shopkeepers. Looking for her family or a rescuer.", "urgency": "normal"},
    {"alert_type": "foster", "title": "Needs Foster: 4 kittens, about 5 weeks old", "photos": ["/samples/kittens.jpg"],
     "animal": {"species": "Cat", "age": "5 weeks", "color": "Mixed"},
     "description": "Mother cat has not returned for two days.\n- Kittens are eating soft food\n- Need a safe indoor space for 2–3 weeks", "urgency": "urgent"},
    {"alert_type": "lost", "title": "Lost: Tabby cat 'Mishti' from 3rd floor flat", "photos": ["/samples/cat1.jpg"],
     "animal": {"species": "Cat", "name": "Mishti", "breed": "Tabby", "age": "3 years", "color": "Grey tabby", "gender": "Female"},
     "description": "Mishti is an indoor cat and gets scared easily. **Please do not chase her** — message me and I will come with her carrier.", "urgency": "normal"},
]

TASKS = [
    {"category": "injured_animal", "title": "Injured pigeon tangled in kite thread", "photos": ["/samples/pigeon.jpg"], "reward_amount": 500, "urgency": "urgent",
     "animal": {"species": "Bird", "breed": "Pigeon"}, "behavior_notes": "Bird is stuck on a balcony grill and panicking.", "preferred_time": "As soon as possible",
     "description": "A pigeon is caught in manja on our 2nd floor balcony grill. Needs careful cutting and a vet check."},
    {"category": "snake_rescue", "title": "Snake spotted in society parking", "photos": ["/samples/snake2.jpg"], "reward_amount": 800, "urgency": "urgent",
     "animal": {"species": "Snake", "breed": "Unknown"}, "behavior_notes": "Coiled near the water tank, not moving much.", "preferred_time": "Today, before dark",
     "description": "Residents spotted a snake near the parking area. **Please do not approach** — looking for a trained rescuer."},
    {"category": "board_my_pet", "title": "Board my pet: Indie dog for 4 nights (travel)", "photos": ["/samples/dog2.jpg"], "reward_amount": 2000, "urgency": "normal",
     "animal": {"species": "Dog", "breed": "Indie", "age": "4 years"}, "behavior_notes": "Calm, house-trained, okay with other dogs.", "preferred_time": "Fri 6 PM", "duration": "4 nights",
     "description": "Travelling for a family wedding. Need a caring home or helper to board him."},
    {"category": "grooming", "title": "Home grooming for a shy puppy", "photos": ["/samples/groom.jpg"], "reward_amount": 600, "urgency": "normal",
     "animal": {"species": "Dog", "age": "8 months"}, "behavior_notes": "Nervous with hair dryers.", "preferred_time": "Sunday morning", "duration": "1–2 hours",
     "description": "Looking for a gentle groomer for a bath and nail trim at home."},
    {"category": "vet_transport", "title": "Vet transport for senior dog", "photos": ["/samples/vet.jpg"], "reward_amount": 400, "urgency": "normal",
     "animal": {"species": "Dog", "age": "12 years"}, "behavior_notes": "Weak back legs, needs lifting support.", "preferred_time": "Tomorrow 11 AM",
     "description": "Need help taking my senior dog to the clinic for a check-up and back."},
    {"category": "animal_communication", "title": "Animal communication session for an anxious cat", "photos": ["/samples/cat2.jpg"], "reward_amount": 1000, "urgency": "normal",
     "animal": {"species": "Cat", "age": "2 years"}, "behavior_notes": "Hiding since we moved house.", "preferred_time": "This week, evening", "duration": "1 hour",
     "description": "Our cat has been hiding and not eating well since the move. Looking for a session and behaviour suggestions."},
    {"category": "bird_rescue", "title": "Parakeet stuck on a tall tree", "photos": ["/samples/parrot.jpg"], "reward_amount": 700, "urgency": "urgent",
     "animal": {"species": "Bird", "breed": "Rose-ringed parakeet"}, "behavior_notes": "Seems unable to fly, wing drooping.", "preferred_time": "ASAP",
     "description": "A parakeet has been on the same branch since morning and looks hurt."},
    {"category": "supplies_drop", "title": "Supplies drop: food & bowls for street feeders", "photos": ["/samples/dog3.jpg"], "reward_amount": 0, "urgency": "normal",
     "animal": {"species": "Dog"}, "behavior_notes": "", "preferred_time": "Weekend",
     "description": "Collecting dry food and steel bowls for neighbourhood feeders. Need someone to pick up and drop."},
    {"category": "trapped_animal", "title": "Puppies trapped under construction debris", "photos": ["/samples/pups.jpg"], "reward_amount": 700, "urgency": "urgent",
     "animal": {"species": "Dog", "age": "Puppies"}, "behavior_notes": "Mother dog is protective nearby.", "preferred_time": "ASAP",
     "description": "Two puppies are stuck between wooden planks at a construction site. Mother is guarding them."},
    {"category": "short_term_foster", "title": "Short-term foster for recovering indie", "photos": ["/samples/dog1.jpg"], "reward_amount": 0, "urgency": "normal",
     "animal": {"species": "Dog", "breed": "Indie"}, "behavior_notes": "Post-surgery, needs rest and meds twice daily.", "duration": "10 days",
     "description": "Looking for a quiet home to foster a dog recovering from a leg surgery."},
    {"category": "pet_sitting", "title": "Pet sitting for golden puppy (day visits)", "photos": ["/samples/golden.jpg"], "reward_amount": 900, "urgency": "normal",
     "animal": {"species": "Dog", "breed": "Golden Retriever", "age": "6 months"}, "behavior_notes": "Very playful, chews shoes.", "preferred_time": "Mon–Wed", "duration": "3 days, 2 visits/day",
     "description": "Need someone to visit, feed and walk our puppy while we work late."},
]

DIRECTORY = [("Paws & Care Veterinary Clinic", "vet"), ("24x7 Pet Emergency Hospital", "emergency_vet"),
             ("Happy Tails Grooming Studio", "groomer"), ("Cozy Paws Boarding & Daycare", "boarding")]


async def seed_admin():
    email = os.environ["ADMIN_EMAIL"].lower()
    if await db.users.find_one({"email": email}):
        return
    await db.users.insert_one({
        "user_id": new_id("user"), "email": email, "name": "PetPrem Admin", "picture": None,
        "password_hash": hash_password(os.environ["ADMIN_PASSWORD"]), "city": "Mumbai", "neighborhood": "Bandra West",
        "pincode": "400050", "role": "rescuer", "phone": "", "whatsapp": "", "contact_visibility": "hidden", "bio": "",
        "is_verified": True, "specialty_tags": [], "helps_completed": 0, "is_admin": True, "is_moderator": False,
        "profile_complete": True, "created_at": datetime.now(timezone.utc).isoformat(),
    })


async def seed_samples():
    if await db.posts.find_one({"is_sample": True}):
        return
    now = datetime.now(timezone.utc)
    users = {}
    for ci, city in enumerate(CITIES):
        nb, pin = AREAS[city][0]
        users[city] = []
        for ui, (name, role, tags, verified) in enumerate(SAMPLE_USERS):
            uid = new_id("user")
            vis = ["public", "logged_in", "hidden", "public"][ui]
            await db.users.insert_one({
                "user_id": uid, "email": f"sample-{ci}-{ui}@petprem.sample", "name": name, "picture": None, "password_hash": None,
                "city": city, "neighborhood": AREAS[city][ui % 2][0], "pincode": AREAS[city][ui % 2][1], "role": role,
                "phone": f"90000{ci:02d}{ui:03d}", "whatsapp": f"90000{ci:02d}{ui:03d}", "contact_visibility": vis, "bio": "Sample profile for demo content.",
                "is_verified": verified, "specialty_tags": tags, "helps_completed": 0, "is_admin": False, "is_moderator": False,
                "profile_complete": True, "is_sample": True, "created_at": (now - timedelta(days=30)).isoformat(),
            })
            users[city].append(uid)
    posts = []
    for ci, city in enumerate(CITIES):
        picks = [("alert", ALERTS[ci % 4]), ("alert", ALERTS[(ci + 1) % 4]),
                 ("task", TASKS[ci % len(TASKS)]), ("task", TASKS[(ci + 3) % len(TASKS)]), ("task", TASKS[(ci + 6) % len(TASKS)])]
        for pi, (kind, t) in enumerate(picks):
            nb, pin = AREAS[city][pi % 2]
            created = (now - timedelta(hours=ci * 3 + pi * 5 + 1)).isoformat()
            author = users[city][1 if kind == "alert" else 3] if pi % 2 == 0 else users[city][0 if kind == "alert" else 1]
            doc = {
                "post_id": new_id("post"), "kind": kind, "author_id": author, "title": t["title"], "description": t["description"],
                "photos": t["photos"], "video_file": None, "video_link": "", "city": city, "neighborhood": nb, "pincode": pin,
                "urgency": t["urgency"], "urgent_rank": 1 if t["urgency"] == "urgent" else 0, "show_contact": pi != 3,
                "animal": {"species": "", "name": "", "breed": "", "age": "", "color": "", "gender": "", **t["animal"]},
                "is_featured": ci in (0, 1) and pi == 0, "is_removed": False, "is_sample": True, "comment_count": 0,
                "created_at": created, "updated_at": created,
            }
            if kind == "alert":
                doc.update({"alert_type": t["alert_type"], "status": "resolved" if ci == 5 and pi == 1 else "open"})
            else:
                doc.update({"category": t["category"], "group": "pet_care" if t["category"] in PET_CARE else "rescue",
                            "preferred_time": t.get("preferred_time", ""), "duration": t.get("duration", ""),
                            "behavior_notes": t["behavior_notes"], "reward_amount": t["reward_amount"],
                            "status": "open", "claimed_by": None, "claimed_at": None})
            posts.append(doc)
    await db.posts.insert_many([dict(p) for p in posts])

    # Sighting comments on the first alert of each city
    for ci, city in enumerate(CITIES):
        first = next(p for p in posts if p["city"] == city and p["kind"] == "alert")
        await db.comments.insert_one({"comment_id": new_id("cmt"), "post_id": first["post_id"], "author_id": users[city][2],
                                      "text": "Sample update: I think I saw this one near the bus stop around 7 PM.", "photos": [],
                                      "video_file": None, "video_link": "", "created_at": now.isoformat()})
        await db.posts.update_one({"post_id": first["post_id"]}, {"$inc": {"comment_count": 1}})

    # Sample review/payout pipeline in Mumbai & Bengaluru
    rescuer = users["Mumbai"][0]
    mumbai_tasks = [p for p in posts if p["city"] == "Mumbai" and p["kind"] == "task" and p["group"] == "rescue"]
    states = [("pending", "none", ""), ("approved", "payable", ""), ("approved", "paid", "UPI-SAMPLE-0001")]
    for idx, task in enumerate(mumbai_tasks[:3]):
        status, payout, ref = states[idx]
        await db.submissions.insert_one({
            "submission_id": new_id("sub"), "task_id": task["post_id"], "task_title": task["title"], "task_category": task["category"],
            "task_city": "Mumbai", "helper_id": rescuer,
            "kind": "communication" if task["category"] == "animal_communication" else "proof",
            "note": "Sample completion note: animal handled safely and handed to a vet.", "video_file": None, "video_link": "",
            "summary": None, "attachments": [], "status": status, "reject_reason": "",
            "payout_amount": task["reward_amount"] or 500, "payout_status": payout, "payout_ref": ref,
            "reviewed_by": None, "reviewed_at": now.isoformat() if status != "pending" else None,
            "paid_at": now.isoformat() if payout == "paid" else None, "created_at": now.isoformat(), "is_sample": True,
        })
        await db.posts.update_one({"post_id": task["post_id"]}, {"$set": {
            "status": "submitted" if status == "pending" else "completed", "claimed_by": rescuer, "claimed_at": now.isoformat()}})
    await db.users.update_one({"user_id": rescuer}, {"$set": {"helps_completed": 2}})

    listings = []
    for ci, city in enumerate(CITIES):
        for di, (name, cat) in enumerate(DIRECTORY):
            nb, pin = AREAS[city][di % 2]
            listings.append({"listing_id": new_id("lst"), "name": f"[Sample] {name}", "category": cat, "city": city,
                             "neighborhood": nb, "pincode": pin, "phone": f"90001{ci:02d}{di:03d}", "address": f"{nb}, {city}",
                             "is_verified": di in (0, 1), "is_featured": di == 1, "is_sample": True, "created_at": now.isoformat()})
    await db.directory.insert_many(listings)


def default_master():
    rows = []
    for i, k in enumerate(PET_CARE + RESCUE):
        completion = "summary" if k == "animal_communication" else "video" if k in RESCUE else "note"
        rows.append(("task_category", k, LABELS[k], i, {"group": "pet_care" if k in PET_CARE else "rescue", "completion": completion, "safety": k in SAFETY_CATEGORIES}))
    for i, (k, l) in enumerate([("lost", "Lost Pet"), ("found", "Found Stray"), ("foster", "Needs Foster")]):
        rows.append(("alert_type", k, l, i, {}))
    for i, c in enumerate(CITIES):
        rows.append(("city", c, c, i, {"areas": [{"name": n, "pincode": p} for n, p in AREAS[c]]}))
    for i, t in enumerate(DEFAULT_TAGS):
        rows.append(("specialty_tag", t, t, i, {}))
    for i, (k, l) in enumerate([("vet", "Vet Clinic"), ("emergency_vet", "Emergency Vet 24/7"), ("groomer", "Groomer"), ("boarding", "Boarding & Daycare")]):
        rows.append(("directory_category", k, l, i, {}))
    return rows


async def seed_master():
    now = datetime.now(timezone.utc).isoformat()
    for type_, key, label, sort, meta in default_master():
        await db.master_data.update_one({"type": type_, "key": key}, {"$setOnInsert": {
            "item_id": new_id("md"), "type": type_, "key": key, "label": label, "active": True, "sort": sort,
            "meta": meta, "is_default": True, "created_at": now}}, upsert=True)


async def seed_all():
    await seed_master()
    await seed_admin()
    await seed_samples()
