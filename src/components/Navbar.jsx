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
    { id: 'beranda', label: 'Beranda', icon: Building2 },
    { id: 'pengumuman', label: 'Pengumuman', icon: Megaphone },
    { id: 'keuangan', label: 'Kas & IPL', icon: Wallet },
    { id: 'peraturan', label: 'AD/ART', icon: BookOpen },
    { id: 'portal-warga', label: 'Portal Warga', icon: Lock, privateTag: true },
  ];

  if (isPengurus) {
    navItems.push({ id: 'admin', label: 'Panel Admin', icon: ShieldCheck, adminTag: true });
  }

  const handleSelect = (id) => {
    onNavigate(id);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-emerald-100 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        {/* Brand */}
        <button
          type="button"
          onClick={() => handleSelect('beranda')}
          className="flex items-center gap-3 text-left focus:outline-none"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-teal-600 text-white shadow-sm">
            <span className="text-sm font-extrabold tracking-tight">003</span>
          </div>
          <div>
            <p className="text-sm font-extrabold leading-tight text-slate-900 sm:text-base">
              RT 003 / RW 06
            </p>
            <p className="text-xs font-medium text-emerald-700">
              Taman Cipondoh Permai
            </p>
          </div>
        </button>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-1 md:flex">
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

        {/* Auth Controls */}
        <div className="hidden items-center gap-2 md:flex">
          {user ? (
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-2 rounded-lg border border-emerald-100 bg-emerald-50/70 px-3 py-1.5">
                <UserCheck className="h-4 w-4 text-emerald-700" />
                <div className="max-w-[140px] truncate text-xs">
                  <p className="truncate font-bold text-slate-800">
                    {profile?.full_name || user.email}
                  </p>
                  <p className="text-[11px] font-semibold text-emerald-700">
                    {roleMeta.label}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                title="Keluar"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
              >
                <LogOut className="h-4 w-4" />
                <span>Keluar</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
            >
              <LogIn className="h-4 w-4" />
              <span>Masuk / Daftar</span>
            </button>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="inline-flex items-center justify-center rounded-lg p-2 text-slate-600 hover:bg-emerald-50 hover:text-emerald-800 md:hidden"
          aria-label="Menu navigasi"
        >
          {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-emerald-100 bg-white px-4 pb-4 pt-2 md:hidden">
          <div className="flex flex-col gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  className={`flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-semibold ${
                    active
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-700 hover:bg-emerald-50'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
          <div className="mt-3 border-t border-slate-100 pt-3">
            {user ? (
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-slate-800">
                    {profile?.full_name || user.email}
                  </p>
                  <p className="text-xs font-semibold text-emerald-700">
                    {roleMeta.label}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onSignOut();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700"
                >
                  <LogOut className="h-4 w-4" />
                  Keluar
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenAuth('login');
                }}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white"
              >
                <LogIn className="h-4 w-4" />
                Masuk / Daftar Akun Warga
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
