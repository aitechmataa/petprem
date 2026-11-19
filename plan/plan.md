# PetPrem — Plan

A mobile-first community web app for Indian metro cities that connects pet parents, animal rescuers and care helpers.
It brings together lost/found/foster alerts, care and rescue tasks, rescue proof videos with payout tracking, and a local vets/groomers/boarding directory.

## Who it's for
- **Pet Parents**: post lost-pet alerts and ask for help with boarding, sitting, grooming or vet transport.
- **Rescuers**: respond to found strays and rescue tasks, upload proof videos and track their rescue earnings.
- **Care Helpers**: claim pet-care tasks, foster animals for short periods and drop off supplies.
- **Guests**: browse alerts, tasks and the directory before signing up.
- **Admins / Moderators**: verify users, feature posts, review proof videos and summaries, and mark payouts as paid.

Cities: Mumbai, Bengaluru, Delhi NCR, Pune, Hyderabad, Chennai, Kolkata and Nashik.

## Core features and experience

**Accounts, profiles and privacy**
- Three ways in: Google sign-in, email and password, or continue as a guest.
- Guests can browse feeds, open posts and view the directory. Posting, commenting, claiming, messaging and seeing restricted contact details all need an account.
- New accounts complete a profile with Name, City, Neighborhood/Pin Code, Role (Pet Parent, Rescuer or Care Helper) and an optional Phone/WhatsApp number.
- Contact visibility setting with three choices: show publicly on my posts, show only to logged-in/verified users, or hide (in-app messages only).
- The profile shows a Verified badge, specialty tags (e.g. Snake / Wildlife Trained, Animal Communication), a Helps Completed counter, and, for rescuers, a Rescue Video Earnings summary split into Pending Approval, Approved / Payable and Paid.

**Module A: Lost, Found & Foster alert board**
- Alert form: alert type (Lost Pet, Found Stray, Needs Foster), animal details, rich-text description, multiple photos, a video upload (up to 50 MB) or video link (YouTube/Drive), City, Neighborhood/Pin Code, urgency (Normal / Urgent), and a "Show my contact details on this alert" toggle that starts at the profile setting.
- Feed cards and the detail page show photos in a swipeable gallery and play videos inline.
- Contact block: when the poster allows it and the viewer has access, it shows Call and WhatsApp buttons. Otherwise the numbers are never sent to the viewer and an "In-App Inquiry / Message" button appears instead.
- Filters: City, Neighborhood/Pin Code, Alert Type and Status (Open / Resolved).
- Detail page has a comment thread for sighting updates (text, photo or video). The poster gets a Resolve toggle.

**Module B: Care & Rescue Task Hub**
- Pet Care categories: Board My Pet (Travel), Pet Sitting / Seating, Grooming, Vet Transport.
- Rescue & Specialist categories: Bird Rescue, Snake Rescue, Trapped Animal/Bird, Injured Animal/Bird, Animal Communication, Short-Term Foster, Supplies Drop.
- Task form: description, photos, video or link, City, Neighborhood/Pin Code, preferred date/time or duration, urgency, notes on the animal's background and behaviour, optional reward/payout in ₹, and a contact show/hide toggle.
- Status flow: Open → Claimed → Proof / Summary Submitted → Completed. Any Rescuer or Care Helper can tap "Claim Task", and the poster can release a claim.
- Snake Rescue, Trapped and Injured tasks show a safety banner about safe handling, calling trained or authorised help, and not handling wildlife without training.

**Module C: Proof, session notes and payouts**
- Physical rescue tasks: the assigned rescuer uploads a proof video (file or link) and a completion note. The review status becomes Pending Review.
- Animal Communication tasks: the helper submits a structured summary (observed behaviour, likely concerns, suggestions, follow-up). They can attach a photo, audio or video.
- Admin panel: approve or reject each submission, with a reason when rejecting. On approval the admin can set or confirm the payout amount. The task then moves to Completed, the helper's Helps Completed count goes up, and the amount appears as Approved / Payable in their earnings.
- Admin marks payouts as Paid, with an optional reference such as a UPI transaction ID. The money itself is sent outside the app.

**Messaging**
- In-app inquiries open a private one-to-one thread about a specific post. Both people see it in a Messages inbox with an unread count.

**Unified feed and directory**
- Home feed tabs: All, Lost / Found / Foster, Pet Care Tasks, Rescue Tasks, plus City and Pin Code filters. Featured and Urgent posts appear first.
- "Local Vets, Groomers & Boarding" directory: Name, Category, City, Neighborhood/Pin Code, phone, Verified and Featured flags. Filters by category and city. Admins add and edit entries.
- Posts and directory entries have a Featured flag that admins switch on and off. No paid features are active.

**Admin / Moderator panel**
- Tabs: Users (verify, add specialty tags, assign moderator), Posts and Tasks (feature, unfeature, remove), Review Queue (proofs and summaries), Payouts (Approved → Paid), Directory.

## User flow
1. A visitor opens PetPrem, chooses a city and browses the feed as a guest.
2. To post or respond, they sign in with Google or email and complete their profile (role, area, phone, contact visibility).
3. A pet parent posts a Lost Pet alert with photos and a video. Neighbours comment with sightings, and the parent marks it Resolved.
4. A rescuer sees an urgent Injured Bird task, reads the safety banner, claims it, does the rescue, and uploads a proof video and note.
5. An admin reviews the video, approves it and confirms ₹500. The rescuer's Helps Completed goes up and ₹500 shows as Payable. Once the money is sent, the admin marks it Paid.
6. When a poster hides their contact details, others reach them through an in-app message thread.

## UI/UX feel
- Warm, friendly and clean, designed for one-handed phone use first, with a bottom tab bar (Home, Alerts, Tasks, Post, Profile). It also works on desktop.
- Clear urgency and status chips, large tap targets, quick filter chips and photo-led cards.
- Safety banners stand out but stay calm. Amounts are in ₹ with Indian number formatting.

## Implementation phases
**Phase 1 — MVP (built now)**
Everything in "Core features and experience" above: the three ways to sign in, profiles and privacy, Modules A, B and C, messaging, the unified feed, the directory, the admin panel, photo and video uploads (videos up to 50 MB, or a link), and sample content for every city so the app doesn't open empty.

**Phase 2 — Monetization and trust**
- Razorpay for paid featured listings, local partner listings and sponsored rescue fund contributions (UPI, cards, netbanking).
- Phone OTP verification, a document check for the Verified badge, and ratings and reviews after tasks.

**Phase 3 — Reach and engagement**
- WhatsApp, SMS and push alerts for urgent posts nearby, plus a map view.
- More cities, Hindi and regional languages, and Razorpay payouts so rescuers are paid directly.

## Assumptions
- Razorpay is set up in Phase 2, not the MVP. In the MVP, payouts are tracked in the app and sent manually (e.g. by UPI), then an admin marks them Paid. No money moves through the app yet.
- Guests can only browse. They can't see contact numbers set to "logged-in only", and they can't post, comment, claim or message.
- Under "Show only to logged-in / verified users", any signed-in user can see the numbers. The Verified badge comes only from admins.
- A built-in admin account (email and password) is created. Admins can make other users moderators.
- Any Rescuer or Care Helper can claim any task, including Snake Rescue. The safety banner is shown, but no extra checks are enforced. Pet Parents can post tasks but can't claim them.
- Each task can be claimed by one person at a time. The poster can release a claim.
- The reward/payout on a task is what the poster offers. The admin confirms the final amount when approving, and earnings are tracked only for approved submissions.
- Each upload is limited to 6 photos plus 1 video file up to 50 MB. Longer videos are added as a YouTube or Google Drive link.
- The neighbourhood field takes free text or a 6-digit pin code. Pin code filters match exactly, and neighbourhood filters match partial text.
- Directory entries come from admins only in the MVP, with labelled sample entries.
- The app is in English. Times are shown in Indian Standard Time and amounts in ₹.
