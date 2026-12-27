import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, AlertCircle, MapPin, Phone, ShieldCheck } from 'lucide-react';
import { supabase } from './lib/supabase';
import { isPengurusRole } from './utils/roles';
import { applySiteTheme, getCachedSiteTheme } from './utils/themes';
import Navbar from './components/Navbar';
import PublicHome from './components/PublicHome';

const AuthModal = lazy(() => import('./components/AuthModal'));
const AnnouncementsPage = lazy(() => import('./components/AnnouncementsPage'));
const FinancePage = lazy(() => import('./components/FinancePage'));
const RegulationsPage = lazy(() => import('./components/RegulationsPage'));
const CitizenPortal = lazy(() => import('./components/CitizenPortal'));
const AdminPanel = lazy(() => import('./components/AdminPanel'));

const VALID_TABS = new Set([
  'beranda',
  'pengumuman',
  'keuangan',
  'peraturan',
  'portal-warga',
  'admin',
]);

function getInitialTab() {
  const hash = window.location.hash.replace('#', '').trim();
  return VALID_TABS.has(hash) ? hash : 'beranda';
}

export default function App() {
  const [activeTab, setActiveTab] = useState(getInitialTab);
  const [authModalMode, setAuthModalMode] = useState(null);
  const [pendingAnnouncementId, setPendingAnnouncementId] = useState(null);
  const [toast, setToast] = useState(null);

  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);

  const [rtProfile, setRtProfile] = useState(null);
  const [officials, setOfficials] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [cashLedger, setCashLedger] = useState([]);
  const [regulations, setRegulations] = useState([]);
  const [publicLoading, setPublicLoading] = useState(true);

  const notify = useCallback((message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  const navigate = useCallback((tab) => {
    const next = VALID_TABS.has(tab) ? tab : 'beranda';
    setActiveTab(next);
    window.location.hash = next;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenAnnouncementFromHome = useCallback(
    (announcementId) => {
      setPendingAnnouncementId(announcementId);
      navigate('pengumuman');
    },
    [navigate]
  );

  useEffect(() => {
    applySiteTheme(getCachedSiteTheme());
  }, []);

  useEffect(() => {
    if (rtProfile?.site_theme) {
      applySiteTheme(rtProfile.site_theme);
    }
  }, [rtProfile?.site_theme]);

  useEffect(() => {
    const onHashChange = () => setActiveTab(getInitialTab());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const canViewCash = Boolean(profile?.is_verified || isPengurusRole(profile?.role));

  const fetchPublicData = useCallback(async () => {
    setPublicLoading(true);
    try {
      const [rtRes, offRes, annRes, regRes] = await Promise.all([
        supabase.from('rt_profile').select('*').eq('id', 1).maybeSingle(),
        supabase
          .from('officials')
          .select('*')
          .eq('is_active', true)
          .order('display_order', { ascending: true }),
        supabase
          .from('announcements')
          .select('*')
          .eq('is_published', true)
          .order('is_pinned', { ascending: false })
          .order('published_at', { ascending: false }),
        supabase
          .from('regulations')
          .select('*')
          .order('display_order', { ascending: true }),
      ]);

      if (rtRes.data) setRtProfile(rtRes.data);
      setOfficials(offRes.data || []);
      setAnnouncements(annRes.data || []);
      setRegulations(regRes.data || []);
    } catch (err) {
      notify(err.message || 'Gagal memuat data publik RT 003.', 'error');
    } finally {
      setPublicLoading(false);
    }
  }, [notify]);

  const fetchCashLedger = useCallback(async () => {
    const { data, error } = await supabase
      .from('cash_ledger')
      .select('*')
      .order('transaction_date', { ascending: false });
    if (!error) {
      setCashLedger(data || []);
    }
  }, []);

  const refreshAllData = useCallback(async () => {
    await fetchPublicData();
    if (canViewCash) {
      await fetchCashLedger();
    }
  }, [fetchPublicData, fetchCashLedger, canViewCash]);

  const fetchUserProfile = useCallback(async (userId) => {
    if (!userId) {
      setProfile(null);
      return;
    }
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();
    setProfile(data || null);
  }, []);

  useEffect(() => {
    fetchPublicData();

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session || null);
      if (data.session?.user?.id) {
        fetchUserProfile(data.session.user.id);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession || null);
      if (nextSession?.user?.id) {
        fetchUserProfile(nextSession.user.id);
      } else {
        setProfile(null);
      }
    });

    return () => subscription.unsubscribe();
  }, [fetchPublicData, fetchUserProfile]);

  useEffect(() => {
    if (canViewCash) {
      fetchCashLedger();
    } else {
      setCashLedger([]);
    }
  }, [canViewCash, fetchCashLedger]);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setProfile(null);
    setCashLedger([]);
    notify('Anda telah keluar dari akun.', 'success');
    if (activeTab === 'admin') {
      navigate('beranda');
    }
  };

  const cashSummary = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const row of cashLedger) {
      const val = Number(row.amount || 0);
      if (row.type === 'pemasukan') income += val;
      else expense += val;
    }
    return { income, expense, balance: income - expense };
  }, [cashLedger]);

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-800">
      <Navbar
        activeTab={activeTab}
        onNavigate={navigate}
        user={session?.user || null}
        profile={profile}
        onOpenAuth={(mode) => setAuthModalMode(mode)}
        onSignOut={handleSignOut}
      />

      {/* Toast Notification (lifted above mobile bottom navigation bar) */}
      {toast && (
        <div className="fixed bottom-20 left-4 right-4 z-50 sm:left-auto sm:right-5 sm:max-w-sm md:bottom-5">
          <div
            className={`flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-xs font-semibold shadow-lg sm:text-sm ${
              toast.type === 'error'
                ? 'border-rose-200 bg-rose-50 text-rose-800'
                : 'border-emerald-200 bg-emerald-50 text-emerald-900'
            }`}
          >
            {toast.type === 'error' ? (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            )}
            <span>{toast.message}</span>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-3.5 pt-4 sm:px-6 sm:pt-6 lg:px-8">
        {publicLoading && !rtProfile ? (
          <div className="flex min-h-[50vh] items-center justify-center">
            <div className="text-center">
              <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-emerald-200 border-t-emerald-600" />
              <p className="mt-3 text-sm font-semibold text-slate-500">
                Memuat Portal RT 003 / RW 06...
              </p>
            </div>
          </div>
        ) : (
          <div key={activeTab} className="page-enter">
            <Suspense
              fallback={
                <div className="flex min-h-[38vh] items-center justify-center">
                  <div className="text-center">
                    <div className="mx-auto h-9 w-9 animate-spin rounded-full border-4 border-emerald-200 border-t-emerald-600" />
                    <p className="mt-2.5 text-xs font-semibold text-slate-500">
                      Memuat halaman...
                    </p>
                  </div>
                </div>
              }
            >
              {activeTab === 'beranda' && (
                <PublicHome
                  rtProfile={rtProfile}
                  officials={officials}
                  announcements={announcements}
                  cashSummary={cashSummary}
                  canViewCash={canViewCash}
                  onNavigate={navigate}
                  onOpenAnnouncement={handleOpenAnnouncementFromHome}
                  onOpenAuth={(mode) => setAuthModalMode(mode)}
                  user={session?.user || null}
                />
              )}

              {activeTab === 'pengumuman' && (
                <AnnouncementsPage
                  announcements={announcements}
                  initialSelectedId={pendingAnnouncementId}
                  onClearInitialSelected={() => setPendingAnnouncementId(null)}
                />
              )}

              {activeTab === 'keuangan' && (
                <FinancePage
                  rtProfile={rtProfile}
                  officials={officials}
                  cashLedger={cashLedger}
                  user={session?.user || null}
                  canViewCash={canViewCash}
                  onNavigate={navigate}
                  onOpenAuth={(mode) => setAuthModalMode(mode)}
                  onNotify={notify}
                />
              )}

              {activeTab === 'peraturan' && (
                <RegulationsPage regulations={regulations} rtProfile={rtProfile} />
              )}

              {activeTab === 'portal-warga' && (
                <CitizenPortal
                  user={session?.user || null}
                  profile={profile}
                  rtProfile={rtProfile}
                  officials={officials}
                  onOpenAuth={(mode) => setAuthModalMode(mode)}
                  onRefreshProfile={() => fetchUserProfile(session?.user?.id)}
                  onRefreshPublic={fetchPublicData}
                  onNotify={notify}
                />
              )}

              {activeTab === 'admin' && (
                <AdminPanel
                  user={session?.user || null}
                  profile={profile}
                  rtProfile={rtProfile}
                  officials={officials}
                  announcements={announcements}
                  cashLedger={cashLedger}
                  cashSummary={cashSummary}
                  onRefreshPublic={refreshAllData}
                  onNotify={notify}
                />
              )}
            </Suspense>
          </div>
        )}
      </main>

      {/* Footer (extra bottom padding on mobile so bottom navigation bar never overlaps) */}
      <footer className="mt-auto border-t border-emerald-100 bg-white pb-20 md:pb-0">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-4 px-4 py-8 text-xs text-slate-500 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div>
            <p className="text-sm font-extrabold text-slate-900">
              RT {rtProfile?.rt_number || '003'} / RW {rtProfile?.rw_number || '06'} —{' '}
              {rtProfile?.housing_name || 'Perumahan Taman Cipondoh Permai'}
            </p>
            <p className="mt-1 flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-emerald-600" />
              <span>
                Sekretariat: {rtProfile?.secretariat_address || 'Jalan Gitar Blok E Nomor 11'},
                Kel. {rtProfile?.kelurahan || 'Cipondoh'}, {rtProfile?.kota || 'Kota Tangerang'}
              </span>
            </p>
          </div>
          <div className="flex flex-col gap-1 sm:items-end">
            <p className="flex items-center gap-1.5 font-semibold text-slate-700">
              <Phone className="h-3.5 w-3.5 text-emerald-600" />
              Ketua RT: {rtProfile?.phone_ketua || '0812-8853-0574'} • Sekretaris:{' '}
              {rtProfile?.phone_sekretaris || '0822-19000-662'}
            </p>
            <p className="flex items-center gap-1 text-[11px] text-emerald-700">
              <ShieldCheck className="h-3.5 w-3.5" />
              Privasi data warga dilindungi autentikasi & Row-Level Security Supabase
            </p>
          </div>
        </div>
      </footer>

      {/* Auth Modal */}
      {authModalMode && (
        <Suspense fallback={null}>
          <AuthModal
            initialMode={authModalMode}
            onClose={() => setAuthModalMode(null)}
            onSuccess={(msg) => {
              notify(msg, 'success');
              if (activeTab === 'beranda') {
                navigate('portal-warga');
              }
            }}
          />
        </Suspense>
      )}
    </div>
  );
}
