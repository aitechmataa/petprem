# PetPrem Auth Testing

- Email/password: POST /api/auth/login {email,password} -> {user, token}. Use `Authorization: Bearer <token>` or the `session_token` cookie.
- Register: POST /api/auth/register {name,email,password}; then PUT /api/users/me with {name, city, neighborhood|pincode, role (pet_parent|rescuer|care_helper), phone, whatsapp, contact_visibility (public|logged_in|hidden)} to set profile_complete.
- Google (Emergent) sessions: create a test session directly in Mongo:
  db.user_sessions.insertOne({user_id: <existing user_id>, session_token: 'test_session_x', expires_at: <ISO string 7 days ahead>, created_at: new Date().toISOString()})
  then call /api/auth/me with `Authorization: Bearer test_session_x`.
- Browser: set localStorage `pp_token` to a token, or log in through /login.
- Admin creds in /app/memory/test_credentials.md.
- Prefix all test-created users/posts with TEST_ so they can be cleaned up.
