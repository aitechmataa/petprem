import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, FullLoader, UserLine } from "@/components/Bits";
import { useAuth } from "@/context/AuthContext";
import { api, errMsg } from "@/lib/api";
import { formatDateTime } from "@/lib/constants";

const QUICK = ["Is this animal still here?", "I have a sighting update", "I can help with this"];

export default function Thread() {
  const { id } = useParams();
  const { user } = useAuth();
  const { data, isLoading, refetch } = useQuery({ queryKey: ["thread", id], queryFn: () => api.get(`/threads/${id}`).then((r) => r.data), refetchInterval: 8000 });
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth" }); }, [data?.messages?.length]);
  if (isLoading) return <FullLoader />;
  if (!data) return <p className="text-center py-20 text-ink2">Conversation not found.</p>;

  const send = async (msg) => {
    if (!msg.trim()) return;
    setBusy(true);
    try { await api.post(`/threads/${id}/messages`, { text: msg }); setText(""); refetch(); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <div className="max-w-2xl mx-auto flex flex-col h-[calc(100vh-11rem)] md:h-[calc(100vh-8rem)]" data-testid="thread-page">
      <div className="flex items-center gap-3 pb-3 border-b border-line">
        <Link to="/messages" className="p-2 -ml-2 rounded-full hover:bg-subtle" data-testid="thread-back-btn"><ArrowLeft className="w-5 h-5" /></Link>
        <Avatar user={data.other} size={38} />
        <div className="min-w-0">
          <UserLine user={data.other} />
          <Link to={`/p/${data.post_id}`} className="block text-xs font-semibold text-brand truncate" data-testid="thread-post-link">Re: {data.post_title} →</Link>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto py-4 space-y-2" data-testid="thread-messages">
        {data.messages.map((m) => {
          const mine = m.sender_id === user.user_id;
          return (
            <div key={m.message_id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm ${mine ? "bg-brand text-white rounded-br-md" : "bg-surface border border-line text-ink rounded-bl-md"}`}>
                <p className="whitespace-pre-line">{m.text}</p>
                <p className={`text-[10px] mt-1 ${mine ? "text-white/70" : "text-ink3"}`}>{formatDateTime(m.created_at)}</p>
              </div>
            </div>
          );
        })}
        <div ref={end} />
      </div>
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-2">
        {QUICK.map((q) => <button key={q} type="button" onClick={() => send(q)} className="shrink-0 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink2">{q}</button>)}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); send(text); }} className="flex gap-2">
        <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Type a message…" className="h-11 rounded-full bg-surface" data-testid="thread-input" />
        <Button type="submit" disabled={busy || !text.trim()} className="h-11 w-11 rounded-full p-0" data-testid="thread-send-btn"><Send className="w-4 h-4" /></Button>
      </form>
    </div>
  );
}
