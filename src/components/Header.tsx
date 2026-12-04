import { LogOut, User } from "lucide-react";
import { NavLink } from "react-router-dom";
import { useAuth } from "../lib/auth-context";
import { useCoachingAccess } from "../lib/coaching";

const navClass = ({ isActive }: { isActive: boolean }) =>
  `text-sm transition pb-0.5 border-b-2 ${
    isActive ? "text-white border-accent" : "text-text-muted border-transparent hover:text-white"
  }`;

export default function Header() {
  const { user, logout } = useAuth();
  const showCoaching = useCoachingAccess(user?.uid);

  return (
    <header className="bg-nav/90 backdrop-blur-md border-b border-white/10 sticky top-0 z-40">
      <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 shrink-0">
          <img src="/assets/logo-horizontal.svg" alt="UpSpiral" className="h-6 sm:h-8" />
        </div>

        {user && (
          <nav className="flex items-center gap-3 sm:gap-6">
            <NavLink to="/" end className={navClass}>Profile</NavLink>
            {showCoaching && <NavLink to="/coaching" className={navClass}>Coaching</NavLink>}
          </nav>
        )}

        {user && (
          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-2 text-sm text-text-muted">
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
