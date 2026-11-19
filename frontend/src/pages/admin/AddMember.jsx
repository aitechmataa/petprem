import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Chip } from "@/components/Bits";
import { LocationFields } from "@/components/LocationFields";
import { api, errMsg } from "@/lib/api";
import { ROLES, SPECIALTY_SUGGESTIONS, VISIBILITY } from "@/lib/constants";

const BLANK = { name: "", email: "", password: "", role: "rescuer", city: "", neighborhood: "", pincode: "", phone: "", whatsapp: "", contact_visibility: "logged_in", is_verified: true, specialty_tags: [], bio: "" };

export function AddMemberDialog({ open, onOpenChange, onSaved }) {
  const [f, setF] = useState(BLANK);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e?.target ? e.target.value : e });
  const toggleTag = (t) => setF({ ...f, specialty_tags: f.specialty_tags.includes(t) ? f.specialty_tags.filter((x) => x !== t) : [...f.specialty_tags, t] });
  const save = async () => {
    setBusy(true);
    try {
      await api.post("/admin/users", f);
      toast.success(`${f.name} added. Share the email and temporary password with them.`);
      setF(BLANK);
      onOpenChange(false);
      onSaved();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg rounded-2xl max-h-[90vh] overflow-y-auto" data-testid="add-member-dialog">
        <DialogHeader>
          <DialogTitle>Add a member</DialogTitle>
          <DialogDescription>Create a rescuer, care helper or pet parent account. They sign in with this email and the temporary password (or Google with the same email).</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5"><Label>Full name</Label><Input value={f.name} onChange={set("name")} data-testid="member-name-input" /></div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1.5"><Label>Email</Label><Input type="email" value={f.email} onChange={set("email")} data-testid="member-email-input" /></div>
            <div className="space-y-1.5"><Label>Temporary password</Label><Input value={f.password} onChange={set("password")} placeholder="min 8 characters" data-testid="member-password-input" /></div>
          </div>
          <div className="space-y-1.5">
            <Label>Role</Label>
            <div className="grid grid-cols-3 gap-2">
              {Object.entries(ROLES).map(([k, v]) => (
                <button key={k} type="button" onClick={() => set("role")(k)} data-testid={`member-role-${k}`}
                  className={`h-10 rounded-xl border text-sm font-semibold ${f.role === k ? "border-brand bg-brand-soft text-brand" : "border-line text-ink2"}`}>{v}</button>
              ))}
            </div>
          </div>
          <LocationFields value={f} onChange={(v) => setF({ ...f, ...v })} testid="member-location" />
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1.5"><Label>Phone</Label><Input value={f.phone} inputMode="tel" onChange={set("phone")} data-testid="member-phone-input" /></div>
            <div className="space-y-1.5"><Label>WhatsApp (if different)</Label><Input value={f.whatsapp} inputMode="tel" onChange={set("whatsapp")} data-testid="member-whatsapp-input" /></div>
          </div>
          <div className="space-y-1.5">
            <Label>Contact visibility</Label>
            {VISIBILITY.map((o) => (
              <button key={o.value} type="button" onClick={() => set("contact_visibility")(o.value)} data-testid={`member-visibility-${o.value}`}
                className={`w-full text-left rounded-xl border px-3 py-2 text-xs font-semibold ${f.contact_visibility === o.value ? "border-palm bg-palm-soft text-palm" : "border-line text-ink2"}`}>{o.label}</button>
            ))}
          </div>
          <div className="space-y-1.5">
            <Label>Specialty tags</Label>
            <div className="flex flex-wrap gap-1.5">
              {SPECIALTY_SUGGESTIONS.map((t) => (
                <button key={t} type="button" onClick={() => toggleTag(t)} data-testid={`member-tag-${t.replace(/[^a-zA-Z0-9]+/g, "-").toLowerCase()}`}>
                  <Chip tone={f.specialty_tags.includes(t) ? "palm" : "muted"}>{t}</Chip>
                </button>
              ))}
            </div>
          </div>
          <label className="flex items-center justify-between text-sm font-semibold">Verified badge<Switch checked={f.is_verified} onCheckedChange={set("is_verified")} data-testid="member-verified-toggle" /></label>
          <Button onClick={save} disabled={busy || !f.name || !f.email || f.password.length < 8 || !f.city} className="w-full rounded-full h-11" data-testid="member-save-btn">{busy ? "Adding…" : "Add member"}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
