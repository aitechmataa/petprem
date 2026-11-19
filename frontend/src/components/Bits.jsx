import { BadgeCheck, Loader2, ShieldAlert, Star } from "lucide-react";
import { STATUS } from "@/lib/constants";
import { mediaUrl } from "@/lib/api";

export function FullLoader() {
  return (
    <div className="min-h-[60vh] grid place-items-center" data-testid="page-loader">
      <Loader2 className="w-7 h-7 animate-spin text-brand" />
    </div>
  );
}

const TONES = {
  brand: "bg-brand-soft text-brand",
  palm: "bg-palm-soft text-palm",
  urgent: "bg-urgent-soft text-urgent",
  warn: "bg-warn-soft text-warn",
  ok: "bg-okc-soft text-okc",
  info: "bg-info-soft text-info",
  muted: "bg-subtle text-ink2",
};

export function Chip({ tone = "muted", children, className = "", ...rest }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${TONES[tone]} ${className}`} {...rest}>
      {children}
    </span>
  );
}

const STATUS_TONE = { open: "ok", claimed: "warn", submitted: "info", completed: "palm", resolved: "muted" };

export function StatusChip({ status, testid }) {
  return <Chip tone={STATUS_TONE[status] || "muted"} data-testid={testid}>{STATUS[status] || status}</Chip>;
}

export function UrgentChip() {
  return <Chip tone="urgent"><span className="w-1.5 h-1.5 rounded-full bg-urgent animate-pulse" />Urgent</Chip>;
}

export function FeaturedChip() {
  return <Chip tone="brand"><Star className="w-3 h-3 fill-current" />Featured</Chip>;
}

export function SampleTag() {
  return <Chip tone="muted" className="border border-dashed border-line-strong">Sample</Chip>;
}

export function VerifiedBadge({ className = "" }) {
  return <BadgeCheck className={`w-4 h-4 text-palm shrink-0 ${className}`} aria-label="Verified" />;
}

export function Avatar({ user, size = 36 }) {
  const initials = (user?.name || "?").split(" ").map((s) => s[0]).slice(0, 2).join("").toUpperCase();
  return user?.picture ? (
    <img src={mediaUrl(user.picture)} alt="" className="rounded-full object-cover shrink-0" style={{ width: size, height: size }} />
  ) : (
    <div className="rounded-full bg-brand-soft text-brand font-bold grid place-items-center shrink-0" style={{ width: size, height: size, fontSize: size * 0.36 }}>
      {initials}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, text, action, testid }) {
  return (
    <div className="text-center py-14 px-6 rounded-2xl border border-dashed border-line bg-surface" data-testid={testid}>
      {Icon && <Icon className="w-9 h-9 mx-auto text-ink3 mb-3" />}
      <p className="font-semibold text-ink">{title}</p>
      {text && <p className="text-sm text-ink2 mt-1 max-w-sm mx-auto">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function SafetyBanner() {
  return (
    <div className="flex gap-3 rounded-xl border border-warn/40 bg-warn-soft p-3.5" data-testid="safety-banner">
      <ShieldAlert className="w-5 h-5 text-warn shrink-0 mt-0.5" />
      <div className="text-sm text-ink">
        <p className="font-bold">Safety first</p>
        <p className="text-ink2 mt-0.5">
          Do not handle snakes, wildlife or injured animals without training and safety gear. Keep a safe distance, keep people and pets away,
          and call a trained or authorised rescuer or the local forest / wildlife helpline.
        </p>
      </div>
    </div>
  );
}

export function UserLine({ user, extra }) {
  if (!user) return null;
  return (
    <span className="inline-flex items-center gap-1.5 min-w-0">
      <span className="font-semibold text-ink truncate">{user.name}</span>
      {user.is_verified && <VerifiedBadge />}
      {extra}
    </span>
  );
}
