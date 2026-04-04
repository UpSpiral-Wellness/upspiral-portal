import { LogOut, User } from "lucide-react";
import { useAuth } from "../lib/auth-context";

export default function Header() {
  const { user, logout } = useAuth();

  return (
    <header className="bg-nav/90 backdrop-blur-md border-b border-white/10 sticky top-0 z-40">
      <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <img src="/assets/logo-horizontal.svg" alt="UpSpiral" className="h-8" />
        </div>

        {user && (
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 text-sm text-text-muted">
              <User size={14} />
              <span className="hidden sm:inline">{user.email}</span>
            </div>
            <button
              onClick={logout}
              className="flex items-center gap-1.5 text-sm text-text-muted hover:text-accent transition cursor-pointer"
            >
              <LogOut size={14} />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
