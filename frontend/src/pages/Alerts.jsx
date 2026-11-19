import { useState } from "react";
import { AreaInput, ChipTabs, FeedPage, FilterSelect } from "@/components/FeedPage";
import { ALERT_TYPES } from "@/lib/constants";

export default function Alerts() {
  const TYPES = [{ value: "", label: "All alerts" }, ...Object.entries(ALERT_TYPES).map(([value, label]) => ({ value, label }))];
  const [type, setType] = useState("");
  const [status, setStatus] = useState("open");
  const [area, setArea] = useState("");
  const [k, setK] = useState(0);
  return (
    <FeedPage
      title="Lost, Found & Foster"
      subtitle="Hyper-local alert board"
      params={{ kind: "alert", alert_type: type, status, area }}
      onClear={() => { setType(""); setStatus(""); setArea(""); setK(k + 1); }}
      filters={
        <div className="space-y-3">
          <ChipTabs options={TYPES} value={type} onChange={setType} testid="alerts-type-tabs" />
          <div className="flex gap-2">
            <AreaInput key={k} value={area} onChange={setArea} testid="alerts-area-filter" />
            <div className="w-36 shrink-0">
              <FilterSelect value={status} onChange={setStatus} options={{ open: "Open", resolved: "Resolved" }} placeholder="Any status" testid="alerts-status-filter" />
            </div>
          </div>
        </div>
      }
    />
  );
}
