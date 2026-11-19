import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/AppShell";
import { useAuth } from "@/context/AuthContext";
import { api, errMsg } from "@/lib/api";

function GoogleButton() {
  const go = () => {
    // REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
    const redirectUrl = window.location.origin + "/";
    window.location.href = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
  };
  return (
    <Button type="button" variant="outline" onClick={go} className="w-full h-12 rounded-full font-bold bg-surface" data-testid="google-login-btn">
      <svg viewBox="0 0 48 48" className="w-5 h-5 mr-2"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
      Continue with Google
    </Button>
  );
}

export default function Login() {
  const { user, signIn } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState("login");
  const [f, setF] = useState({ name: "", email: "", password: "" });
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to={user.profile_complete ? "/" : "/onboarding"} replace />;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { data } = await api.post(mode === "login" ? "/auth/login" : "/auth/register", mode === "login" ? { email: f.email, password: f.password } : f);
      signIn(data.token, data.user);
      navigate(data.user.profile_complete ? "/" : "/onboarding");
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen grid md:grid-cols-2">
      <div className="hidden md:block relative">
        <img src="/samples/dog3.jpg" alt="" className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
        <div className="absolute bottom-10 left-10 right-10 text-white">
          <p className="text-4xl font-extrabold tracking-tight leading-tight">Every street animal<br />has a neighbourhood.</p>
          <p className="mt-3 text-white/80 max-w-md">PetPrem connects pet parents, rescuers and care helpers across Mumbai, Bengaluru, Delhi NCR, Pune, Hyderabad, Chennai, Kolkata and Nashik.</p>
        </div>
      </div>
      <div className="flex flex-col justify-center px-6 py-10 max-w-md w-full mx-auto">
        <Logo />
        <h1 className="mt-8 text-3xl font-extrabold tracking-tight text-ink">{mode === "login" ? "Welcome back" : "Join PetPrem"}</h1>
        <p className="text-ink2 mt-1 text-sm">Post alerts, claim tasks and help animals near you.</p>
        <div className="mt-6 space-y-4">
          <GoogleButton />
          <div className="flex items-center gap-3 text-xs text-ink3"><span className="h-px flex-1 bg-line" />or with email<span className="h-px flex-1 bg-line" /></div>
          <form onSubmit={submit} className="space-y-3" data-testid="auth-form">
            {mode === "register" && (
              <div className="space-y-1.5"><Label>Name</Label><Input value={f.name} onChange={set("name")} required data-testid="register-name-input" /></div>
            )}
            <div className="space-y-1.5"><Label>Email</Label><Input type="email" value={f.email} onChange={set("email")} required data-testid="login-email-input" /></div>
            <div className="space-y-1.5"><Label>Password</Label><Input type="password" value={f.password} onChange={set("password")} required minLength={6} data-testid="login-password-input" /></div>
            <Button type="submit" disabled={busy} className="w-full h-12 rounded-full font-bold" data-testid="login-submit-button">
              {busy ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}
            </Button>
          </form>
          <button type="button" onClick={() => setMode(mode === "login" ? "register" : "login")} className="w-full text-sm font-semibold text-brand" data-testid="auth-mode-toggle">
            {mode === "login" ? "New here? Create an account" : "Already have an account? Sign in"}
          </button>
          <button type="button" onClick={() => navigate("/")} className="w-full h-11 rounded-full text-sm font-semibold text-ink2 hover:bg-subtle" data-testid="continue-guest-btn">
            Continue as guest (browse only)
          </button>
        </div>
      </div>
    </div>
  );
}
