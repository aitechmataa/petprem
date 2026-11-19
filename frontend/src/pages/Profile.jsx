import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { LogOut, MapPin, MessageCircle, Pencil, Shield, Stethoscope, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, Chip, EmptyState, VerifiedBadge } from "@/components/Bits";
import { ChipTabs } from "@/components/FeedPage";
import { PostCard } from "@/components/PostCard";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";
import { areaText, CATEGORIES, formatDate, inr, ROLES, VISIBILITY } from "@/lib/constants";

function Earnings() {
  const { data } = useQuery({ queryKey: ["earnings"], queryFn: () => api.get("/users/me/earnings").then((r) => r.data) });
  const s = data?.summary || { pending: 0, payable: 0, paid: 0 };
  const tiles = [["Pending Approval", s.pending, "bg-info-soft", "earn-pending"], ["Approved / Payable", s.payable, "bg-warn-soft", "earn-payable"], ["Paid", s.paid, "bg-okc-soft", "earn-paid"]];
  return (
    <section className="rounded-2xl bg-surface border border-line p-4 space-y-4" data-testid="earnings-card">
      <h2 className="font-bold text-ink flex items-center gap-2"><Wallet className="w-5 h-5 text-brand" />Rescue Video Earnings</h2>
      <div className="grid grid-cols-3 gap-2">
        {tiles.map(([l, v, tone, id]) => (
          <div key={l} className={`rounded-xl p-3 ${tone}`}>
            <p className="text-[11px] font-semibold text-ink2 leading-tight">{l}</p>
            <p className="text-lg md:text-xl font-extrabold text-ink tnum mt-1" data-testid={id}>{inr(v)}</p>
          </div>
        ))}
      </div>
      {data?.ledger?.length ? (
        <ul className="divide-y divide-line" data-testid="earnings-ledger">
          {data.ledger.map((x) => (
            <li key={x.submission_id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
              <Link to={`/p/${x.task_id}`} className="min-w-0">
                <p className="font-semibold text-ink truncate">{x.task_title}</p>
                <p className="text-xs text-ink3">{CATEGORIES[x.task_category]} · {formatDate(x.created_at)}{x.payout_ref && <> · <span className="mono">{x.payout_ref}</span></>}</p>
              </Link>
              <div className="text-right shrink-0">
                <p className="font-bold tnum">{inr(x.payout_amount)}</p>
                <p className="text-[11px] text-ink3">{x.status === "pending" ? "Pending review" : x.status === "rejected" ? "Rejected" : x.payout_status === "paid" ? "Paid" : x.payout_status === "payable" ? "Payable" : "Approved"}</p>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-ink2">No rescue payouts yet. Claim a rescue task, upload proof, and approved amounts appear here.</p>
      )}
    </section>
  );
}

function MyPosts() {
  const [tab, setTab] = useState("mine");
  const params = tab === "mine" ? { author: "me" } : { claimed_by: "me" };
  const { data = [] } = useQuery({ queryKey: ["posts", params], queryFn: () => api.get("/posts", { params }).then((r) => r.data) });
  return (
    <section className="space-y-3">
      <ChipTabs options={[{ value: "mine", label: "My posts" }, { value: "claimed", label: "Tasks I claimed" }]} value={tab} onChange={setTab} testid="profile-posts-tabs" />
      {data.length === 0 ? <EmptyState title="Nothing yet" text={tab === "mine" ? "Your alerts and tasks will show here." : "Tasks you claim will show here."} testid="profile-posts-empty" />
        : <div className="grid sm:grid-cols-2 gap-4">{data.map((p) => <PostCard key={p.post_id} post={p} />)}</div>}
    </section>
  );
}

export function ProfileHeader({ u, children }) {
  return (
    <section className="rounded-2xl bg-surface border border-line p-5 space-y-4">
      <div className="flex items-start gap-4">
        <Avatar user={u} size={64} />
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-extrabold text-ink flex items-center gap-1.5" data-testid="profile-name">{u.name}{u.is_verified && <VerifiedBadge className="w-5 h-5" />}</h1>
          <div className="flex flex-wrap gap-1.5 mt-1.5">
            <Chip tone="brand" data-testid="profile-role">{ROLES[u.role] || "Member"}</Chip>
            {u.is_verified && <Chip tone="palm" data-testid="profile-verified">Verified</Chip>}
            {u.is_admin && <Chip tone="info">Admin</Chip>}
            {u.is_moderator && <Chip tone="info">Moderator</Chip>}
          </div>
          <p className="text-sm text-ink2 mt-2 flex items-center gap-1"><MapPin className="w-3.5 h-3.5" />{areaText(u)}{u.city ? `, ${u.city}` : ""}</p>
        </div>
      </div>
      {u.specialty_tags?.length > 0 && (
        <div className="flex flex-wrap gap-1.5" data-testid="profile-tags">{u.specialty_tags.map((t) => <Chip key={t} tone="palm">{t}</Chip>)}</div>
      )}
      {u.bio && <p className="text-sm text-ink2">{u.bio}</p>}
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl bg-subtle p-3"><p className="text-2xl font-extrabold tnum text-ink" data-testid="helps-completed">{u.helps_completed || 0}</p><p className="text-xs font-semibold text-ink2">Helps Completed</p></div>
        {children}
      </div>
    </section>
  );
}

export default function Profile() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const vis = VISIBILITY.find((v) => v.value === user.contact_visibility);
  const link = "flex items-center gap-3 rounded-xl bg-surface border border-line px-4 h-12 text-sm font-semibold text-ink hover:border-line-strong";
  return (
    <div className="max-w-5xl mx-auto grid md:grid-cols-[360px_minmax(0,1fr)] gap-6" data-testid="profile-page">
      <div className="space-y-4">
        <ProfileHeader u={user}>
          <div className="rounded-xl bg-subtle p-3"><p className="text-sm font-bold text-ink truncate">{user.phone ? `+91 ${user.phone}` : "No phone"}</p><p className="text-xs font-semibold text-ink2">Contact number</p></div>
        </ProfileHeader>
        <section className="rounded-2xl bg-palm-soft p-4 text-sm" data-testid="privacy-card">
          <p className="font-bold text-ink">Contact privacy</p>
          <p className="text-ink mt-1 font-semibold">{vis?.label}</p>
          <p className="text-ink2 text-xs mt-0.5">{vis?.hint}</p>
        </section>
        <div className="grid gap-2">
          <Link to="/onboarding" className={link} data-testid="edit-profile-link"><Pencil className="w-4 h-4 text-brand" />Edit profile & privacy</Link>
          <Link to="/messages" className={link} data-testid="profile-messages-link"><MessageCircle className="w-4 h-4 text-brand" />Messages</Link>
          <Link to="/directory" className={link} data-testid="profile-directory-link"><Stethoscope className="w-4 h-4 text-palm" />Vets, Groomers & Boarding</Link>
          {user.is_staff && <Link to="/admin" className={link} data-testid="profile-admin-link"><Shield className="w-4 h-4 text-info" />Admin / Moderator panel</Link>}
          <Button variant="ghost" onClick={async () => { await signOut(); navigate("/"); }} className="justify-start h-12 rounded-xl text-urgent" data-testid="logout-btn"><LogOut className="w-4 h-4 mr-3" />Sign out</Button>
        </div>
      </div>
      <div className="space-y-6 min-w-0">
        {user.role !== "pet_parent" && <Earnings />}
        <MyPosts />
      </div>
    </div>
  );
}

