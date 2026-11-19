import { useState } from "react";
import { AreaInput, ChipTabs, FeedPage, FilterSelect } from "@/components/FeedPage";
import { PET_CARE, RESCUE, STATUS } from "@/lib/constants";

const GROUPS = [{ value: "", label: "All tasks" }, { value: "pet_care", label: "Pet Care" }, { value: "rescue", label: "Rescue & Specialist" }];
const { resolved, ...TASK_STATUS } = STATUS; // eslint-disable-line no-unused-vars

export default function Tasks() {
  const [group, setGroup] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const [area, setArea] = useState("");
  const [k, setK] = useState(0);
  const cats = group === "pet_care" ? PET_CARE : group === "rescue" ? RESCUE : { ...PET_CARE, ...RESCUE };
  return (
    <FeedPage
      title="Care & Rescue Tasks"
      subtitle="Claim a task, help an animal"
      params={{ kind: "task", group, category, status, area }}
      onClear={() => { setGroup(""); setCategory(""); setStatus(""); setArea(""); setK(k + 1); }}
      filters={
        <div className="space-y-3">
          <ChipTabs options={GROUPS} value={group} onChange={(g) => { setGroup(g); setCategory(""); }} testid="tasks-group-tabs" />
          <AreaInput key={k} value={area} onChange={setArea} testid="tasks-area-filter" />
          <div className="grid grid-cols-2 gap-2">
            <FilterSelect value={category} onChange={setCategory} options={cats} placeholder="All categories" testid="tasks-category-filter" />
            <FilterSelect value={status} onChange={setStatus} options={TASK_STATUS} placeholder="Any status" testid="tasks-status-filter" />
          </div>
        </div>
      }
    />
  );
}
