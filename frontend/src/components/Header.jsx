import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { FaBrain, FaBars, FaTimes, FaSignOutAlt, FaUpload, FaFolderOpen } from "react-icons/fa";
import { clearStoredUser, getStoredUser } from "../utils/auth";

const Header = () => {
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const user = getStoredUser();

  const handleLogout = () => {
    clearStoredUser();
    setMobileOpen(false);
    navigate("/");
  };

  const navLinkClass = ({ isActive }) =>
    `inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
      isActive
        ? "bg-indigo-500/20 text-indigo-300 border border-indigo-500/30"
        : "text-slate-300 hover:text-white hover:bg-slate-800/80 border border-transparent"
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <NavLink
          to="/upload"
          className="flex items-center gap-3 text-white font-semibold tracking-tight focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 rounded-lg"
        >
          <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-lg shadow-indigo-500/25">
            <FaBrain className="text-white text-base" aria-hidden="true" />
          </span>
          <span className="flex flex-col leading-none">
            <span className="text-base font-bold text-slate-100">SleepSense AI</span>
            <span className="text-[11px] font-normal text-slate-400 hidden sm:block">
              EEG Sleep Stage Studio
            </span>
          </span>
        </NavLink>

        <nav className="hidden md:flex items-center gap-2" aria-label="Primary">
          <NavLink to="/upload" className={navLinkClass}>
            <FaUpload className="text-xs" aria-hidden="true" />
            Analyze EEG
          </NavLink>
          <NavLink to="/files" className={navLinkClass}>
            <FaFolderOpen className="text-xs" aria-hidden="true" />
            Saved Reports
          </NavLink>
        </nav>

        <div className="hidden md:flex items-center gap-3">
          {user?.name && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900 border border-slate-800 text-xs text-slate-300">
              <span className="w-2 h-2 rounded-full bg-emerald-400" aria-hidden="true" />
              <span className="max-w-[140px] truncate">{user.name}</span>
            </div>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium text-slate-300 hover:text-rose-200 hover:bg-rose-500/15 border border-slate-800 hover:border-rose-500/30 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
          >
            <FaSignOutAlt className="text-xs" aria-hidden="true" />
            Logout
          </button>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="md:hidden p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
          aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <FaTimes size={18} /> : <FaBars size={18} />}
        </button>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-slate-800 bg-slate-950 px-4 py-3 space-y-2">
          {user?.name && (
            <div className="px-3 py-2 text-xs text-slate-400 border-b border-slate-800/80 mb-2">
              Signed in as <span className="text-slate-200 font-medium">{user.name}</span>
            </div>
          )}
          <NavLink
            to="/upload"
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium ${
                isActive ? "bg-indigo-500/20 text-indigo-300" : "text-slate-300 hover:bg-slate-900"
              }`
            }
          >
            <FaUpload className="text-xs" aria-hidden="true" />
            Analyze EEG
          </NavLink>
          <NavLink
            to="/files"
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium ${
                isActive ? "bg-indigo-500/20 text-indigo-300" : "text-slate-300 hover:bg-slate-900"
              }`
            }
          >
            <FaFolderOpen className="text-xs" aria-hidden="true" />
            Saved Reports
          </NavLink>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium text-rose-300 hover:bg-rose-500/15 text-left"
          >
            <FaSignOutAlt className="text-xs" aria-hidden="true" />
            Logout
          </button>
        </div>
      )}
    </header>
  );
};

export default Header;
