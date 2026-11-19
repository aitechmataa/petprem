import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageSquare, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, UserLine } from "@/components/Bits";
import { MediaGallery } from "@/components/Media";
import { MediaUploader } from "@/components/MediaUploader";
import { useAuth } from "@/context/AuthContext";
import { api, errMsg } from "@/lib/api";
import { timeAgo } from "@/lib/constants";

const EMPTY = { photos: [], video_file: null, video_link: "" };

export function CommentThread({ postId, isAlert }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data = [] } = useQuery({ queryKey: ["comments", postId], queryFn: () => api.get(`/posts/${postId}/comments`).then((r) => r.data) });
  const [text, setText] = useState("");
  const [media, setMedia] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);

  const submit = async () => {
    setBusy(true);
    try {
      await api.post(`/posts/${postId}/comments`, { text, ...media });
      setText(""); setMedia(EMPTY);
      qc.invalidateQueries({ queryKey: ["comments", postId] });
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-4" data-testid="comment-thread">
      <h2 className="text-lg font-bold text-ink flex items-center gap-2"><MessageSquare className="w-5 h-5 text-brand" />{isAlert ? "Sighting updates" : "Updates & questions"} <span className="text-ink3 font-semibold">({data.length})</span></h2>
      <ul className="space-y-3">
        {data.map((c) => (
          <li key={c.comment_id} className="flex gap-3" data-testid={`comment-${c.comment_id}`}>
            <Avatar user={c.author} size={34} />
            <div className="flex-1 min-w-0 rounded-2xl bg-surface border border-line p-3 space-y-2">
              <div className="flex items-center justify-between gap-2 text-sm">
                <Link to={`/u/${c.author?.user_id}`}><UserLine user={c.author} /></Link>
                <span className="text-xs text-ink3 shrink-0">{timeAgo(c.created_at)}</span>
              </div>
              {c.text && <p className="text-sm text-ink whitespace-pre-line">{c.text}</p>}
              {(c.photos?.length > 0 || c.video_file || c.video_link) && (
                <div className="rounded-xl overflow-hidden"><MediaGallery photos={c.photos} videoFile={c.video_file} videoLink={c.video_link} aspect="aspect-video" testid={`comment-media-${c.comment_id}`} /></div>
              )}
            </div>
          </li>
        ))}
      </ul>
      {user ? (
        <div className="rounded-2xl bg-surface border border-line p-3 space-y-3">
          <Textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder={isAlert ? "Share a sighting: where, when, what you saw…" : "Add an update or ask a question…"} data-testid="comment-input" />
          <MediaUploader value={media} onChange={setMedia} onBusy={setUploading} maxPhotos={4} testid="comment-media" />
          <Button onClick={submit} disabled={busy || uploading || !(text.trim() || media.photos.length || media.video_file || media.video_link.trim())} className="rounded-full" data-testid="comment-submit-btn">
            <Send className="w-4 h-4 mr-1.5" />{busy ? "Posting…" : "Post update"}
          </Button>
        </div>
      ) : (
        <Button variant="outline" className="w-full rounded-full" onClick={() => navigate("/login")} data-testid="comment-signin-btn">Sign in to add an update</Button>
      )}
    </section>
  );
}
