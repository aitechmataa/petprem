import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CITIES, CITY_AREAS } from "@/lib/constants";

export function CitySelect({ value, onChange, allowAll = false, testid = "city-select", className = "" }) {
  return (
    <Select value={value || "all"} onValueChange={(v) => onChange(v === "all" ? "" : v)}>
      <SelectTrigger className={`rounded-xl bg-surface ${className}`} data-testid={testid}>
        <SelectValue placeholder="Choose city" />
      </SelectTrigger>
      <SelectContent>
        {allowAll && <SelectItem value="all">All cities</SelectItem>}
        {CITIES.map((c) => <SelectItem key={c} value={c} data-testid={`${testid}-option-${c.replace(/\s/g, "-").toLowerCase()}`}>{c}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}

export function LocationFields({ value, onChange, testid = "location" }) {
  const set = (k) => (e) => onChange({ ...value, [k]: e.target ? e.target.value : e });
  return (
    <div className="grid gap-3">
      <div className="space-y-1.5">
        <Label>City</Label>
        <CitySelect value={value.city} onChange={set("city")} testid={`${testid}-city`} />
      </div>
      <div className="grid grid-cols-[1fr_120px] gap-3">
        <div className="space-y-1.5">
          <Label>Neighborhood</Label>
          <Input value={value.neighborhood} list={`${testid}-areas`} placeholder="e.g. Bandra West" data-testid={`${testid}-neighborhood`}
            onChange={(e) => {
              const hit = (CITY_AREAS[value.city] || []).find((a) => a.name === e.target.value);
              onChange({ ...value, neighborhood: e.target.value, pincode: hit?.pincode && !value.pincode ? hit.pincode : value.pincode });
            }} />
          <datalist id={`${testid}-areas`}>
            {(CITY_AREAS[value.city] || []).map((a) => <option key={a.name} value={a.name}>{a.pincode}</option>)}
          </datalist>
        </div>
        <div className="space-y-1.5">
          <Label>Pin Code</Label>
          <Input value={value.pincode} inputMode="numeric" maxLength={6} onChange={(e) => onChange({ ...value, pincode: e.target.value.replace(/\D/g, "") })}
            placeholder="400050" data-testid={`${testid}-pincode`} />
        </div>
      </div>
    </div>
  );
}
