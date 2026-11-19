import { Link } from "react-router-dom";
import { Clock, IndianRupee, MapPin, MessageSquare, PawPrint } from "lucide-react";
import { Chip, FeaturedChip, SampleTag, StatusChip, UrgentChip, UserLine } from "@/components/Bits";
import { MediaGallery } from "@/components/Media";
import { areaText, inr, postLabel, ROLES, SAFETY_CATS, timeAgo } from "@/lib/constants";

const KIND_TONE = { lost: "urgent", found: "info", foster: "palm" };

export function PostCard({ post, index = 0 }) {
  const tone = post.kind === "alert" ? KIND_TONE[post.alert_type] : post.group === "rescue" ? "brand" : "palm";
  const hasMedia = post.photos?.length || post.video_file || post.video_link;
  return (
    <article className="fade-up rounded-2xl bg-surface border border-line shadow-card overflow-hidden" style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}
      data-testid={`post-card-${post.post_id}`}>
      {hasMedia ? (
        <MediaGallery photos={post.photos} videoFile={post.video_file} videoLink={post.video_link} aspect="aspect-[4/3] md:aspect-[16/9]" testid={`post-card-media-${post.post_id}`} />
      ) : null}
      <Link to={`/p/${post.post_id}`} className="block p-4 space-y-2.5 hover:bg-subtle/40 transition-colors" data-testid={`post-card-link-${post.post_id}`}>
        <div className="flex flex-wrap gap-1.5">
          <Chip tone={tone}>{post.kind === "alert" ? <PawPrint className="w-3 h-3" /> : null}{postLabel(post)}</Chip>
          <StatusChip status={post.status} testid={`post-card-status-${post.post_id}`} />
          {post.urgency === "urgent" && <UrgentChip />}
          {post.is_featured && <FeaturedChip />}
          {post.is_sample && <SampleTag />}
        </div>
        <h3 className="text-[17px] font-bold leading-snug text-ink">{post.title}</h3>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-ink2">
          <span className="inline-flex items-center gap-1"><MapPin className="w-3.5 h-3.5" />{areaText(post)}, {post.city}</span>
          <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5" />{timeAgo(post.created_at)}</span>
          {post.kind === "task" && post.reward_amount > 0 && (
            <span className="inline-flex items-center gap-0.5 font-bold text-palm tnum"><IndianRupee className="w-3.5 h-3.5" />{inr(post.reward_amount).slice(1)}</span>
          )}
        </div>
        {post.kind === "task" && SAFETY_CATS.includes(post.category) && (
          <p className="text-xs font-semibold text-warn">Trained / authorised help only — see safety note</p>
        )}
        <div className="flex items-center justify-between pt-1 text-[13px]">
          <UserLine user={post.author} extra={<span className="text-ink3">· {ROLES[post.author?.role]}</span>} />
          <span className="inline-flex items-center gap-1 text-ink3"><MessageSquare className="w-3.5 h-3.5" />{post.comment_count || 0}</span>
        </div>
      </Link>
    </article>
  );
}

export function PostCardSkeleton() {
  return (
    <div className="rounded-2xl bg-surface border border-line overflow-hidden animate-pulse">
      <div className="aspect-[4/3] bg-subtle" />
      <div className="p-4 space-y-2">
        <div className="h-4 w-1/3 bg-subtle rounded" />
        <div className="h-5 w-3/4 bg-subtle rounded" />
        <div className="h-4 w-1/2 bg-subtle rounded" />
      </div>
    </div>
  );
}
