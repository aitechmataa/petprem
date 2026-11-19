import { useState } from "react";
import { AreaInput, ChipTabs, FeedPage } from "@/components/FeedPage";
import { useAuth } from "@/context/AuthContext";

const TABS = [
  { value: "all", label: "All" },
  { value: "alerts", label: "Lost / Found / Foster" },
  { value: "pet_care", label: "Pet Care Tasks" },
  { value: "rescue", label: "Rescue Tasks" },
];

export default function Home() {
  const { user } = useAuth();
  const [tab, setTab] = useState("all");
  const [area, setArea] = useState("");
  const [k, setK] = useState(0);
  const hello = user ? `Namaste, ${user.name?.split(" ")[0]}` : "Your neighbourhood, looking out for animals";
  return (
    <FeedPage
      title={hello}
      subtitle="Lost & found alerts, care help and rescues near you"
      params={{ tab, area }}
      onClear={() => { setTab("all"); setArea(""); setK(k + 1); }}
      filters={
        <div className="space-y-3">
          <ChipTabs options={TABS} value={tab} onChange={setTab} testid="home-tabs" />
          <AreaInput key={k} value={area} onChange={setArea} testid="home-area-filter" />
        </div>
      }
    />
  );
}
