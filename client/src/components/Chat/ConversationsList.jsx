import { Badge } from "../ui/badge";
import { Separator } from "../ui/separator";
import { ScrollArea } from "../ui/scroll-area";
import { MoreVertical, Plus, Search } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "../ui/dropdown-menu";

export default function ConversationsList({
  conversations, activeConvId, onSelect, onNewConversation, onDelete
}) {
  return (
    // Column container that can shrink vertically
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Search / New */}
      <div className="px-4 pt-3 pb-3">
        <div className="flex items-center gap-2">
          <div className="relative flex-1 flex items-center">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              placeholder="Search consultations"
              className="h-9 w-full rounded-md border border-input bg-background pl-9 pr-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
          <button
            className="h-9 w-9 grid place-items-center rounded-md bg-secondary text-white hover:bg-teal-700"
            title="New Consultation"
            onClick={onNewConversation}
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* List container that actually scrolls */}
      <div className="px-4 pb-3 flex-1 min-h-0">
        <div className="h-full min-h-0 rounded-xl border bg-white flex flex-col overflow-hidden">
          <div className="flex items-center justify-between px-3 py-2">
            <h3 className="text-sm font-semibold text-primary">Consultations</h3>
            <Badge variant="outline" className="border-secondary/30 text-secondary">
              {conversations.length}
            </Badge>
          </div>
          <Separator />

          {/* Make the viewport consume remaining height */}
          <ScrollArea className="flex-1 h-full">
            <div className="space-y-1 p-2">
              {conversations.map((conv) => (
                <div
                  key={conv.id}
                  className={`group flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                    activeConvId === conv.id ? "bg-secondary text-white" : "text-gray-700 hover:bg-gray-100"
                  }`}
                >
                  <button onClick={() => onSelect(conv.id)} className="truncate text-left flex-1">
                    {conv.name}
                  </button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button className="p-1 rounded-md hover:bg-black/5">
                        <MoreVertical className={`h-4 w-4 ${activeConvId === conv.id ? "text-white" : "text-gray-500"}`} />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-40">
                      <DropdownMenuItem className="text-red-600" onClick={() => onDelete(conv)}>
                        Delete conversation
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              ))}
            </div>
          </ScrollArea>
        </div>
      </div>
    </div>
  );
}
