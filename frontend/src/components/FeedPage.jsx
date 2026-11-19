import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Search, SearchX, ShieldAlert, Stethoscope } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/context/AuthContext";
import { EmptyState } from "@/components/Bits";
import { PostCard, PostCardSkeleton } from "@/components/PostCard";
import { QuickLinks } from "@/components/AppShell";
import { api } from "@/lib/api";
import { DIR_CATEGORIES } from "@/lib/constants";

export function ChipTabs({ options, value, onChange, testid }) {
  return (
    <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 md:mx-0 md:px-0" data-testid={testid}>
      {options.map((o) => (
        <button key={o.value} type="button" onClick={() => onChange(o.value)} data-testid={`${testid}-${o.value || "all"}`}
          className={`shrink-0 h-9 px-4 rounded-full text-sm font-semibold border transition-colors ${value === o.value ? "bg-ink text-surface border-ink" : "bg-surface text-ink2 border-line hover:border-line-strong"}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function FilterSelect({ value, onChange, options, placeholder, testid }) {
  return (
    <Select value={value || "all"} onValueChange={(v) => onChange(v === "all" ? "" : v)}>
      <SelectTrigger className="h-10 rounded-xl bg-surface text-sm" data-testid={testid}><SelectValue placeholder={placeholder} /></SelectTrigger>
      <SelectContent>
        <SelectItem value="all">{placeholder}</SelectItem>
        {Object.entries(options).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}

export function AreaInput({ value, onChange, testid = "area-filter" }) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => onChange(v.trim()), 350);
    return () => clearTimeout(t);
  }, [v]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="relative flex-1 min-w-0">
      <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-ink3" />
      <Input value={v} onChange={(e) => setV(e.target.value)} placeholder="Neighborhood or 6-digit pin code" className="h-10 pl-9 rounded-xl bg-surface" data-testid={testid} />
    </div>
  );
}

function SideRail() {
  const { city } = useAuth();
  const { data = [] } = useQuery({ queryKey: ["dir-preview", city], queryFn: () => api.get("/directory", { params: { city } }).then((r) => r.data.slice(0, 4)) });
  return (
    <aside className="hidden lg:block space-y-4 sticky top-20 self-start">
      <div className="rounded-2xl bg-surface border border-line p-4">
        <p className="font-bold text-ink flex items-center gap-2"><Stethoscope className="w-4 h-4 text-palm" />Local Vets, Groomers & Boarding</p>
        <ul className="mt-3 space-y-2.5">
          {data.map((d) => (
            <li key={d.listing_id} className="text-sm"><p className="font-semibold text-ink truncate">{d.name}</p><p className="text-ink3 text-xs">{DIR_CATEGORIES[d.category]} · {d.neighborhood}, {d.city}</p></li>
          ))}
        </ul>
        <Link to="/directory" className="mt-3 inline-block text-sm font-bold text-brand" data-testid="side-directory-link">Open directory →</Link>
      </div>
      <div className="rounded-2xl bg-warn-soft border border-warn/30 p-4 text-sm">
        <p className="font-bold text-ink flex items-center gap-2"><ShieldAlert className="w-4 h-4 text-warn" />Rescue safely</p>
        <p className="text-ink2 mt-1">Snakes and injured wildlife need trained, authorised help. Keep distance and share location details in the post.</p>
      </div>
    </aside>
  );
}

export function FeedPage({ title, subtitle, params, filters, onClear }) {
  const { city } = useAuth();
  const query = { ...params, city };
  const { data, isLoading } = useQuery({ queryKey: ["posts", query], queryFn: () => api.get("/posts", { params: query }).then((r) => r.data) });
  return (
    <div className="grid lg:grid-cols-[minmax(0,1fr)_300px] gap-8">
      <div className="space-y-4 max-w-2xl w-full">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-ink" data-testid="page-title">{title}</h1>
          {subtitle && <p className="text-sm text-ink2 mt-1">{subtitle}{city ? ` · ${city}` : " · All cities"}</p>}
        </div>
        {filters}
        <QuickLinks />
        <div className="space-y-4" data-testid="feed-list">
          {isLoading && [0, 1, 2].map((i) => <PostCardSkeleton key={i} />)}
          {!isLoading && data?.length === 0 && (
            <EmptyState icon={SearchX} title="Nothing here yet" text="Try another area or tab, or check back soon." testid="feed-empty"
              action={onClear && <Button variant="outline" className="rounded-full" onClick={onClear} data-testid="feed-clear-filters">Clear filters</Button>} />
          )}
          {data?.map((p, i) => <PostCard key={p.post_id} post={p} index={i} />)}
        </div>
      </div>
      <SideRail />
    </div>
  );
}
