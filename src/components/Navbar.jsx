import { useState } from 'react';
import {
  Building2,
  Megaphone,
  Wallet,
  BookOpen,
  Lock,
  ShieldCheck,
  LogIn,
  LogOut,
  Menu,
  X,
  UserCheck,
} from 'lucide-react';
import { getRoleMeta, isPengurusRole } from '../utils/roles';

export default function Navbar({
  activeTab,
  onNavigate,
  user,
  profile,
  onOpenAuth,
  onSignOut,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const isPengurus = isPengurusRole(profile?.role);
  const roleMeta = getRoleMeta(profile?.role);

  const navItems = [
    { id: 'beranda', label: 'Beranda', shortLabel: 'Beranda', icon: Building2 },
    { id: 'pengumuman', label: 'Pengumuman', shortLabel: 'Info', icon: Megaphone },
    { id: 'keuangan', label: 'Kas & IPL', shortLabel: 'Kas/IPL', icon: Wallet },
    { id: 'peraturan', label: 'AD/ART', shortLabel: 'AD/ART', icon: BookOpen },
    { id: 'portal-warga', label: 'Portal Warga', shortLabel: 'Warga', icon: Lock, privateTag: true },
  ];

  if (isPengurus) {
    navItems.push({
      id: 'admin',
      label: 'Panel Admin',
      shortLabel: 'Admin',
      icon: ShieldCheck,
      adminTag: true,
    });
  }

  const handleSelect = (id) => {
    onNavigate(id);
    setMobileOpen(false);
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-emerald-100 bg-white/92 backdrop-blur-md">
        <div className="site-top-bar h-[3px] w-full bg-gradient-to-r from-emerald-600 via-teal-500 to-emerald-700" />
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3.5 py-2.5 sm:px-6 sm:py-3 lg:px-8">
          {/* Brand */}
          <button
            type="button"
            onClick={() => handleSelect('beranda')}
            className="flex min-w-0 items-center gap-2.5 text-left focus:outline-none sm:gap-3"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-teal-600 text-white shadow-sm sm:h-10 sm:w-10">
              <span className="text-xs font-extrabold tracking-tight sm:text-sm">003</span>
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold leading-tight text-slate-900 sm:text-base">
                RT 003 / RW 06
              </p>
              <p className="truncate text-[11px] font-medium text-emerald-700 sm:text-xs">
                Taman Cipondoh Permai
              </p>
            </div>
          </button>

          {/* Desktop & Landscape Tablet Nav */}
          <nav className="hidden items-center gap-1 lg:flex">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition ${
                    active
                      ? item.adminTag
                        ? 'bg-teal-700 text-white shadow-sm'
                        : 'bg-emerald-600 text-white shadow-sm'
                      : item.adminTag
                      ? 'text-teal-800 hover:bg-teal-50'
                      : 'text-slate-600 hover:bg-emerald-50 hover:text-emerald-800'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Tablet Compact Nav (md to lg) */}
          <nav className="hidden items-center gap-1 md:flex lg:hidden">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                    active
                      ? item.adminTag
                        ? 'bg-teal-700 text-white shadow-sm'
                        : 'bg-emerald-600 text-white shadow-sm'
                      : item.adminTag
                      ? 'text-teal-800 hover:bg-teal-50'
                      : 'text-slate-600 hover:bg-emerald-50 hover:text-emerald-800'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.shortLabel}</span>
                </button>
              );
            })}
          </nav>

          {/* Desktop & Tablet Auth Controls */}
          <div className="hidden items-center gap-2 md:flex">
            {user ? (
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-2 rounded-lg border border-emerald-100 bg-emerald-50/70 px-2.5 py-1.5">
                  <UserCheck className="h-4 w-4 shrink-0 text-emerald-700" />
                  <div className="max-w-[115px] truncate text-xs lg:max-w-[140px]">
                    <p className="truncate font-bold text-slate-800">
                      {profile?.full_name || user.email}
                    </p>
                    <p className="truncate text-[10px] font-semibold text-emerald-700">
                      {roleMeta.label}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onSignOut}
                  title="Keluar"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                >
                  <LogOut className="h-4 w-4" />
                  <span className="hidden lg:inline">Keluar</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 lg:px-4 lg:text-sm"
              >
                <LogIn className="h-4 w-4" />
                <span>Masuk</span>
              </button>
            )}
          </div>

          {/* Mobile Quick Auth + Menu Button */}
          <div className="flex items-center gap-1.5 md:hidden">
            {!user ? (
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Masuk</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setMobileOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-800"
              >
                <UserCheck className="h-3.5 w-3.5" />
                <span className="max-w-[90px] truncate">
                  {(profile?.full_name || 'Akun').split(' ')[0]}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="inline-flex items-center justify-center rounded-lg p-1.5 text-slate-600 hover:bg-emerald-50 hover:text-emerald-800"
              aria-label="Menu akun"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Drawer */}
        {mobileOpen && (
          <div className="border-t border-emerald-100 bg-white px-4 pb-4 pt-3 shadow-lg md:hidden">
            {user && (
              <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-emerald-100 bg-emerald-50/70 p-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-extrabold text-slate-900">
                    {profile?.full_name || user.email}
                  </p>
                  <p className="text-xs font-bold text-emerald-700">{roleMeta.label}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onSignOut();
                  }}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-bold text-rose-700"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Keluar
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 gap-1.5">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-bold ${
                      active
                        ? item.adminTag
                          ? 'bg-teal-700 text-white'
                          : 'bg-emerald-600 text-white'
                        : 'bg-slate-50 text-slate-700 hover:bg-emerald-50'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </header>

      {/* Mobile Native-Style Bottom Navigation Bar */}
      <nav
        aria-label="Navigasi bawah mobile"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-emerald-100 bg-white/95 shadow-[0_-4px_16px_rgba(15,23,42,0.06)] backdrop-blur-md md:hidden pb-safe"
      >
        <div
          className={`mx-auto grid max-w-lg px-1 pt-1.5 ${
            navItems.length >= 6 ? 'grid-cols-6' : 'grid-cols-5'
          }`}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 transition ${
                  active
                    ? item.adminTag
                      ? 'text-teal-700'
                      : 'text-emerald-700'
                    : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                <span
                  className={`flex h-7 w-10 items-center justify-center rounded-full transition ${
                    active
                      ? item.adminTag
                        ? 'bg-teal-100 text-teal-800'
                        : 'bg-emerald-100 text-emerald-800'
                      : ''
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <span className="truncate text-[10px] font-bold leading-tight">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
