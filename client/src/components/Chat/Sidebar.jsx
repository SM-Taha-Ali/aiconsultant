import { Separator } from "../ui/separator";
import { Shield } from "lucide-react";
import ConversationsList from "./ConversationsList";
import ProfileMenu from "./ProfileMenu";

export default function Sidebar(props) {
  const { conversations, activeConvId, onSelect, onNewConversation, onDelete, onLogout } = props;

  return (
    <aside className="flex h-full w-[300px] shrink-0 flex-col border-r bg-white/90 backdrop-blur-xl">
      {/* Brand */}
      <div className="flex items-center gap-3 px-4 py-4">
        <div className="grid h-9 w-9 place-items-center rounded-xl bg-primary text-white">
          <Shield className="h-5 w-5" />
        </div>
        <div>
          <div className="text-sm font-semibold text-primary">AI Consultant</div>
          <div className="text-xs text-gray-500">Agreements & NDAs</div>
        </div>
      </div>

      <Separator />

      {/* Middle column must be shrinkable; prevents overlap with footer */}
      <div className="flex min-h-0 flex-1 flex-col">
        <ConversationsList
          conversations={conversations}
          activeConvId={activeConvId}
          onSelect={onSelect}
          onNewConversation={onNewConversation}
          onDelete={onDelete}
        />
      </div>

      <Separator />

      {/* Footer stays pinned, never scrolls under content */}
      <div className="border-t">
        <ProfileMenu onLogout={onLogout} />
      </div>
    </aside>
  );
}
