import { Link, NavLink } from 'react-router-dom';
import { Shield, Wifi, WifiOff, RefreshCw } from 'lucide-react';
import { isFirebaseConfigured } from '../lib/firebase';

interface NavbarProps {
  isOffline: boolean;
  isFromCache: boolean;
  liveCount: number;
}

export function Navbar({ isOffline, isFromCache, liveCount }: NavbarProps) {
  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
      isActive
        ? 'bg-gold-500 text-navy-950 shadow-sm'
        : 'text-slate-200 hover:text-white hover:bg-white/10'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-navy-900/95 backdrop-blur-md border-b border-gold-500/35 shadow-lg">
      <div className="max-w-7xl mx-auto px-3 sm:px-6">
        <div className="flex items-center justify-between gap-2 h-16">
          {/* Brand */}
          <Link to="/" className="flex items-center gap-2.5 min-w-0 group">
            <img
              src="/logo.png"
              alt="FLAVIUM Logo"
              className="w-10 h-10 sm:w-11 sm:h-11 object-contain shrink-0 drop-shadow-md transition-transform group-hover:scale-105"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-display text-lg sm:text-xl font-extrabold tracking-wide text-gold-400 leading-none">
                  FLAVIUM &apos;27
                </span>
                {liveCount > 0 && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-rose-600 text-[10px] font-bold uppercase tracking-wider text-white">
                    <span className="w-1.5 h-1.5 rounded-full bg-white animate-live-dot" />
                    {liveCount} Live
                  </span>
                )}
              </div>
              <p className="text-[11px] sm:text-xs text-slate-300 truncate leading-tight">
                NMIMS Table Tennis (Boys)
              </p>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1.5">
            <NavLink to="/" end className={linkClass}>
              Home
            </NavLink>
            <NavLink to="/team" className={linkClass}>
              Team Draw (22)
            </NavLink>
            <NavLink to="/singles" className={linkClass}>
              Singles Draw (72)
            </NavLink>
          </nav>

          {/* Right Status + Admin */}
          <div className="flex items-center gap-2 shrink-0">
            {isFirebaseConfigured && (
              <div
                title={
                  isOffline
                    ? 'Offline — trying to reconnect'
                    : isFromCache
                    ? 'Connected (cached snapshot)'
                    : 'Real-time Firestore sync active'
                }
                className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${
                  isOffline
                    ? 'bg-amber-500/15 text-amber-300 border-amber-400/40'
                    : 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30'
                }`}
              >
                {isOffline ? (
                  <>
                    <WifiOff className="w-3.5 h-3.5" />
                    <span>Reconnecting</span>
                  </>
                ) : (
                  <>
                    <Wifi className="w-3.5 h-3.5" />
                    <span>Live Sync</span>
                  </>
                )}
              </div>
            )}

            <NavLink
              to="/admin"
              className={({ isActive }) =>
                `inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                  isActive
                    ? 'bg-gold-500 text-navy-950 border-gold-400'
                    : 'border-white/20 text-slate-200 hover:bg-white/10 hover:text-white'
                }`
              }
            >
              <Shield className="w-3.5 h-3.5" />
              <span>Admin</span>
            </NavLink>
          </div>
        </div>

        {/* Mobile Navigation Strip (360px friendly) */}
        <nav className="flex md:hidden items-center gap-1.5 pb-2.5 overflow-x-auto no-scrollbar">
          <NavLink to="/" end className={linkClass}>
            Home
          </NavLink>
          <NavLink to="/team" className={linkClass}>
            Team (22)
          </NavLink>
          <NavLink to="/singles" className={linkClass}>
            Singles (72)
          </NavLink>
        </nav>
      </div>

      {/* Offline / Reconnecting Banner */}
      {isOffline && (
        <div className="bg-amber-500 text-navy-950 px-3 py-1.5 text-xs font-semibold flex items-center justify-center gap-2">
          <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
          <span>
            Connection lost — reconnecting to live scores automatically…
          </span>
        </div>
      )}
    </header>
  );
}
