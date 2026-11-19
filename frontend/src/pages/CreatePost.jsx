import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { SafetyBanner } from "@/components/Bits";
import { LocationFields } from "@/components/LocationFields";
import { MediaUploader } from "@/components/MediaUploader";
import { RichEditor } from "@/components/RichText";
import { useAuth } from "@/context/AuthContext";
import { api, errMsg } from "@/lib/api";
import { ALERT_TYPES, PET_CARE, RESCUE, SAFETY_CATS } from "@/lib/constants";

function Choice({ options, value, onChange, testid, cols = "grid-cols-2" }) {
  return (
    <div className={`grid ${cols} gap-2`}>
      {Object.entries(options).map(([k, v]) => (
        <button key={k} type="button" onClick={() => onChange(k)} data-testid={`${testid}-${k}`}
          className={`min-h-11 px-3 py-2 rounded-xl border text-sm font-semibold text-left transition-colors ${value === k ? "border-brand bg-brand-soft text-brand" : "border-line bg-surface text-ink2 hover:border-line-strong"}`}>
          {v}
        </button>
      ))}
    </div>
  );
}

function Section({ title, children }) {
  return <section className="space-y-3 rounded-2xl bg-surface border border-line p-4"><h2 className="font-bold text-ink">{title}</h2>{children}</section>;
}

export default function CreatePost() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [kind, setKind] = useState("alert");
  const [f, setF] = useState({
    title: "", description: "", alert_type: "lost", category: "", urgency: "normal",
    city: user.city || "", neighborhood: user.neighborhood || "", pincode: user.pincode || "",
    show_contact: user.contact_visibility !== "hidden", preferred_time: "", duration: "", behavior_notes: "", reward_amount: "",
  });
  const [animal, setAnimal] = useState({ species: "", name: "", breed: "", age: "", color: "", gender: "" });
  const [media, setMedia] = useState({ photos: [], video_file: null, video_link: "" });
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e?.target ? e.target.value : e });

  const submit = async (e) => {
    e.preventDefault();
    if (kind === "task" && !f.category) { toast.error("Choose a task category"); return; }
    setBusy(true);
    try {
      const body = { ...f, ...media, kind, animal, reward_amount: Number(f.reward_amount) || 0 };
      const { data } = await api.post("/posts", body);
      qc.invalidateQueries({ queryKey: ["posts"] });
      toast.success("Posted! Your neighbourhood can see it now.");
      navigate(`/p/${data.post_id}`);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="max-w-2xl mx-auto space-y-4" data-testid="create-post-form">
      <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-ink">Create a post</h1>
      <Choice options={{ alert: "Lost / Found / Foster Alert", task: "Care or Rescue Task" }} value={kind} onChange={setKind} testid="post-kind" />

      <Section title={kind === "alert" ? "Alert type" : "Task category"}>
        {kind === "alert" ? (
          <Choice options={ALERT_TYPES} value={f.alert_type} onChange={set("alert_type")} testid="alert-type" cols="grid-cols-3" />
        ) : (
          <>
            <p className="text-xs font-bold uppercase tracking-wider text-ink3">Pet Care</p>
            <Choice options={PET_CARE} value={f.category} onChange={set("category")} testid="task-category" />
            <p className="text-xs font-bold uppercase tracking-wider text-ink3 pt-1">Rescue & Specialist</p>
            <Choice options={RESCUE} value={f.category} onChange={set("category")} testid="task-category" />
            {SAFETY_CATS.includes(f.category) && <SafetyBanner />}
          </>
        )}
      </Section>

      <Section title="Details">
        <div className="space-y-1.5"><Label>Title</Label><Input value={f.title} onChange={set("title")} required placeholder={kind === "alert" ? "e.g. Lost: brown indie dog near Carter Road" : "e.g. Injured kite stuck on terrace"} data-testid="post-title-input" /></div>
        <div className="space-y-1.5"><Label>Description</Label><RichEditor value={f.description} onChange={set("description")} placeholder="Describe the animal, the situation and what help you need…" testid="post-description" /></div>
        <div className="grid grid-cols-2 gap-3">
          {[["species", "Animal (dog, cat, bird…)"], ["name", "Name (if known)"], ["breed", "Breed / type"], ["age", "Age / size"], ["color", "Colour / markings"], ["gender", "Gender"]].map(([k, l]) => (
            <div key={k} className="space-y-1.5"><Label className="text-xs">{l}</Label><Input value={animal[k]} onChange={(e) => setAnimal({ ...animal, [k]: e.target.value })} data-testid={`animal-${k}-input`} /></div>
          ))}
        </div>
        {kind === "task" && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label className="text-xs">Preferred date / time</Label><Input value={f.preferred_time} onChange={set("preferred_time")} placeholder="e.g. Sat 10 AM" data-testid="task-time-input" /></div>
              <div className="space-y-1.5"><Label className="text-xs">Duration</Label><Input value={f.duration} onChange={set("duration")} placeholder="e.g. 3 nights" data-testid="task-duration-input" /></div>
            </div>
            <div className="space-y-1.5"><Label className="text-xs">Animal background / behaviour notes</Label><Textarea rows={3} value={f.behavior_notes} onChange={set("behavior_notes")} placeholder="Temperament, health, triggers, feeding…" data-testid="task-behavior-input" /></div>
            <div className="space-y-1.5"><Label className="text-xs">Reward / payout offered (₹, optional)</Label><Input type="number" min="0" inputMode="numeric" value={f.reward_amount} onChange={set("reward_amount")} placeholder="0" data-testid="task-reward-input" /></div>
          </>
        )}
      </Section>

      <Section title="Photos & video">
        <MediaUploader value={media} onChange={setMedia} onBusy={setUploading} testid="post-media" />
      </Section>

      <Section title="Location & urgency">
        <LocationFields value={f} onChange={(v) => setF({ ...f, ...v })} testid="post-location" />
        <Choice options={{ normal: "Normal", urgent: "Urgent" }} value={f.urgency} onChange={set("urgency")} testid="post-urgency" />
      </Section>

      <label className="flex items-center justify-between gap-4 rounded-2xl bg-surface border border-line p-4 cursor-pointer">
        <span>
          <span className="block font-bold text-ink">Show my contact details on this {kind === "alert" ? "alert" : "task"}</span>
          <span className="text-sm text-ink2">{user.phone ? "When off, people reach you through in-app messages only." : "Add a phone number in your profile to enable calls / WhatsApp."}</span>
        </span>
        <Switch checked={f.show_contact} onCheckedChange={set("show_contact")} data-testid="post-show-contact-toggle" />
      </label>

      <Button type="submit" disabled={busy || uploading} className="w-full h-12 rounded-full text-base font-bold" data-testid="post-submit-btn">
        {busy ? "Posting…" : uploading ? "Waiting for upload…" : "Publish post"}
      </Button>
    </form>
  );
}
