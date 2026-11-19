import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { FullLoader, SampleTag } from "@/components/Bits";
import { PostCard } from "@/components/PostCard";
import { ProfileHeader } from "@/pages/Profile";
import { api } from "@/lib/api";

export default function PublicProfile() {
  const { id } = useParams();
  const { data: u, isLoading } = useQuery({ queryKey: ["user", id], queryFn: () => api.get(`/users/${id}`).then((r) => r.data) });
  const { data: posts = [] } = useQuery({ queryKey: ["posts", { author: id }], queryFn: () => api.get("/posts", { params: { author: id } }).then((r) => r.data) });
  if (isLoading) return <FullLoader />;
  if (!u) return <p className="text-center py-20 text-ink2">User not found.</p>;
  return (
    <div className="max-w-3xl mx-auto space-y-5" data-testid="public-profile">
      {u.is_sample && <SampleTag />}
      <ProfileHeader u={u}>
        <div className="rounded-xl bg-subtle p-3"><p className="text-2xl font-extrabold tnum text-ink">{u.posts_count}</p><p className="text-xs font-semibold text-ink2">Posts</p></div>
      </ProfileHeader>
      <div className="grid sm:grid-cols-2 gap-4">{posts.map((p) => <PostCard key={p.post_id} post={p} />)}</div>
    </div>
  );
}
