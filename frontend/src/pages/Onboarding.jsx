import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Logo } from "@/components/AppShell";
import { LocationFields } from "@/components/LocationFields";
import { useAuth } from "@/context/AuthContext";
import { api, errMsg } from "@/lib/api";
import { ROLES, VISIBILITY } from "@/lib/constants";

const ROLE_HINT = { pet_parent: "Post alerts and ask for care help", rescuer: "Respond to rescues, upload proof, earn", care_helper: "Sit, board, groom, foster and drop supplies" };

export default function Onboarding() {
  const { user, setUser, setCity } = useAuth();
  const navigate = useNavigate();
  const [f, setF] = useState({
    name: user.name || "", city: user.city || "", neighborhood: user.neighborhood || "", pincode: user.pincode || "",
    role: user.role || "", phone: user.phone || "", whatsapp: user.whatsapp || "", contact_visibility: user.contact_visibility || "logged_in", bio: user.bio || "",
  });
  const [same, setSame] = useState(!user.whatsapp || user.whatsapp === user.phone);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e?.target ? e.target.value : e });

  const save = async (e) => {
    e.preventDefault();
    if (!f.role) { toast.error("Choose your role"); return; }
    if (!f.city) { toast.error("Choose your city"); return; }
    setBusy(true);
    try {
      const { data } = await api.put("/users/me", { ...f, whatsapp: same ? f.phone : f.whatsapp });
      setUser(data);
      if (!localStorage.getItem("pp_city")) setCity(data.city);
      toast.success("Profile saved");
      navigate(user.profile_complete ? "/profile" : "/");
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen px-4 py-8">
      <form onSubmit={save} className="max-w-xl mx-auto space-y-5" data-testid="profile-form">
        <Logo />
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-ink">{user.profile_complete ? "Edit profile" : "Complete your profile"}</h1>
          <p className="text-sm text-ink2 mt-1">This helps neighbours know who's helping.</p>
        </div>
        <div className="space-y-1.5"><Label>Name</Label><Input value={f.name} onChange={set("name")} required data-testid="profile-name-input" /></div>
        <div className="space-y-2">
          <Label>I am a…</Label>
          <div className="grid gap-2">
            {Object.entries(ROLES).map(([k, v]) => (
              <button key={k} type="button" onClick={() => set("role")(k)} data-testid={`profile-role-${k}`}
                className={`text-left rounded-xl border p-3.5 transition-colors ${f.role === k ? "border-brand bg-brand-soft" : "border-line bg-surface hover:border-line-strong"}`}>
                <span className={`block font-bold ${f.role === k ? "text-brand" : "text-ink"}`}>{v}</span>
                <span className="text-sm text-ink2">{ROLE_HINT[k]}</span>
              </button>
            ))}
          </div>
        </div>
        <LocationFields value={f} onChange={(v) => setF({ ...f, ...v })} testid="profile-location" />
        <div className="space-y-1.5"><Label>Phone (optional)</Label><Input value={f.phone} inputMode="tel" onChange={set("phone")} placeholder="10-digit mobile number" data-testid="profile-phone-input" /></div>
        <label className="flex items-center gap-2 text-sm text-ink cursor-pointer">
          <Checkbox checked={same} onCheckedChange={(v) => setSame(!!v)} data-testid="profile-whatsapp-same" /> WhatsApp is the same number
        </label>
        {!same && <div className="space-y-1.5"><Label>WhatsApp number</Label><Input value={f.whatsapp} inputMode="tel" onChange={set("whatsapp")} data-testid="profile-whatsapp-input" /></div>}
        <div className="space-y-2">
          <Label>Contact visibility</Label>
          {VISIBILITY.map((o) => (
            <button key={o.value} type="button" onClick={() => set("contact_visibility")(o.value)} data-testid={`profile-visibility-${o.value}`}
              className={`w-full text-left rounded-xl border p-3.5 transition-colors ${f.contact_visibility === o.value ? "border-palm bg-palm-soft" : "border-line bg-surface hover:border-line-strong"}`}>
              <span className={`block font-semibold text-sm ${f.contact_visibility === o.value ? "text-palm" : "text-ink"}`}>{o.label}</span>
              <span className="text-xs text-ink2">{o.hint}</span>
            </button>
          ))}
        </div>
        <div className="space-y-1.5"><Label>About you (optional)</Label><Textarea rows={3} value={f.bio} onChange={set("bio")} placeholder="Experience with animals, availability…" data-testid="profile-bio-input" /></div>
        <Button type="submit" disabled={busy} className="w-full h-12 rounded-full font-bold" data-testid="profile-save-btn">{busy ? "Saving…" : "Save profile"}</Button>
        {user.profile_complete && (
          <Button type="button" variant="ghost" onClick={() => navigate("/profile")} className="w-full rounded-full" data-testid="profile-cancel-btn">Cancel</Button>
        )}
      </form>
    </div>
  );
}
