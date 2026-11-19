export const CITIES = ["Mumbai", "Bengaluru", "Delhi NCR", "Pune", "Hyderabad", "Chennai", "Kolkata", "Nashik"];

export const ROLES = { pet_parent: "Pet Parent", rescuer: "Rescuer", care_helper: "Care Helper" };

export const VISIBILITY = [
  { value: "public", label: "Show Phone & WhatsApp Publicly on My Posts", hint: "Anyone, including guests, can call or WhatsApp you from posts where contact is on." },
  { value: "logged_in", label: "Show Only to Logged-In / Verified Users", hint: "Guests see a sign-in prompt; signed-in members can call or WhatsApp you." },
  { value: "hidden", label: "Hide Direct Contact Details (Use In-App Contact Only)", hint: "Your number is never sent to other people. They reach you through PetPrem messages." },
];

export const ALERT_TYPES = { lost: "Lost Pet", found: "Found Stray", foster: "Needs Foster" };

export const PET_CARE = {
  board_my_pet: "Board My Pet (Travel)",
  pet_sitting: "Pet Sitting / Seating",
  grooming: "Grooming",
  vet_transport: "Vet Transport",
};

export const RESCUE = {
  bird_rescue: "Bird Rescue",
  snake_rescue: "Snake Rescue",
  trapped_animal: "Trapped Animal/Bird",
  injured_animal: "Injured Animal/Bird",
  animal_communication: "Animal Communication",
  short_term_foster: "Short-Term Foster",
  supplies_drop: "Supplies Drop",
};

export const CATEGORIES = { ...PET_CARE, ...RESCUE };
export const SAFETY_CATS = ["snake_rescue", "trapped_animal", "injured_animal"];

export const STATUS = {
  open: "Open",
  claimed: "Claimed",
  submitted: "Proof / Summary Submitted",
  completed: "Completed",
  resolved: "Resolved",
};

export const DIR_CATEGORIES = { vet: "Vet Clinic", emergency_vet: "Emergency Vet 24/7", groomer: "Groomer", boarding: "Boarding & Daycare" };

export const SPECIALTY_SUGGESTIONS = ["Snake / Wildlife Trained", "Animal Communication", "Bird Rescue", "Canine First Aid", "Foster Home", "Vet Transport"];

export const inr = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;

export function timeAgo(iso) {
  if (!iso) return "";
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} hr ago`;
  if (diff < 172800) return "Yesterday";
  return formatDate(iso);
}

export function formatDate(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" });
}

export function formatDateTime(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

export const areaText = (o) => [o?.neighborhood, o?.pincode].filter(Boolean).join(" · ");

export const postLabel = (p) => (p.kind === "alert" ? ALERT_TYPES[p.alert_type] : CATEGORIES[p.category]);
