import React from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Home,
  UserCircle,
  Package,
  LayoutDashboard,
  LogOut,
} from "lucide-react";
import brandLogo from "../logo.png";

const Header = () => {
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem("wms-user"));

  const navLinkClass =
    "flex flex-col items-center justify-center gap-0.5 rounded-xl px-2.5 py-2 text-[11px] font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 sm:flex-row sm:gap-2 sm:px-3 sm:py-2 sm:text-sm";

  const handleLogout = () => {
    localStorage.removeItem("wms-user");
    localStorage.removeItem("wms-token");
    navigate("/login");
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-200/80 bg-white/95 shadow-sm backdrop-blur-sm">
      <div className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 px-3 py-2.5 sm:gap-3 sm:px-4 md:py-3">
        <Link
          to="/"
          className="group justify-self-start flex min-w-0 max-w-[min(100%,20rem)] items-center gap-2.5 sm:max-w-none sm:gap-3.5"
          title="Home — Warehouse Management"
          aria-label="Home, Warehouse Management"
        >
          <div className="relative shrink-0">
            <div className="absolute -inset-1 rounded-xl bg-gradient-to-br from-indigo-500/15 via-transparent to-violet-500/10 opacity-0 blur-[2px] transition group-hover:opacity-100" />
            <img
              className="relative h-9 w-9 object-contain sm:h-10 sm:w-10"
              src={brandLogo}
              alt=""
            />
          </div>
          <div className="min-w-0 border-l border-slate-200/90 pl-2.5 sm:pl-3.5">
            <p className="text-[0.8125rem] font-semibold leading-snug tracking-tight text-slate-900 sm:text-base sm:leading-tight">
              <span className="text-slate-900">Warehouse</span>
              <span className="mx-0.5 text-slate-300 sm:mx-1" aria-hidden>
                ·
              </span>
              <span
                className="bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-600 bg-clip-text font-bold text-transparent"
                style={{ WebkitBackgroundClip: "text" }}
              >
                Management
              </span>
            </p>
          </div>
        </Link>

        <nav
          className="flex w-full min-w-0 items-center justify-center gap-1 overflow-x-auto sm:gap-2 md:gap-3 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
          aria-label="Main navigation"
        >
          <Link to="/" className={navLinkClass} title="Home">
            <Home className="h-5 w-5 shrink-0 text-indigo-600 sm:h-6 sm:w-6" />
            <span>Home</span>
          </Link>
          <Link to="/profile" className={navLinkClass} title="Profile">
            <UserCircle className="h-5 w-5 shrink-0 text-indigo-600 sm:h-6 sm:w-6" />
            <span>Profile</span>
          </Link>
          <Link
            to="/stock-movement/dealer"
            className={navLinkClass}
            title="Stock movement"
          >
            <Package className="h-5 w-5 shrink-0 text-indigo-600 sm:h-6 sm:w-6" />
            <span>Movement</span>
          </Link>
          {user?.role !== "WH" && (
            <Link to="/admin" className={navLinkClass} title="Admin panel">
              <LayoutDashboard className="h-5 w-5 shrink-0 text-indigo-600 sm:h-6 sm:w-6" />
              <span>Admin</span>
            </Link>
          )}
        </nav>

        <button
          type="button"
          onClick={handleLogout}
          className="group flex items-center gap-2 justify-self-end rounded-xl border border-slate-200/80 bg-white px-2.5 py-2 text-[11px] font-medium text-slate-600 shadow-sm transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 sm:px-3 sm:text-sm"
          title="Log out"
          aria-label="Log out"
        >
          <LogOut
            className="h-5 w-5 text-slate-500 transition group-hover:text-rose-600 sm:h-[22px] sm:w-[22px]"
            strokeWidth={2}
          />
          <span className="hidden sm:inline">Log out</span>
        </button>
      </div>
    </header>
  );
};

export default Header;
