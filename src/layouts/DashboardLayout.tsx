import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Bell,
  Camera,
  ChevronDown,
  Database,
  LogOut,
  Menu,
  RefreshCw,
  Search,
  Settings,
  User as UserIcon,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { BrandLogo } from '../components/BrandLogo';
import { ThemeToggle } from '../components/ThemeToggle';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { api } from '../services/api';
import type { AlertItem, Camera as CameraType } from '../types';

const NAV_ITEMS = [
  { to: '/', label: 'Overview', end: true },
  { to: '/live', label: 'Live Monitoring' },
  { to: '/analytics', label: 'Analytics' },
  { to: '/heatmap', label: 'Heatmap' },
  { to: '/alerts', label: 'Alerts' },
  { to: '/cameras', label: 'Cameras' },
];

export function DashboardLayout() {
  const { user, logout } = useAuth();
  const {
    connected,
    systemHealth,
    recentAlerts,
    activeAlertCount,
    refreshHealth,
    retryDatabase,
  } = useSocket();
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchCameras, setSearchCameras] = useState<CameraType[]>([]);
  const [searchAlerts, setSearchAlerts] = useState<AlertItem[]>([]);
  const [retryingDb, setRetryingDb] = useState(false);

  const profileRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  useEffect(() => {
    if (!searchOpen) return;
    let active = true;
    Promise.all([api.get('/cameras'), api.get('/alerts?limit=15')])
      .then(([camRes, altRes]) => {
        if (!active) return;
        setSearchCameras(camRes.data.data || []);
        setSearchAlerts(altRes.data.data?.items || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [searchOpen]);

  const handleRetryDb = async () => {
    setRetryingDb(true);
    await retryDatabase();
    setRetryingDb(false);
  };

  const ai = systemHealth?.ai;
  const db = systemHealth?.database;

  const aiStatusLabel = ai?.pythonYoloConnected
    ? 'YOLOv8 Online'
    : 'AI Offline';

  const aiStatusTone = ai?.pythonYoloConnected
    ? 'text-[#22C55E]'
    : 'text-[#EF4444]';

  const q = searchQuery.trim().toLowerCase();
  const filteredCameras = q
    ? searchCameras.filter(
        (c) =>
          c.cameraName.toLowerCase().includes(q) ||
          c.location.toLowerCase().includes(q)
      )
    : searchCameras.slice(0, 4);

  const filteredAlerts = q
    ? searchAlerts.filter(
        (a) =>
          a.alertType.toLowerCase().includes(q) ||
          a.cameraName.toLowerCase().includes(q) ||
          a.message.toLowerCase().includes(q)
      )
    : searchAlerts.slice(0, 4);

  return (
    <div className="min-h-screen flex flex-col bg-[#080F1C] text-white">
      {/* FULL-WIDTH HORIZONTAL TOP NAVIGATION BAR (NO VERTICAL SIDEBAR) */}
      <header className="sticky top-0 z-40 w-full bg-[#101B2C]/95 backdrop-blur-md border-b border-slate-800/80">
        <div className="flex h-16 w-full items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* Left: Brand Logo + Real AI Status */}
          <div className="flex items-center gap-4 shrink-0">
            <Link
              to="/"
              className="flex shrink-0 items-center whitespace-nowrap"
            >
              <BrandLogo />
            </Link>

            <button
              type="button"
              onClick={() => refreshHealth()}
              title={ai?.message || 'Check AI service status'}
              className={`hidden sm:inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 hover:opacity-80 transition-opacity ${aiStatusTone}`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  ai?.pythonYoloConnected
                    ? 'bg-[#22C55E]'
                    : 'bg-[#EF4444]'
                }`}
              />
              <span>{aiStatusLabel}</span>
            </button>
          </div>

          {/* Center: Horizontal Navigation Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-1 overflow-x-auto"
          >
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `relative px-3.5 py-2 text-sm font-medium whitespace-nowrap shrink-0 rounded-lg transition-colors ${
                    isActive
                      ? 'text-[#00D4FF] bg-[#00D4FF]/10'
                      : 'text-[#94A3B8] hover:text-white hover:bg-slate-800/60'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span>{item.label}</span>
                    {isActive && (
                      <span className="absolute inset-x-3 -bottom-[1px] h-0.5 bg-[#00D4FF] rounded-full" />
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          {/* Right: Search, Notifications, Settings, Profile Dropdown */}
          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search cameras and alerts"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-[#94A3B8] hover:bg-slate-800 hover:text-white transition-colors"
            >
              <Search className="h-4 w-4" />
            </button>

            {/* Notifications Popover */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label="Notifications"
                className="relative flex h-9 w-9 items-center justify-center rounded-lg text-[#94A3B8] hover:bg-slate-800 hover:text-white transition-colors"
              >
                <Bell className="h-4 w-4" />
                {activeAlertCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#EF4444] px-1 text-[10px] font-mono font-semibold text-white tabular-nums">
                    {activeAlertCount > 99 ? '99+' : activeAlertCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-xl bg-[#142238] border border-slate-700/70 p-3 shadow-2xl z-50">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                    <span className="text-xs font-semibold text-white">
                      Recent Alerts ({activeAlertCount} active)
                    </span>
                    <Link
                      to="/alerts"
                      onClick={() => setNotifOpen(false)}
                      className="text-xs text-[#00D4FF] hover:underline"
                    >
                      View all
                    </Link>
                  </div>
                  <div className="mt-2 space-y-2 max-h-64 overflow-y-auto">
                    {recentAlerts.length === 0 ? (
                      <p className="py-4 text-center text-xs text-[#94A3B8]">
                        No recent alerts recorded.
                      </p>
                    ) : (
                      recentAlerts.map((alert) => (
                        <button
                          key={alert.id}
                          type="button"
                          onClick={() => {
                            setNotifOpen(false);
                            navigate('/alerts');
                          }}
                          className="w-full text-left rounded-lg bg-[#101B2C] p-2.5 hover:bg-slate-800/80 transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-medium text-white truncate">
                              {alert.alertType}
                            </span>
                            <span
                              className={`text-[11px] font-mono uppercase ${
                                alert.severity === 'critical' || alert.severity === 'high'
                                  ? 'text-[#EF4444]'
                                  : 'text-[#F59E0B]'
                              }`}
                            >
                              {alert.severity}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-[#94A3B8] truncate">
                            {alert.cameraName} · {alert.peopleCount} detected
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <Link
              to="/settings"
              aria-label="Settings"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-[#94A3B8] hover:bg-slate-800 hover:text-white transition-colors"
            >
              <Settings className="h-4 w-4" />
            </Link>

            {/* User Profile Dropdown */}
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((o) => !o)}
                className="flex items-center gap-2 rounded-lg border border-slate-800 bg-[#142238] px-2.5 py-1.5 text-sm hover:border-slate-700 transition-colors"
              >
                <span
                  aria-hidden="true"
                  className="flex h-6 w-6 items-center justify-center rounded-md bg-[#00D4FF]/15 text-[11px] font-semibold text-[#00D4FF]"
                >
                  {user?.name?.charAt(0).toUpperCase() || 'U'}
                </span>
                <span className="hidden md:inline max-w-[110px] truncate text-xs font-medium text-white">
                  {user?.name || 'Operator'}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-[#94A3B8]" />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-xl bg-[#142238] border border-slate-700/70 p-2 shadow-2xl z-50">
                  <div className="px-3 py-2 border-b border-slate-800">
                    <p className="text-sm font-medium text-white truncate">{user?.name}</p>
                    <p className="text-xs text-[#94A3B8] truncate">
                      {user?.email} · {user?.role}
                    </p>
                  </div>
                  <Link
                    to="/profile"
                    onClick={() => setProfileMenuOpen(false)}
                    className="mt-1 flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-slate-200 hover:bg-slate-800 transition-colors"
                  >
                    <UserIcon className="h-3.5 w-3.5 text-[#00D4FF]" />
                    <span>Profile &amp; Security</span>
                  </Link>
                  <Link
                    to="/settings"
                    onClick={() => setProfileMenuOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-slate-200 hover:bg-slate-800 transition-colors"
                  >
                    <Settings className="h-3.5 w-3.5 text-[#94A3B8]" />
                    <span>System Settings</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      logout();
                      navigate('/login');
                    }}
                    className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-[#EF4444] hover:bg-red-500/10 transition-colors"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>

            {/* Mobile Nav Drawer Trigger */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((o) => !o)}
              aria-label="Toggle mobile navigation"
              className="flex lg:hidden h-9 w-9 items-center justify-center rounded-lg border border-slate-800 text-slate-300 hover:bg-slate-800"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Tablet / Mobile Compact Horizontal Strip or Dropdown */}
        {mobileMenuOpen && (
          <nav className="lg:hidden border-t border-slate-800 bg-[#101B2C] px-4 py-3 flex flex-wrap gap-2">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `px-3 py-2 text-xs font-medium rounded-lg whitespace-nowrap ${
                    isActive
                      ? 'bg-[#00D4FF]/15 text-[#00D4FF]'
                      : 'text-[#94A3B8] hover:bg-slate-800 hover:text-white'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        )}
      </header>

      {/* Honest Service Connectivity Notice (if MongoDB Atlas is not configured) */}
      {db && !db.connected && (
        <div className="border-b border-amber-500/20 bg-amber-500/10 px-4 py-2 text-xs text-amber-200">
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Database className="h-3.5 w-3.5 shrink-0 text-[#F59E0B]" />
              <span>
                MongoDB Atlas Unavailable ({db.status === 'not_configured' ? 'MONGODB_URI not configured' : 'connection unreachable'}) · Configure MongoDB to use the application.
              </span>
            </div>
            <button
              type="button"
              onClick={handleRetryDb}
              disabled={retryingDb}
              className="inline-flex items-center gap-1.5 rounded-md border border-amber-400/30 bg-amber-500/15 px-2.5 py-1 text-[11px] font-medium text-amber-100 hover:bg-amber-500/25 transition-colors"
            >
              <RefreshCw className={`h-3 w-3 ${retryingDb ? 'animate-spin' : ''}`} />
              <span>{retryingDb ? 'Checking...' : 'Retry Atlas'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Content Viewport */}
      <main className="w-full flex-1 px-4 py-6 sm:px-6 lg:px-8">
        <Outlet />
      </main>

      {/* Clean Enterprise Footer */}
      <footer className="border-t border-slate-800/80 bg-[#101B2C]/70">
        <div className="flex w-full flex-col gap-3 px-4 py-4 text-xs text-[#94A3B8] sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-medium">
              <span className="animated-brand-title">CrowdVision AI</span> v1.0
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Backend: {systemHealth?.backend.status === 'online' ? 'Online' : 'Checking'}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Database: {db?.connected ? 'MongoDB Atlas' : 'Unavailable'}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Socket.IO: {connected ? 'Connected' : 'Reconnecting'}
            </span>
            <span aria-hidden="true">·</span>
            <span>AI Engine: {aiStatusLabel}</span>
          </div>
          <div className="flex items-center gap-4">
            <Link to="/live" className="hover:text-white transition-colors">
              Live Monitoring
            </Link>
            <Link to="/analytics" className="hover:text-white transition-colors">
              Analytics
            </Link>
            <Link to="/settings" className="hover:text-white transition-colors">
              System Health
            </Link>
          </div>
        </div>
      </footer>

      {/* Global Quick Search Modal */}
      <AnimatePresence>
        {searchOpen && (
          <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 p-4 pt-20 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.15 }}
              className="w-full max-w-xl rounded-xl bg-[#142238] border border-slate-700/70 shadow-2xl overflow-hidden"
            >
              <div className="flex items-center gap-3 border-b border-slate-800 px-4 py-3">
                <Search className="h-4 w-4 text-[#94A3B8]" />
                <input
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search cameras, locations, or safety alerts..."
                  className="w-full bg-transparent text-sm text-white placeholder:text-slate-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setSearchOpen(false)}
                  aria-label="Close search"
                  className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="max-h-80 overflow-y-auto p-4 space-y-4">
                <div>
                  <p className="text-xs font-medium text-[#94A3B8] mb-2">Cameras</p>
                  {filteredCameras.length === 0 ? (
                    <p className="text-xs text-slate-500">No matching cameras.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {filteredCameras.map((cam) => (
                        <button
                          key={cam.id}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false);
                            navigate('/cameras');
                          }}
                          className="flex w-full items-center justify-between rounded-lg bg-[#101B2C] px-3 py-2 text-left hover:bg-slate-800 transition-colors"
                        >
                          <div className="flex items-center gap-2.5">
                            <Camera className="h-3.5 w-3.5 text-[#00D4FF]" />
                            <span className="text-xs font-medium text-white">
                              {cam.cameraName}
                            </span>
                            <span className="text-xs text-[#94A3B8]">{cam.location}</span>
                          </div>
                          <span className="text-[11px] font-mono text-slate-300">
                            {cam.status}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <p className="text-xs font-medium text-[#94A3B8] mb-2">Alerts</p>
                  {filteredAlerts.length === 0 ? (
                    <p className="text-xs text-slate-500">No matching alerts.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {filteredAlerts.map((alt) => (
                        <button
                          key={alt.id}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false);
                            navigate('/alerts');
                          }}
                          className="flex w-full items-center justify-between rounded-lg bg-[#101B2C] px-3 py-2 text-left hover:bg-slate-800 transition-colors"
                        >
                          <span className="text-xs text-white truncate pr-2">
                            {alt.alertType} · {alt.cameraName}
                          </span>
                          <span className="text-[11px] font-mono text-[#F59E0B] shrink-0">
                            {alt.severity}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
