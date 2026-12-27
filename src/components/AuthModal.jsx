import { useState } from 'react';
import {
  X,
  Lock,
  Mail,
  User,
  Home,
  Phone,
  ShieldAlert,
  CheckCircle2,
  CreditCard,
  Calendar,
  KeyRound,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import {
  formatLoginEmailFromIdentifier,
  invokeResidentAuth,
} from '../utils/residents';
import { useModalBehavior } from '../utils/useModalBehavior';

export default function AuthModal({ initialMode = 'login', onClose, onSuccess }) {
  // 'login' | 'activate' | 'register_email'
  const [mode, setMode] = useState(
    initialMode === 'register' ? 'activate' : initialMode
  );

  // Login fields (NIK or Email)
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  // NIK Activation fields
  const [nik, setNik] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Backup Email Registration fields
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [houseCode, setHouseCode] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  useModalBehavior(true, loading ? undefined : onClose);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);

    try {
      if (mode === 'login') {
        const loginEmail = formatLoginEmailFromIdentifier(identifier);
        if (!loginEmail || !loginEmail.includes('@')) {
          throw new Error(
            'Masukkan NIK 16 digit yang terdaftar atau alamat Email yang valid.'
          );
        }
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: loginEmail,
          password,
        });
        if (signInError) throw signInError;
        onSuccess?.('Berhasil masuk ke Portal RT 003 / RW 06.');
        onClose();
      } else if (mode === 'activate') {
        const cleanNik = nik.replace(/\D/g, '');
        if (!/^\d{16}$/.test(cleanNik)) {
          throw new Error('NIK harus terdiri dari tepat 16 digit angka.');
        }
        if (!birthDate) {
          throw new Error('Tanggal lahir sesuai Kartu Keluarga wajib diisi.');
        }
        if (password.length < 6) {
          throw new Error('Kata sandi baru minimal 6 karakter.');
        }
        if (password !== confirmPassword) {
          throw new Error('Konfirmasi kata sandi tidak cocok.');
        }

        const res = await invokeResidentAuth({
          action: 'activate',
          nik: cleanNik,
          birth_date: birthDate,
          password,
        });

        // Auto sign-in immediately after verified activation
        const { error: loginErr } = await supabase.auth.signInWithPassword({
          email: res.login_email,
          password,
        });
        if (loginErr) throw loginErr;

        onSuccess?.(
          `Aktivasi berhasil! Selamat datang, ${res.full_name}. Akun Anda otomatis terverifikasi.`
        );
        onClose();
      } else {
        // Backup email registration (for residents not yet entered in KK table)
        if (!fullName.trim()) throw new Error('Nama lengkap wajib diisi.');
        if (password.length < 6) throw new Error('Kata sandi minimal 6 karakter.');

        const { data, error: signUpError } = await supabase.auth.signUp({
          email: identifier.trim(),
          password,
          options: {
            data: {
              full_name: fullName.trim(),
              phone: phone.trim(),
              requested_house_code: houseCode.trim(),
            },
          },
        });
        if (signUpError) throw signUpError;

        if (data?.session) {
          onSuccess?.(
            'Pendaftaran berhasil! Pengurus RT akan memverifikasi akun Anda.'
          );
          onClose();
        } else {
          setInfo(
            'Akun berhasil dibuat! Cek email Anda untuk konfirmasi, lalu masuk menggunakan email & kata sandi tersebut.'
          );
          setMode('login');
        }
      }
    } catch (err) {
      const msg = err?.message || 'Terjadi kesalahan saat memproses autentikasi.';
      if (msg.toLowerCase().includes('invalid login credentials')) {
        setError(
          'NIK/Email atau kata sandi salah. Jika baru pertama kali masuk pakai NIK, silakan pilih tab "Aktivasi NIK" terlebih dahulu.'
        );
      } else if (msg.toLowerCase().includes('email not confirmed')) {
        setError('Email belum dikonfirmasi. Silakan cek kotak masuk / folder spam email Anda.');
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={() => {
        if (!loading) onClose?.();
      }}
      className="modal-backdrop-enter fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="modal-panel-enter relative max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white shadow-2xl"
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-emerald-700 to-teal-700 px-6 py-5 text-white">
          <button
            type="button"
            onClick={onClose}
            className="absolute right-4 top-4 rounded-lg p-1 text-emerald-100 hover:bg-white/10 hover:text-white"
            aria-label="Tutup"
          >
            <X className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-2 text-emerald-200">
            <Lock className="h-4 w-4" />
            <span className="text-xs font-semibold uppercase tracking-wider">
              Akses Warga RT 003 / RW 06
            </span>
          </div>
          <h2 className="mt-1 text-xl font-extrabold">
            {mode === 'login'
              ? 'Masuk dengan NIK atau Email'
              : mode === 'activate'
              ? 'Aktivasi Akun Warga (Pakai NIK)'
              : 'Daftar Cadangan via Email'}
          </h2>
          <p className="mt-1 text-xs text-emerald-100">
            {mode === 'activate'
              ? 'Khusus anggota KK RT 003 (usia ≥17 th / menikah). Verifikasi otomatis pakai NIK & Tanggal Lahir tanpa perlu email.'
              : 'Data keluarga, laporan kas RT, tagihan IPL pribadi, dan permohonan surat dilindungi enkripsi & RLS Supabase.'}
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 border-b border-slate-100 bg-slate-50 p-1.5">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`rounded-lg py-2 text-sm font-bold transition ${
              mode === 'login'
                ? 'bg-white text-emerald-700 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            Masuk
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('activate');
              setError('');
              setInfo('');
            }}
            className={`rounded-lg py-2 text-sm font-bold transition ${
              mode === 'activate'
                ? 'bg-white text-emerald-700 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            Aktivasi NIK
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {info && (
            <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{info}</span>
            </div>
          )}

          {mode === 'login' && (
            <>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  NIK (16 Digit) atau Email *
                </label>
                <div className="relative">
                  <CreditCard className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="367105... atau nama@email.com"
                    className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Kata Sandi *
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan kata sandi Anda"
                    className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                  />
                </div>
              </div>
            </>
          )}

          {mode === 'activate' && (
            <>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  NIK sesuai Kartu Keluarga (16 Digit) *
                </label>
                <div className="relative">
                  <CreditCard className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    required
                    maxLength={16}
                    value={nik}
                    onChange={(e) => setNik(e.target.value.replace(/\D/g, ''))}
                    placeholder="Masukkan 16 digit NIK Anda"
                    className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 font-mono text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Tanggal Lahir sesuai KK *
                </label>
                <div className="relative">
                  <Calendar className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="date"
                    required
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Buat Kata Sandi Baru *
                  </label>
                  <div className="relative">
                    <KeyRound className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Min. 6 karakter"
                      className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Ulangi Kata Sandi *
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Ulangi sandi"
                      className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            </>
          )}

          {mode === 'register_email' && (
            <>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nama Lengkap *
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Contoh: Budi Santoso"
                    className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Blok / No. Rumah *
                  </label>
                  <div className="relative">
                    <Home className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      required
                      value={houseCode}
                      onChange={(e) => setHouseCode(e.target.value)}
                      placeholder="Jl. Gitar Blok E/05"
                      className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    No. HP / WA
                  </label>
                  <div className="relative">
                    <Phone className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="0812-xxxx-xxxx"
                      className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Alamat Email *
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="nama@email.com"
                    className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Kata Sandi *
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm"
                  />
                </div>
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading
              ? 'Memproses...'
              : mode === 'login'
              ? 'Masuk Sekarang'
              : mode === 'activate'
              ? 'Aktivasi & Masuk Otomatis'
              : 'Daftar via Email'}
          </button>

          <div className="border-t border-slate-100 pt-3 text-center text-[11px] text-slate-500">
            {mode !== 'register_email' ? (
              <p>
                Warga baru & NIK belum tercatat di KK RT 003?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('register_email');
                    setError('');
                  }}
                  className="font-bold text-emerald-700 hover:underline"
                >
                  Daftar cadangan via Email
                </button>
              </p>
            ) : (
              <p>
                Sudah terdata di Kartu Keluarga RT 003?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('activate');
                    setError('');
                  }}
                  className="font-bold text-emerald-700 hover:underline"
                >
                  Kembali ke Aktivasi NIK
                </button>
              </p>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
