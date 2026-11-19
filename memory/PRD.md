# PetPrem — PRD

## Original problem statement
Build a mobile-first community web app called "PetPrem" for Indian metro cities (such as Mumbai, Bengaluru, Delhi NCR, Pune, Hyderabad, Chennai, Kolkata, and Nashik) connecting pet parents, animal rescuers, and care helpers. Keep the UI clean, warm, mobile-friendly, and easy to navigate.

Include the following modules, media capabilities, privacy controls, and data structures:
1. User Profiles, Roles, Privacy Controls & Rescue Payout Tracking (sign up/log in with Name, City, Neighborhood/Pin Code, Role, optional Phone/WhatsApp; Contact Visibility settings "Show Phone & WhatsApp Publicly on My Posts" / "Show Only to Logged-In / Verified Users" / "Hide Direct Contact Details (Use In-App Contact Only)"; Verified badges, specialty tags, Helps Completed counter, Rescue Video Earnings summary Pending Approval / Approved-Payable / Paid; Admin/Moderator view to verify users, feature posts, review proof videos or task completions, mark payouts Paid).
2. Module A — Lost, Found & Foster Alert Board (rich text, multiple photos, video upload or link, alert type, animal details, city, neighborhood/pin, urgency, per-post contact toggle; photos & playable video in cards and detail; direct contact vs In-App Inquiry; filters City/Pin/Type/Status; comment threads with text/photo/video; resolve toggle).
3. Module B — Care & Rescue Task Hub (Pet care: Board My Pet (Travel), Pet Sitting / Seating, Grooming, Vet Transport; Rescue & Specialist: Bird Rescue, Snake Rescue, Trapped Animal/Bird, Injured Animal/Bird, Animal Communication, Short-Term Foster, Supplies Drop; text/photos/video; city, pin, date/time/duration, urgency, behaviour notes, optional reward, contact toggle; status Open/Claimed/Proof Submitted/Completed with Claim Task; safety banner for Snake and Trapped/Injured Wildlife).
4. Module C — Rescue Video Proof, Session Notes & Payout Workflow (proof video + completion note -> Pending Review; Animal Communication structured summary + optional attachment; admin approve/reject + payout, updates Helps Completed and earnings ledger).
5. Unified Feed & Future Monetization Readiness (tabs All / Lost-Found-Foster / Pet Care Tasks / Rescue Tasks + City & Pin filters; is_featured on posts; Local Vets, Groomers & Boarding directory with Name, Category, City, Neighborhood/Pin, is_verified, is_featured).

## Architecture
- FastAPI (`backend/server.py` routes, `core.py` auth/storage/helpers, `seed.py` admin + sample data) + MongoDB (users, user_sessions, login_attempts, posts[kind alert|task], comments, submissions, threads, messages, directory, files).
- Auth: email/password (bcrypt + 7-day JWT) and Emergent-managed Google sign-in (session token); both via httpOnly `session_token` cookie or Bearer token. Guests browse only.
- Media: Emergent object storage via `/api/upload`, served via `/api/files/{path}` with Range support. Video links: YouTube/Drive embeds.
- React (CRA + Tailwind + shadcn), Manrope, warm terracotta/palm palette, bottom tab bar on mobile, top nav on desktop.

## User personas
Pet Parents, Rescuers, Care Helpers, Guests, Admins/Moderators.

## Core requirements (static)
See problem statement; payouts are tracked in-app and sent manually (no money moves through the app).

## Implemented (2026-11-19)
- All MVP features above: auth (Google/email/guest), onboarding & profile with privacy, alerts, tasks, claim/release, proof & communication summaries, admin review/approve/reject/paid, earnings, messaging with unread count, comments w/ media, directory with admin CRUD, admin users/posts moderation, sample content for all 8 cities (labelled "Sample").
- Fixes after testing: hidden-visibility authors never expose numbers; login lockout keyed on email; claim safety checkbox resets on reopen.

## Implemented (2026-11-19, iteration 2) — Admin Master Data
- `master_data` collection (task_category / alert_type / city+areas / specialty_tag / directory_category) seeded from defaults; GET /api/master, admin-only POST/PUT /api/admin/master (switch off instead of delete).
- All pickers and backend validation driven by active master data; task category meta: group, completion (video/summary/note), safety banner.
- Admin > Users "Add member" (POST /api/admin/users) with temporary password; Admin > Posts "Create alert or task".
- Fixes: Master Data section kept in URL, all tags suggested in Users tag editor, moderators fall back to Review tab.

## Prioritized backlog
- P1 (from iteration 2): partial meta update for categories; old posts keep old group if category group changes; users in a switched-off city can't save profile; pin autofill when pin already filled; city select placeholder; desktop header wraps for staff.
- P1: CORS restricted to frontend origin; block comments/messages on removed posts; validate uploaded media paths belong to uploader; directory delete 404 on unknown id; JWT revocation on logout; unread badge refresh inside thread; delete confirmation for listings; scroll-to-top after onboarding.
- P2 (Phase 2): Razorpay featured listings / sponsored rescue funds; phone OTP; ratings & reviews.
- P3: WhatsApp/SMS/push alerts, map view, more cities, Hindi/regional languages, Razorpay payouts.

## Next tasks
- Address P1 hardening items as the user chooses.
