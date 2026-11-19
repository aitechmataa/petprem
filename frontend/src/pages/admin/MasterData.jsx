import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Chip } from "@/components/Bits";
import { ChipTabs } from "@/components/FeedPage";
import { api, errMsg } from "@/lib/api";

const SECTIONS = [
  { value: "task_category", label: "Task Categories", hint: "Categories people pick when posting a task. Group decides the Pet Care / Rescue tab; completion decides what the helper submits." },
  { value: "alert_type", label: "Alert Types", hint: "Types for the Lost / Found / Foster board." },
  { value: "city", label: "Cities & Areas", hint: "Cities shown in every city picker, plus known neighbourhoods and pin codes that are suggested while typing." },
  { value: "specialty_tag", label: "Specialty Tags", hint: "Tags admins can give to rescuers and helpers (e.g. Snake / Wildlife Trained)." },
  { value: "directory_category", label: "Directory Categories", hint: "Categories for the Vets, Groomers & Boarding directory." },
];
const GROUPS = { pet_care: "Pet Care", rescue: "Rescue & Specialist" };
const COMPLETIONS = { video: "Proof video + note", summary: "Structured session summary", note: "Completion note (media optional)" };

function Pick({ options, value, onChange, testid }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {Object.entries(options).map(([k, v]) => (
        <button key={k} type="button" onClick={() => onChange(k)} data-testid={`${testid}-${k}`}
          className={`h-9 px-3 rounded-full border text-xs font-semibold ${value === k ? "border-brand bg-brand-soft text-brand" : "border-line bg-surface text-ink2"}`}>{v}</button>
      ))}
    </div>
  );
}

function AreasEditor({ areas, onChange }) {
  const [n, setN] = useState("");
  const [p, setP] = useState("");
  const add = () => {
    if (!n.trim()) return;
    onChange([...areas, { name: n.trim(), pincode: p }]);
    setN(""); setP("");
  };
  return (
    <div className="space-y-2">
      <Label>Neighbourhoods & pin codes</Label>
      <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto">
        {areas.map((a, i) => (
          <Chip key={`${a.name}-${i}`} tone="palm">{a.name}{a.pincode && ` · ${a.pincode}`}
            <button type="button" onClick={() => onChange(areas.filter((_, j) => j !== i))} aria-label="Remove area"><X className="w-3 h-3" /></button>
          </Chip>
        ))}
        {!areas.length && <p className="text-xs text-ink3">No areas yet.</p>}
      </div>
      <div className="flex gap-2">
        <Input value={n} onChange={(e) => setN(e.target.value)} placeholder="Neighbourhood" className="h-9" data-testid="area-name-input" />
        <Input value={p} onChange={(e) => setP(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="Pin" className="h-9 w-24" inputMode="numeric" data-testid="area-pin-input" />
        <Button type="button" size="sm" variant="outline" onClick={add} className="rounded-full h-9" data-testid="area-add-btn">Add</Button>
      </div>
    </div>
  );
}

function ItemDialog({ type, item, onClose, onSaved }) {
  const [label, setLabel] = useState(item?.label || "");
  const [sort, setSort] = useState(String(item?.sort ?? 100));
  const [meta, setMeta] = useState(item?.meta || (type === "task_category" ? { group: "rescue", completion: "video", safety: false } : type === "city" ? { areas: [] } : {}));
  const [busy, setBusy] = useState(false);
  const lockedName = item && ["city", "specialty_tag"].includes(type);
  const save = async () => {
    setBusy(true);
    try {
      const body = { label, sort: Number(sort) || 0, meta };
      if (item) await api.put(`/admin/master/${item.item_id}`, body);
      else await api.post("/admin/master", { ...body, type });
      toast.success("Saved");
      onSaved();
      onClose();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg rounded-2xl max-h-[90vh] overflow-y-auto" data-testid="master-item-dialog">
        <DialogHeader>
          <DialogTitle>{item ? "Edit entry" : "Add entry"}</DialogTitle>
          <DialogDescription>{SECTIONS.find((s) => s.value === type)?.label}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5"><Label>Name</Label><Input value={label} disabled={lockedName} onChange={(e) => setLabel(e.target.value)} data-testid="master-label-input" />
            {lockedName && <p className="text-xs text-ink3">Names can't be changed once in use. Add a new one and switch this one off instead.</p>}</div>
          <div className="space-y-1.5"><Label>Display order</Label><Input type="number" value={sort} onChange={(e) => setSort(e.target.value)} className="w-28" data-testid="master-sort-input" /></div>
          {type === "task_category" && (
            <>
              <div className="space-y-1.5"><Label>Group</Label><Pick options={GROUPS} value={meta.group} onChange={(g) => setMeta({ ...meta, group: g })} testid="master-group" /></div>
              <div className="space-y-1.5"><Label>What the helper submits to complete</Label><Pick options={COMPLETIONS} value={meta.completion} onChange={(c) => setMeta({ ...meta, completion: c })} testid="master-completion" /></div>
              <label className="flex items-center justify-between text-sm font-semibold">Show safety banner & safety checkbox on claim
                <Switch checked={!!meta.safety} onCheckedChange={(v) => setMeta({ ...meta, safety: v })} data-testid="master-safety-toggle" /></label>
            </>
          )}
          {type === "city" && <AreasEditor areas={meta.areas || []} onChange={(areas) => setMeta({ ...meta, areas })} />}
          <Button onClick={save} disabled={busy || label.trim().length < 2} className="w-full rounded-full h-11" data-testid="master-save-btn">{busy ? "Saving…" : "Save"}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ItemRow({ d, type, onEdit, onToggle }) {
  return (
    <li className={`flex items-center gap-3 py-3 ${d.active ? "" : "opacity-60"}`} data-testid={`master-row-${d.key.replace(/[^a-zA-Z0-9]+/g, "-").toLowerCase()}`}>
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-ink truncate">{d.label}</p>
        <div className="flex flex-wrap gap-1.5 mt-1">
          {type === "task_category" && <><Chip tone={d.meta.group === "rescue" ? "brand" : "palm"}>{GROUPS[d.meta.group]}</Chip><Chip>{COMPLETIONS[d.meta.completion]}</Chip>{d.meta.safety && <Chip tone="warn">Safety banner</Chip>}</>}
          {type === "city" && <Chip tone="palm">{d.meta.areas?.length || 0} areas</Chip>}
          {!d.active && <Chip tone="urgent">Switched off</Chip>}
        </div>
      </div>
      <Switch checked={d.active} onCheckedChange={onToggle} aria-label="Active" data-testid={`master-active-${d.item_id}`} />
      <Button size="sm" variant="outline" className="rounded-full" onClick={onEdit} data-testid={`master-edit-${d.item_id}`}><Pencil className="w-3.5 h-3.5" /></Button>
    </li>
  );
}

export function MasterDataTab() {
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const section = params.get("section") || "task_category";
  const setSection = (s) => setParams({ tab: "master", section: s }, { replace: true });
  const [dlg, setDlg] = useState(null);
  const { data } = useQuery({ queryKey: ["master-admin"], queryFn: () => api.get("/master").then((r) => r.data) });
  const reload = () => { qc.invalidateQueries({ queryKey: ["master-admin"] }); qc.invalidateQueries({ queryKey: ["master"] }); };
  const toggle = async (d, active) => {
    try { await api.put(`/admin/master/${d.item_id}`, { active }); reload(); } catch (e) { toast.error(errMsg(e)); }
  };
  const meta = SECTIONS.find((s) => s.value === section);
  const list = data?.[section] || [];
  return (
    <div className="space-y-4" data-testid="master-data-tab">
      <ChipTabs options={SECTIONS} value={section} onChange={setSection} testid="master-sections" />
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm text-ink2">{meta.hint} Switching an entry off hides it from new posts; existing posts keep it.</p>
        <Button onClick={() => setDlg({ item: null })} className="rounded-full shrink-0" data-testid="master-add-btn"><Plus className="w-4 h-4 mr-1" />Add</Button>
      </div>
      <ul className="divide-y divide-line">
        {list.map((d) => <ItemRow key={d.item_id} d={d} type={section} onEdit={() => setDlg({ item: d })} onToggle={(v) => toggle(d, v)} />)}
      </ul>
      {dlg && <ItemDialog type={section} item={dlg.item} onClose={() => setDlg(null)} onSaved={reload} />}
    </div>
  );
}
