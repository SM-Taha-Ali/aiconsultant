import { ChevronDown, LogOut } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "../ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar";

export default function ProfileMenu({ onLogout, name = "John Doe", role = "Senior Counsel" }) {
  return (
    <div className="p-3">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button className="flex w-full items-center gap-3 rounded-lg p-2 hover:bg-gray-100">
            <Avatar className="h-8 w-8">
              <AvatarImage src="" alt="JD" />
              <AvatarFallback className="bg-primary text-white">JD</AvatarFallback>
            </Avatar>
            <div className="flex-1 text-left">
              <div className="text-sm font-medium text-gray-800">{name}</div>
              <div className="text-xs text-gray-500">{role}</div>
            </div>
            <ChevronDown className="h-4 w-4 text-gray-500" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuItem className="w-full justify-start gap-2 py-3 text-red-600 font-medium" onClick={onLogout}>
            <LogOut className="h-4 w-4" /> Logout
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}