import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Lock, MessageCircle, Phone } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/context/AuthContext";
import { api, errMsg } from "@/lib/api";

export function MessageDialog({ open, onOpenChange, postId, toUserId, title, defaultText = "" }) {
  const [text, setText] = useState(defaultText);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const send = async () => {
    setBusy(true);
    try {
      const { data } = await api.post("/threads", { post_id: postId, text, to_user_id: toUserId });
      navigate(`/messages/${data.thread_id}`);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md rounded-2xl" data-testid="message-dialog">
        <DialogHeader>
          <DialogTitle>Send an in-app message</DialogTitle>
          <DialogDescription>About: {title}</DialogDescription>
        </DialogHeader>
        <Textarea rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder="Write your message…" data-testid="message-dialog-input" />
        <Button onClick={send} disabled={busy || !text.trim()} className="rounded-full h-11" data-testid="message-dialog-send">
          {busy ? "Sending…" : "Send message"}
        </Button>
      </DialogContent>
    </Dialog>
  );
}

export function ContactBlock({ post }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  if (post.is_mine) return null;
  const greet = encodeURIComponent(`Hi, I saw your post on PetPrem regarding "${post.title}".`);
  const openMsg = () => (user ? setOpen(true) : navigate("/login"));
  return (
    <div className="rounded-2xl border border-line bg-surface p-4 space-y-3" data-testid="contact-block">
      <p className="text-sm font-bold text-ink">Contact {post.author?.name?.split(" ")[0] || "poster"}</p>
      {post.contact_state === "visible" && (
        <div className="grid grid-cols-2 gap-2">
          {post.contact.phone && (
            <a href={`tel:+91${post.contact.phone}`} data-testid="contact-call-btn"
              className="flex items-center justify-center gap-2 h-11 rounded-full bg-brand text-white font-semibold hover:bg-brand-hover transition-colors">
              <Phone className="w-4 h-4" /> Call
            </a>
          )}
          {post.contact.whatsapp && (
            <a href={`https://wa.me/91${post.contact.whatsapp}?text=${greet}`} target="_blank" rel="noopener noreferrer" data-testid="contact-whatsapp-btn"
              className="flex items-center justify-center gap-2 h-11 rounded-full bg-palm text-white font-semibold hover:opacity-90 transition-opacity">
              <MessageCircle className="w-4 h-4" /> WhatsApp
            </a>
          )}
        </div>
      )}
      {post.contact_state === "login_required" && (
        <p className="flex items-center gap-2 text-sm text-ink2" data-testid="contact-login-required">
          <Lock className="w-4 h-4" /> Sign in to see phone & WhatsApp for this post.
        </p>
      )}
      {post.contact_state === "hidden" && (
        <p className="flex items-center gap-2 text-sm text-ink2" data-testid="contact-hidden-note">
          <Lock className="w-4 h-4" /> The poster prefers in-app messages. Their number is kept private.
        </p>
      )}
      <Button variant="outline" onClick={openMsg} className="w-full h-11 rounded-full font-semibold" data-testid="contact-message-btn">
        <MessageCircle className="w-4 h-4 mr-2" /> In-App Inquiry / Message
      </Button>
      <MessageDialog open={open} onOpenChange={setOpen} postId={post.post_id} title={post.title}
        defaultText={post.kind === "alert" ? "Hi, I have an update about your post." : "Hi, I'd like to know more about this task."} />
    </div>
  );
}
