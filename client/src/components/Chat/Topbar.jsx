import { Badge } from "../ui/badge";

export default function Topbar({ title, active }) {
  return (
    <div className="flex h-14 items-center justify-between border-b bg-white px-4">
      <div className="flex items-center gap-3 min-w-0">
        <div className="truncate text-sm font-semibold text-primary">{title || "Consultation"}</div>
        {active && <Badge className="bg-secondary text-white shrink-0">Active</Badge>}
      </div>
      <div className="flex items-center gap-2" />
    </div>
  );
}