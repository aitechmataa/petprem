import { useState } from "react";
import { CheckCircle2, Clock, Upload, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Chip } from "@/components/Bits";
import { VideoBlock } from "@/components/Media";
import { AttachmentUploader, MediaUploader } from "@/components/MediaUploader";
import { api, errMsg, mediaUrl } from "@/lib/api";
import { COMPLETION, formatDateTime, inr } from "@/lib/constants";

const SUMMARY_FIELDS = [
  ["observed_behavior", "Observed behaviour *"],
  ["emotional_state", "Emotional state"],
  ["concerns", "Likely concerns"],
  ["suggestions", "Suggestions / next steps *"],
  ["follow_up", "Follow-up advice"],
];

export function SubmissionForm({ post, onDone }) {
  const completion = COMPLETION[post.category] || (post.group === "rescue" ? "video" : "note");
  const isComm = completion === "summary";
  const [note, setNote] = useState("");
  const [media, setMedia] = useState({ photos: [], video_file: null, video_link: "" });
  const [summary, setSummary] = useState({ observed_behavior: "", emotional_state: "", concerns: "", suggestions: "", follow_up: "" });
  const [attachments, setAttachments] = useState([]);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);

  const submit = async () => {
    setBusy(true);
    try {
      await api.post(`/posts/${post.post_id}/submit`, isComm
        ? { note, summary, attachments }
        : { note, video_file: media.video_file, video_link: media.video_link, attachments: media.photos.map((p) => ({ path: p, kind: "image" })) });
      toast.success("Submitted for review");
      onDone();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border-2 border-info/30 bg-info-soft/50 p-4 space-y-4" data-testid="submission-form">
      <div>
        <p className="font-bold text-ink flex items-center gap-2"><Upload className="w-4 h-4 text-info" />{isComm ? "Submit session summary" : "Submit rescue proof"}</p>
        <p className="text-sm text-ink2 mt-0.5">{isComm ? "Share a structured summary of the communication / behaviour session." : completion === "video" ? "Upload a proof video (or link) and a short completion note. An admin will review it." : "Add a completion note and, optionally, a photo or video."}</p>
      </div>
      {isComm ? (
        <>
          {SUMMARY_FIELDS.map(([k, label]) => (
            <div key={k} className="space-y-1.5">
              <Label>{label}</Label>
              <Textarea rows={2} value={summary[k]} onChange={(e) => setSummary({ ...summary, [k]: e.target.value })} className="bg-surface" data-testid={`summary-${k.replace(/_/g, "-")}`} />
            </div>
          ))}
          <div className="space-y-1.5"><Label>Extra notes</Label><Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} className="bg-surface" data-testid="submission-note" /></div>
          <AttachmentUploader value={attachments} onChange={setAttachments} onBusy={setUploading} testid="summary-attachments" />
        </>
      ) : (
        <>
          <MediaUploader value={media} onChange={setMedia} onBusy={setUploading} maxPhotos={post.group === "rescue" ? 2 : 4} testid="proof-media" />
          <div className="space-y-1.5"><Label>Completion note *</Label><Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} className="bg-surface" placeholder="What did you do? Where is the animal now?" data-testid="submission-note" /></div>
        </>
      )}
      <Button onClick={submit} disabled={busy || uploading} className="w-full h-11 rounded-full font-bold" data-testid="submission-submit-btn">
        {busy ? "Submitting…" : "Submit for review"}
      </Button>
    </div>
  );
}

const SUB_TONE = { pending: ["info", Clock, "Pending Review"], approved: ["ok", CheckCircle2, "Approved"], rejected: ["urgent", XCircle, "Rejected"] };

export function SubmissionCard({ sub, admin = false }) {
  const [tone, Icon, label] = SUB_TONE[sub.status];
  return (
    <div className="rounded-2xl border border-line bg-surface p-4 space-y-3" data-testid={`submission-${sub.submission_id}`}>
      <div className="flex flex-wrap items-center gap-2 justify-between">
        <Chip tone={tone} data-testid={`submission-status-${sub.submission_id}`}><Icon className="w-3.5 h-3.5" />{label}</Chip>
        <span className="text-xs text-ink3">{formatDateTime(sub.created_at)}</span>
      </div>
      {sub.status === "rejected" && sub.reject_reason && <p className="text-sm text-urgent">Reason: {sub.reject_reason}</p>}
      {(sub.video_file || sub.video_link) && <div className="rounded-xl overflow-hidden"><VideoBlock file={sub.video_file} link={sub.video_link} testid={`submission-video-${sub.submission_id}`} /></div>}
      {sub.summary && (
        <dl className="grid gap-2 text-sm">
          {SUMMARY_FIELDS.filter(([k]) => sub.summary[k]).map(([k, l]) => (
            <div key={k}><dt className="font-semibold text-ink2">{l.replace(" *", "")}</dt><dd className="text-ink whitespace-pre-line">{sub.summary[k]}</dd></div>
          ))}
        </dl>
      )}
      {sub.note && <p className="text-sm text-ink whitespace-pre-line">{sub.note}</p>}
      {sub.attachments?.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {sub.attachments.map((a) => a.kind === "image" ? (
            <img key={a.path} src={mediaUrl(a.path)} alt="" className="w-24 h-24 rounded-xl object-cover" />
          ) : a.kind === "audio" ? (
            <audio key={a.path} src={mediaUrl(a.path)} controls className="w-full" />
          ) : (
            <video key={a.path} src={mediaUrl(a.path)} controls playsInline className="w-full rounded-xl bg-black" />
          ))}
        </div>
      )}
      <p className="text-sm text-ink2">
        Payout: <span className="font-bold text-ink tnum">{inr(sub.payout_amount)}</span>
        {sub.payout_status === "payable" && " · Approved / Payable"}
        {sub.payout_status === "paid" && <> · Paid{sub.payout_ref && <> · <span className="mono text-xs">{sub.payout_ref}</span></>}</>}
        {admin && sub.status === "pending" && " (offered by poster)"}
      </p>
    </div>
  );
}
