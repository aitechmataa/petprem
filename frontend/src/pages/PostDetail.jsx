import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CalendarClock, Hand, IndianRupee, MapPin, MessageCircle, PawPrint, Timer } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Avatar, Chip, FeaturedChip, FullLoader, SafetyBanner, SampleTag, StatusChip, UrgentChip, UserLine } from "@/components/Bits";
import { MediaGallery } from "@/components/Media";
import { RichText } from "@/components/RichText";
import { ContactBlock, MessageDialog } from "@/components/ContactBlock";
import { CommentThread } from "@/components/CommentThread";
import { SubmissionCard, SubmissionForm } from "@/components/Submission";
import { useAuth } from "@/context/AuthContext";
import { api, errMsg } from "@/lib/api";
import { areaText, formatDateTime, inr, postLabel, ROLES, SAFETY_CATS } from "@/lib/constants";

function Fact({ icon: Icon, label, value }) {
  if (!value) return null;
  return (
    <div className="flex gap-2.5 text-sm">
      <Icon className="w-4 h-4 text-ink3 mt-0.5 shrink-0" />
      <div><p className="text-xs text-ink3 font-semibold">{label}</p><p className="text-ink font-medium">{value}</p></div>
    </div>
  );
}

function ClaimDialog({ post, open, onOpenChange, onClaimed }) {
  const safety = SAFETY_CATS.includes(post.category);
  const [ack, setAck] = useState(!safety);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) setAck(!safety);
  }, [open, safety]);
  const claim = async () => {
    setBusy(true);
    try {
      await api.post(`/posts/${post.post_id}/claim`);
      toast.success("Task claimed — you're assigned!");
      onOpenChange(false);
      onClaimed();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md rounded-2xl" data-testid="claim-dialog">
        <DialogHeader>
          <DialogTitle>Claim this task?</DialogTitle>
          <DialogDescription>You'll be assigned and the poster will see you're on it. Coordinate through messages.</DialogDescription>
        </DialogHeader>
        {safety && (
          <>
            <SafetyBanner />
            <label className="flex items-start gap-2.5 text-sm text-ink cursor-pointer">
              <Checkbox checked={ack} onCheckedChange={(v) => setAck(!!v)} data-testid="claim-safety-checkbox" className="mt-0.5" />
              I'm trained / equipped for this rescue, or I'll bring in authorised help.
            </label>
          </>
        )}
        <Button onClick={claim} disabled={!ack || busy} className="rounded-full h-11 font-bold" data-testid="claim-confirm-btn">{busy ? "Claiming…" : "Confirm claim"}</Button>
      </DialogContent>
    </Dialog>
  );
}

function TaskActions({ post, reload }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [claimOpen, setClaimOpen] = useState(false);
  const [msgOpen, setMsgOpen] = useState(false);
  const canClaim = user && ["rescuer", "care_helper"].includes(user.role) && !post.is_mine;
  const release = async () => {
    try { await api.post(`/posts/${post.post_id}/release`); toast.success("Claim released"); reload(); } catch (e) { toast.error(errMsg(e)); }
  };
  return (
    <div className="space-y-3">
      {post.status === "open" && !post.is_mine && (
        canClaim ? (
          <Button onClick={() => setClaimOpen(true)} className="w-full h-12 rounded-full text-base font-bold" data-testid="claim-task-btn"><Hand className="w-5 h-5 mr-2" />Claim Task</Button>
        ) : user ? (
          <p className="text-sm text-ink2 rounded-xl bg-subtle p-3" data-testid="claim-role-note">Only Rescuers and Care Helpers can claim tasks. You can update your role in your profile.</p>
        ) : (
          <Button onClick={() => navigate("/login")} className="w-full h-12 rounded-full font-bold" data-testid="claim-signin-btn">Sign in to claim</Button>
        )
      )}
      {post.claimer && (
        <div className="rounded-2xl border border-line bg-surface p-3.5 flex items-center gap-3" data-testid="claimer-card">
          <Avatar user={post.claimer} size={38} />
          <div className="flex-1 min-w-0 text-sm">
            <p className="text-xs text-ink3 font-semibold">Assigned helper</p>
            <Link to={`/u/${post.claimer.user_id}`}><UserLine user={post.claimer} /></Link>
          </div>
          {post.is_mine && <Button size="sm" variant="outline" className="rounded-full" onClick={() => setMsgOpen(true)} data-testid="message-helper-btn"><MessageCircle className="w-4 h-4" /></Button>}
        </div>
      )}
      {post.status === "claimed" && (post.is_mine || post.is_claimer) && (
        <Button variant="ghost" onClick={release} className="w-full rounded-full text-ink2" data-testid="release-claim-btn">Release claim</Button>
      )}
      {post.status === "claimed" && post.is_claimer && <SubmissionForm post={post} onDone={reload} />}
      {post.submissions?.length > 0 && (
        <div className="space-y-3" data-testid="task-submissions">
          <p className="font-bold text-ink">Proof & review</p>
          {post.submissions.map((s) => <SubmissionCard key={s.submission_id} sub={s} />)}
        </div>
      )}
      <ClaimDialog post={post} open={claimOpen} onOpenChange={setClaimOpen} onClaimed={reload} />
      {post.claimer && <MessageDialog open={msgOpen} onOpenChange={setMsgOpen} postId={post.post_id} toUserId={post.claimer.user_id} title={post.title} />}
    </div>
  );
}

export default function PostDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: post, isLoading, refetch } = useQuery({ queryKey: ["post", id], queryFn: () => api.get(`/posts/${id}`).then((r) => r.data) });
  if (isLoading) return <FullLoader />;
  if (!post) return <p className="text-center py-20 text-ink2">Post not found.</p>;
  const reload = () => { refetch(); qc.invalidateQueries({ queryKey: ["posts"] }); };
  const toggleResolve = async () => {
    try { await api.post(`/posts/${post.post_id}/resolve`); reload(); } catch (e) { toast.error(errMsg(e)); }
  };
  const a = post.animal || {};
  const animal = [a.species, a.breed, a.age, a.color, a.gender].filter(Boolean).join(" · ");
  return (
    <div className="max-w-5xl mx-auto" data-testid="post-detail">
      <button onClick={() => navigate(-1)} className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-ink2 hover:text-ink" data-testid="back-btn"><ArrowLeft className="w-4 h-4" />Back</button>
      <div className="grid md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] gap-6">
        <div className="space-y-5">
          {(post.photos?.length > 0 || post.video_file || post.video_link) && (
            <div className="rounded-2xl overflow-hidden border border-line"><MediaGallery photos={post.photos} videoFile={post.video_file} videoLink={post.video_link} testid="detail-media" /></div>
          )}
          <div className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              <Chip tone="brand">{postLabel(post)}</Chip>
              <StatusChip status={post.status} testid="detail-status" />
              {post.urgency === "urgent" && <UrgentChip />}
              {post.is_featured && <FeaturedChip />}
              {post.is_sample && <SampleTag />}
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-ink" data-testid="detail-title">{post.title}</h1>
            <Link to={`/u/${post.author?.user_id}`} className="flex items-center gap-2.5 text-sm" data-testid="detail-author">
              <Avatar user={post.author} size={32} />
              <UserLine user={post.author} extra={<span className="text-ink3">· {ROLES[post.author?.role]} · {formatDateTime(post.created_at)}</span>} />
            </Link>
          </div>
          {post.kind === "task" && SAFETY_CATS.includes(post.category) && <SafetyBanner />}
          <RichText text={post.description} testid="detail-description" />
          <div className="grid grid-cols-2 gap-4 rounded-2xl bg-surface border border-line p-4">
            <Fact icon={MapPin} label="Area" value={`${areaText(post)}, ${post.city}`} />
            <Fact icon={PawPrint} label={a.name ? `Animal · ${a.name}` : "Animal"} value={animal} />
            <Fact icon={CalendarClock} label="Preferred time" value={post.preferred_time} />
            <Fact icon={Timer} label="Duration" value={post.duration} />
            {post.kind === "task" && <Fact icon={IndianRupee} label="Reward / payout offered" value={post.reward_amount > 0 ? inr(post.reward_amount) : "Volunteer"} />}
          </div>
          {post.behavior_notes && (
            <div className="rounded-2xl bg-palm-soft p-4 text-sm"><p className="font-bold text-ink">Background & behaviour</p><p className="text-ink2 mt-1 whitespace-pre-line">{post.behavior_notes}</p></div>
          )}
        </div>
        <div className="space-y-5">
          {post.kind === "alert" && post.is_mine && (
            <label className="flex items-center justify-between rounded-2xl border border-line bg-surface p-4 cursor-pointer" data-testid="resolve-toggle-row">
              <span><span className="block font-bold text-ink">Mark as resolved</span><span className="text-sm text-ink2">Pet found, reunited or fostered</span></span>
              <Switch checked={post.status === "resolved"} onCheckedChange={toggleResolve} data-testid="resolve-toggle" />
            </label>
          )}
          {post.kind === "task" && <TaskActions post={post} reload={reload} />}
          <ContactBlock post={post} />
          <CommentThread postId={post.post_id} isAlert={post.kind === "alert"} />
        </div>
      </div>
    </div>
  );
}
