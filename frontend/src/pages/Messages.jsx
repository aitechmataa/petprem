import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Inbox } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, EmptyState, FullLoader } from "@/components/Bits";
import { mediaUrl } from "@/lib/api";
import { api } from "@/lib/api";
import { timeAgo } from "@/lib/constants";

export default function Messages() {
  const { data, isLoading } = useQuery({ queryKey: ["threads"], queryFn: () => api.get("/threads").then((r) => r.data), refetchInterval: 20000 });
  if (isLoading) return <FullLoader />;
  return (
    <div className="max-w-2xl mx-auto space-y-4" data-testid="messages-page">
      <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-ink">Messages</h1>
      {!data?.length ? (
        <EmptyState icon={Inbox} title="No inquiries yet" text="When you message someone about a post, or someone messages you, it shows up here." testid="messages-empty"
          action={<Link to="/"><Button variant="outline" className="rounded-full">Browse community feed</Button></Link>} />
      ) : (
        <ul className="rounded-2xl bg-surface border border-line divide-y divide-line overflow-hidden">
          {data.map((t) => (
            <li key={t.thread_id}>
              <Link to={`/messages/${t.thread_id}`} className="flex items-center gap-3 p-3.5 hover:bg-subtle/60 transition-colors" data-testid={`thread-${t.thread_id}`}>
                <Avatar user={t.other} size={44} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className={`truncate ${t.unread_count ? "font-extrabold" : "font-semibold"} text-ink`}>{t.other?.name}</p>
                    <span className="text-xs text-ink3 shrink-0">{timeAgo(t.last_at)}</span>
                  </div>
                  <p className="text-xs text-brand font-semibold truncate">{t.post_title}</p>
                  <p className="text-sm text-ink2 truncate">{t.last_message}</p>
                </div>
                {t.post_photo && <img src={mediaUrl(t.post_photo)} alt="" className="w-11 h-11 rounded-lg object-cover shrink-0" />}
                {t.unread_count > 0 && <span className="w-5 h-5 rounded-full bg-urgent text-white text-[10px] font-bold grid place-items-center shrink-0" data-testid={`thread-unread-${t.thread_id}`}>{t.unread_count}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
