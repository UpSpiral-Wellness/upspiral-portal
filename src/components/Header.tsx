import { LogOut, User } from "lucide-react";
import { useAuth } from "../lib/auth-context";

export default function Header() {
  const { user, logout } = useAuth();

  return (
    <header className="bg-white border-b border-cream-dark">
      <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-primary rounded-xl flex items-center justify-center">
            <span className="text-lg text-white font-bold">U</span>
          </div>
          <span className="text-lg font-semibold text-dark">UpSpiral</span>
        </div>

        {user && (
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 text-sm text-dark-lighter">
              <User size={16} />
              <span className="hidden sm:inline">{user.email}</span>
            </div>
            <button
              onClick={logout}
              className="flex items-center gap-1.5 text-sm text-dark-lighter hover:text-primary transition cursor-pointer"
            >
              <LogOut size={16} />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
