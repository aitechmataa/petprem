import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Plus, Search, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, Chip, EmptyState, SampleTag, StatusChip, UserLine } from "@/components/Bits";
import { ChipTabs } from "@/components/FeedPage";
import { SubmissionCard } from "@/components/Submission";
import { ListingCard, ListingDialog } from "@/pages/Directory";
import { MasterDataTab } from "@/pages/admin/MasterData";
import { AddMemberDialog } from "@/pages/admin/AddMember";
import { useAuth } from "@/context/AuthContext";
import { api, errMsg } from "@/lib/api";
import { areaText, CATEGORIES, inr, postLabel, ROLES, SPECIALTY_SUGGESTIONS } from "@/lib/constants";

const useList = (key, url, params) => useQuery({ queryKey: [key, params], queryFn: () => api.get(url, { params }).then((r) => r.data) });

function HelperLine({ s }) {
  return (
    <div className="flex items-center gap-2.5 text-sm">
      <Avatar user={s.helper} size={32} />
      <div className="min-w-0">
        <UserLine user={s.helper} extra={<span className="text-ink3">· {ROLES[s.helper?.role]}</span>} />
        <p className="text-xs text-ink3">{s.helper?.phone ? `UPI / phone: +91 ${s.helper.phone}` : "No phone on profile"}</p>
      </div>
    </div>
  );
}

function ReviewItem({ s, onDone }) {
  const [amount, setAmount] = useState(String(s.payout_amount || 0));
  const [reason, setReason] = useState("");
  const [rejecting, setRejecting] = useState(false);
  const act = async (path, body) => {
    try { await api.post(`/admin/submissions/${s.submission_id}/${path}`, body); toast.success(path === "approve" ? "Approved" : "Rejected"); onDone(); } catch (e) { toast.error(errMsg(e)); }
  };
  return (
    <div className="rounded-2xl border border-line bg-canvas p-4 space-y-3" data-testid={`review-item-${s.submission_id}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link to={`/p/${s.task_id}`} className="font-bold text-ink hover:text-brand">{s.task_title}</Link>
        <div className="flex gap-1.5"><Chip tone="brand">{CATEGORIES[s.task_category]}</Chip>{s.is_sample && <SampleTag />}</div>
      </div>
      <HelperLine s={s} />
      <SubmissionCard sub={s} admin />
      <div className="flex flex-wrap items-end gap-2">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-ink2">Confirm payout (₹)</p>
          <Input type="number" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} className="w-32 h-10 bg-surface" data-testid={`review-amount-${s.submission_id}`} />
        </div>
        <Button onClick={() => act("approve", { payout_amount: Number(amount) || 0 })} className="rounded-full h-10 bg-palm hover:bg-palm/90" data-testid={`review-approve-${s.submission_id}`}>
          <CheckCircle2 className="w-4 h-4 mr-1.5" />Approve & confirm {inr(Number(amount) || 0)}
        </Button>
        <Button variant="outline" onClick={() => setRejecting(!rejecting)} className="rounded-full h-10 text-urgent" data-testid={`review-reject-toggle-${s.submission_id}`}>Reject</Button>
      </div>
      {rejecting && (
        <div className="space-y-2">
          <Textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason for rejection (shown to helper)" className="bg-surface" data-testid={`review-reason-${s.submission_id}`} />
          <Button variant="destructive" disabled={reason.trim().length < 3} onClick={() => act("reject", { reason })} className="rounded-full" data-testid={`review-reject-confirm-${s.submission_id}`}>Confirm rejection</Button>
        </div>
      )}
    </div>
  );
}

function ReviewTab({ reload }) {
  const { data = [], refetch } = useList("adm-subs", "/admin/submissions", { status: "pending" });
  const done = () => { refetch(); reload(); };
  return data.length === 0 ? <EmptyState title="Review queue is clear" text="New proof videos and session summaries will appear here." testid="review-empty" />
    : <div className="space-y-4">{data.map((s) => <ReviewItem key={s.submission_id} s={s} onDone={done} />)}</div>;
}

function PayoutRow({ s, onDone }) {
  const [ref, setRef] = useState("");
  const pay = async () => {
    try { await api.post(`/admin/submissions/${s.submission_id}/paid`, { reference: ref }); toast.success("Marked as paid"); onDone(); } catch (e) { toast.error(errMsg(e)); }
  };
  return (
    <div className="rounded-2xl border border-line bg-canvas p-4 space-y-3" data-testid={`payout-${s.submission_id}`}>
      <div className="flex justify-between gap-3">
        <div className="min-w-0"><Link to={`/p/${s.task_id}`} className="font-bold text-ink truncate block">{s.task_title}</Link><p className="text-xs text-ink3">{s.task_city}</p></div>
        <p className="text-xl font-extrabold tnum text-ink shrink-0">{inr(s.payout_amount)}</p>
      </div>
      <HelperLine s={s} />
      {s.payout_status === "payable" ? (
        <div className="flex gap-2">
          <Input value={ref} onChange={(e) => setRef(e.target.value)} placeholder="UPI / transaction ref (optional)" className="h-10 bg-surface mono text-sm" data-testid={`payout-ref-${s.submission_id}`} />
          <Button onClick={pay} className="rounded-full h-10 shrink-0" data-testid={`payout-mark-paid-${s.submission_id}`}>Mark Paid</Button>
        </div>
      ) : (
        <Chip tone="ok">Paid{s.payout_ref && <> · <span className="mono">{s.payout_ref}</span></>}</Chip>
      )}
    </div>
  );
}

function PayoutsTab({ reload }) {
  const [view, setView] = useState("payable");
  const { data = [], refetch } = useList("adm-payouts", "/admin/submissions", { status: "approved", payout_status: view });
  return (
    <div className="space-y-4">
      <ChipTabs options={[{ value: "payable", label: "Approved / Payable" }, { value: "paid", label: "Paid" }]} value={view} onChange={setView} testid="payout-tabs" />
      <p className="text-xs text-ink2">Payouts are sent outside the app (e.g. UPI). Mark them paid here once sent.</p>
      {data.length === 0 ? <EmptyState title="Nothing here" testid="payouts-empty" /> : data.map((s) => <PayoutRow key={s.submission_id} s={s} onDone={() => { refetch(); reload(); }} />)}
    </div>
  );
}

function TagEditor({ tags, onSave, testid }) {
  const [v, setV] = useState("");
  const add = (t) => { if (t.trim() && !tags.includes(t.trim())) onSave([...tags, t.trim()]); setV(""); };
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {tags.map((t) => (
          <Chip key={t} tone="palm">{t}<button type="button" onClick={() => onSave(tags.filter((x) => x !== t))} aria-label="Remove tag"><X className="w-3 h-3" /></button></Chip>
        ))}
      </div>
      <div className="flex gap-1.5 flex-wrap">
        {SPECIALTY_SUGGESTIONS.filter((s) => !tags.includes(s)).map((s) => (
          <button key={s} type="button" onClick={() => add(s)} className="text-xs rounded-full border border-dashed border-line-strong px-2 py-0.5 text-ink2"><Plus className="w-3 h-3 inline" /> {s}</button>
        ))}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); add(v); }} className="flex gap-2">
        <Input value={v} onChange={(e) => setV(e.target.value)} placeholder="Custom specialty tag" className="h-9 bg-surface text-sm" data-testid={`${testid}-input`} />
        <Button type="submit" size="sm" variant="outline" className="rounded-full" data-testid={`${testid}-add`}>Add</Button>
      </form>
    </div>
  );
}

function UsersTab() {
  const { user: me } = useAuth();
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const { data = [], refetch } = useList("adm-users", "/admin/users", { q });
  const patch = async (u, body) => {
    try { await api.patch(`/admin/users/${u.user_id}`, body); refetch(); } catch (e) { toast.error(errMsg(e)); }
  };
  return (
    <div className="space-y-4">
      {me.is_admin && (
        <Button onClick={() => setAdding(true)} className="rounded-full" data-testid="admin-add-member-btn"><Plus className="w-4 h-4 mr-1" />Add member (rescuer, helper, parent)</Button>
      )}
      <AddMemberDialog open={adding} onOpenChange={setAdding} onSaved={refetch} />
      <div className="relative"><Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-ink3" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email or city" className="pl-9 h-10 bg-surface" data-testid="admin-users-search" /></div>
      {data.map((u) => (
        <div key={u.user_id} className="rounded-2xl border border-line bg-canvas p-4 space-y-3" data-testid={`admin-user-${u.user_id}`}>
          <div className="flex items-center gap-3">
            <Avatar user={u} size={40} />
            <div className="min-w-0 flex-1">
              <UserLine user={u} extra={u.is_sample ? <SampleTag /> : null} />
              <p className="text-xs text-ink3 truncate">{u.email} · {ROLES[u.role] || "Profile incomplete"} · {u.city || "—"} · {u.helps_completed || 0} helps</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold">
            <label className="flex items-center gap-2">Verified<Switch checked={!!u.is_verified} onCheckedChange={(v) => patch(u, { is_verified: v })} data-testid={`admin-verify-${u.user_id}`} /></label>
            {me.is_admin && !u.is_admin && (
              <label className="flex items-center gap-2">Moderator<Switch checked={!!u.is_moderator} onCheckedChange={(v) => patch(u, { is_moderator: v })} data-testid={`admin-moderator-${u.user_id}`} /></label>
            )}
          </div>
          <TagEditor tags={u.specialty_tags || []} onSave={(t) => patch(u, { specialty_tags: t })} testid={`admin-tags-${u.user_id}`} />
        </div>
      ))}
    </div>
  );
}

function PostsTab() {
  const [kind, setKind] = useState("");
  const [q, setQ] = useState("");
  const { data = [], refetch } = useList("adm-posts", "/admin/posts", { kind, q });
  const navigate = useNavigate();
  const patch = async (p, body) => {
    try { await api.patch(`/admin/posts/${p.post_id}`, body); refetch(); } catch (e) { toast.error(errMsg(e)); }
  };
  return (
    <div className="space-y-4">
      <Button onClick={() => navigate("/post")} className="rounded-full" data-testid="admin-create-post-btn"><Plus className="w-4 h-4 mr-1" />Create alert or task</Button>
      <ChipTabs options={[{ value: "", label: "All" }, { value: "alert", label: "Alerts" }, { value: "task", label: "Tasks" }]} value={kind} onChange={setKind} testid="admin-posts-tabs" />
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search titles" className="h-10 bg-surface" data-testid="admin-posts-search" />
      {data.map((p) => (
        <div key={p.post_id} className={`rounded-2xl border border-line bg-canvas p-4 space-y-2 ${p.is_removed ? "opacity-60" : ""}`} data-testid={`admin-post-${p.post_id}`}>
          <div className="flex flex-wrap gap-1.5"><Chip tone="brand">{postLabel(p)}</Chip><StatusChip status={p.status} />{p.is_sample && <SampleTag />}{p.is_removed && <Chip tone="urgent">Removed</Chip>}</div>
          <Link to={`/p/${p.post_id}`} className="font-bold text-ink block">{p.title}</Link>
          <p className="text-xs text-ink3">{p.author?.name} · {areaText(p)}, {p.city}</p>
          <div className="flex gap-6 text-sm font-semibold">
            <label className="flex items-center gap-2">Featured<Switch checked={!!p.is_featured} onCheckedChange={(v) => patch(p, { is_featured: v })} data-testid={`admin-feature-${p.post_id}`} /></label>
            <label className="flex items-center gap-2">Removed<Switch checked={!!p.is_removed} onCheckedChange={(v) => patch(p, { is_removed: v })} data-testid={`admin-remove-${p.post_id}`} /></label>
          </div>
        </div>
      ))}
    </div>
  );
}

function DirectoryTab() {
  const qc = useQueryClient();
  const [dlg, setDlg] = useState(null);
  const { data = [], refetch } = useList("directory", "/directory", {});
  const del = async (d) => {
    try { await api.delete(`/directory/${d.listing_id}`); toast.success("Listing removed"); refetch(); qc.invalidateQueries({ queryKey: ["directory"] }); } catch (e) { toast.error(errMsg(e)); }
  };
  return (
    <div className="space-y-4">
      <Button onClick={() => setDlg({})} className="rounded-full" data-testid="admin-add-listing-btn"><Plus className="w-4 h-4 mr-1" />Add listing</Button>
      <div className="grid sm:grid-cols-2 gap-3">{data.map((d) => <ListingCard key={d.listing_id} d={d} onEdit={() => setDlg(d)} onDelete={() => del(d)} />)}</div>
      {dlg && <ListingDialog open onOpenChange={(o) => !o && setDlg(null)} initial={dlg.listing_id ? dlg : null} onSaved={refetch} />}
    </div>
  );
}

const TABS = [
  { value: "review", label: "Review Queue" },
  { value: "payouts", label: "Payouts" },
  { value: "users", label: "Users" },
  { value: "posts", label: "Posts & Tasks" },
  { value: "directory", label: "Directory" },
  { value: "master", label: "Master Data", adminOnly: true },
];

export default function Admin() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const tabs = TABS.filter((t) => !t.adminOnly || user.is_admin);
  const tab = tabs.some((t) => t.value === params.get("tab")) ? params.get("tab") : "review";
  const { data: stats, refetch } = useQuery({ queryKey: ["adm-stats"], queryFn: () => api.get("/admin/stats").then((r) => r.data) });
  const setTab = (t) => setParams({ tab: t }, { replace: true });
  const tiles = [["Pending reviews", stats?.pending_reviews ?? "–", "stat-pending"], ["Payable", stats ? inr(stats.payable_total) : "–", "stat-payable"], ["Members", stats?.users ?? "–", "stat-users"], ["Live posts", stats?.posts ?? "–", "stat-posts"]];
  return (
    <div className="max-w-4xl mx-auto space-y-5" data-testid="admin-page">
      <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-ink">Admin / Moderator</h1>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        {tiles.map(([l, v, id]) => (
          <div key={l} className="rounded-xl bg-surface border border-line p-3"><p className="text-xs font-semibold text-ink2">{l}</p><p className="text-xl font-extrabold tnum text-ink" data-testid={id}>{v}</p></div>
        ))}
      </div>
      <ChipTabs options={tabs} value={tab} onChange={setTab} testid="admin-tabs" />
      <div className="rounded-2xl bg-surface border border-line p-4">
        {tab === "review" && <ReviewTab reload={refetch} />}
        {tab === "payouts" && <PayoutsTab reload={refetch} />}
        {tab === "users" && <UsersTab />}
        {tab === "posts" && <PostsTab />}
        {tab === "directory" && <DirectoryTab />}
        {tab === "master" && user.is_admin && <MasterDataTab />}
      </div>
    </div>
  );
}
