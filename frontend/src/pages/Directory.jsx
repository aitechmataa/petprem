import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MapPin, Pencil, Phone, Plus, Stethoscope, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Chip, EmptyState, FeaturedChip, SampleTag, VerifiedBadge } from "@/components/Bits";
import { AreaInput, ChipTabs } from "@/components/FeedPage";
import { LocationFields } from "@/components/LocationFields";
import { useAuth } from "@/context/AuthContext";
import { api, errMsg } from "@/lib/api";
import { areaText, DIR_CATEGORIES, DIR_LABELS } from "@/lib/constants";

const BLANK = { name: "", category: "vet", city: "", neighborhood: "", pincode: "", phone: "", address: "", is_verified: false, is_featured: false };

export function ListingDialog({ open, onOpenChange, initial, onSaved }) {
  const [f, setF] = useState(initial || BLANK);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      if (initial?.listing_id) await api.put(`/directory/${initial.listing_id}`, f);
      else await api.post("/directory", f);
      toast.success("Listing saved");
      onOpenChange(false);
      onSaved();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg rounded-2xl max-h-[90vh] overflow-y-auto" data-testid="listing-dialog">
        <DialogHeader><DialogTitle>{initial?.listing_id ? "Edit listing" : "Add listing"}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5"><Label>Name</Label><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} data-testid="listing-name-input" /></div>
          <div className="grid grid-cols-2 gap-2">
            {Object.entries(DIR_CATEGORIES).map(([k, v]) => (
              <button key={k} type="button" onClick={() => setF({ ...f, category: k })} data-testid={`listing-category-${k}`}
                className={`h-10 rounded-xl border text-sm font-semibold ${f.category === k ? "border-brand bg-brand-soft text-brand" : "border-line text-ink2"}`}>{v}</button>
            ))}
          </div>
          <LocationFields value={f} onChange={(v) => setF({ ...f, ...v })} testid="listing-location" />
          <div className="space-y-1.5"><Label>Phone</Label><Input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} data-testid="listing-phone-input" /></div>
          <div className="space-y-1.5"><Label>Address</Label><Input value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} data-testid="listing-address-input" /></div>
          <label className="flex items-center justify-between text-sm font-semibold">Verified<Switch checked={f.is_verified} onCheckedChange={(v) => setF({ ...f, is_verified: v })} data-testid="listing-verified-toggle" /></label>
          <label className="flex items-center justify-between text-sm font-semibold">Featured<Switch checked={f.is_featured} onCheckedChange={(v) => setF({ ...f, is_featured: v })} data-testid="listing-featured-toggle" /></label>
          <Button onClick={save} disabled={busy} className="w-full rounded-full h-11" data-testid="listing-save-btn">{busy ? "Saving…" : "Save listing"}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function ListingCard({ d, onEdit, onDelete }) {
  return (
    <div className="rounded-2xl bg-surface border border-line p-4 space-y-2.5 fade-up" data-testid={`listing-${d.listing_id}`}>
      <div className="flex flex-wrap gap-1.5">
        <Chip tone={d.category === "emergency_vet" ? "urgent" : "palm"}>{DIR_LABELS[d.category]}</Chip>
        {d.is_featured && <FeaturedChip />}
        {d.is_sample && <SampleTag />}
      </div>
      <p className="font-bold text-ink flex items-center gap-1.5">{d.name}{d.is_verified && <VerifiedBadge />}</p>
      <p className="text-sm text-ink2 flex items-center gap-1"><MapPin className="w-3.5 h-3.5" />{areaText(d)}, {d.city}</p>
      <div className="flex gap-2 pt-1">
        {d.phone && (
          <a href={`tel:+91${d.phone}`} className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-brand text-white text-sm font-semibold" data-testid={`listing-call-${d.listing_id}`}>
            <Phone className="w-3.5 h-3.5" />Call
          </a>
        )}
        {onEdit && <Button size="sm" variant="outline" className="rounded-full" onClick={onEdit} data-testid={`listing-edit-${d.listing_id}`}><Pencil className="w-3.5 h-3.5" /></Button>}
        {onDelete && <Button size="sm" variant="outline" className="rounded-full text-urgent" onClick={onDelete} data-testid={`listing-delete-${d.listing_id}`}><Trash2 className="w-3.5 h-3.5" /></Button>}
      </div>
    </div>
  );
}

export default function Directory() {
  const { user, city } = useAuth();
  const qc = useQueryClient();
  const [category, setCategory] = useState("");
  const [area, setArea] = useState("");
  const [dlg, setDlg] = useState(null);
  const params = { city, category, area };
  const { data = [] } = useQuery({ queryKey: ["directory", params], queryFn: () => api.get("/directory", { params }).then((r) => r.data) });
  const reload = () => qc.invalidateQueries({ queryKey: ["directory"] });
  return (
    <div className="max-w-4xl mx-auto space-y-4" data-testid="directory-page">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-ink">Local Vets, Groomers & Boarding</h1>
          <p className="text-sm text-ink2 mt-1">{city || "All cities"} · call ahead to confirm timings</p>
        </div>
        {user?.is_staff && <Button onClick={() => setDlg({})} className="rounded-full shrink-0" data-testid="add-listing-btn"><Plus className="w-4 h-4 mr-1" />Add</Button>}
      </div>
      <ChipTabs options={[{ value: "", label: "All" }, ...Object.entries(DIR_CATEGORIES).map(([value, label]) => ({ value, label }))]} value={category} onChange={setCategory} testid="directory-tabs" />
      <AreaInput value={area} onChange={setArea} testid="directory-area-filter" />
      {data.length === 0 ? <EmptyState icon={Stethoscope} title="No listings here yet" text="Try another city or category." testid="directory-empty" /> : (
        <div className="grid sm:grid-cols-2 gap-4">
          {data.map((d) => <ListingCard key={d.listing_id} d={d} onEdit={user?.is_staff ? () => setDlg(d) : null} />)}
        </div>
      )}
      {dlg && <ListingDialog open onOpenChange={(o) => !o && setDlg(null)} initial={dlg.listing_id ? dlg : null} onSaved={reload} />}
    </div>
  );
}
