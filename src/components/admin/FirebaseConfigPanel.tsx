import React, { useState } from 'react';
import { User } from 'firebase/auth';
import {
  Database,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  ShieldCheck,
  Lock,
  Gauge,
  LogIn,
  LogOut,
  Shield,
} from 'lucide-react';
import { DatabaseMode } from '../../types/admin';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  getProvisionedFirebaseInfo,
  signInWithGooglePopup,
  signOutFirebase,
  testFirestoreConnection,
} from '../../lib/firebase';
import { FIRESTORE_COLLECTIONS, seedFirestoreIfEmpty } from '../../lib/firestoreSync';

interface FirebaseConfigPanelProps {
  authUser: User | null;
  authReady: boolean;
  isCloudAdmin: boolean;
  dbMode: DatabaseMode;
  dbStatusMessage: string;
  lastSyncAt: string | null;
  canManageSystem?: boolean;
  counts: {
    tenants: number;
    applications: number;
    games: number;
    invoices: number;
    events: number;
    admins?: number;
  };
  onReconnectFirestore: () => void;
}

export const FirebaseConfigPanel: React.FC<FirebaseConfigPanelProps> = ({
  authUser,
  authReady,
  isCloudAdmin,
  dbMode,
  dbStatusMessage,
  lastSyncAt,
  canManageSystem = true,
  counts,
  onReconnectFirestore,
}) => {
  const provisioned = getProvisionedFirebaseInfo();
  const [testing, setTesting] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{ ok: boolean; msg: string } | null>(null);

  const handleSignIn = async () => {
    setAuthBusy(true);
    setStatusBanner(null);
    try {
      const signedIn = await signInWithGooglePopup();
      setStatusBanner({
        ok: true,
        msg: `Masuk sebagai ${signedIn.email || signedIn.uid}. Menyambungkan Cloud Firestore...`,
      });
      onReconnectFirestore();
    } catch (err) {
      setStatusBanner({
        ok: false,
        msg: err instanceof Error ? err.message : 'Login Google dibatalkan atau gagal.',
      });
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    setStatusBanner(null);
    try {
      await signOutFirebase();
      setStatusBanner({
        ok: true,
        msg: 'Berhasil keluar dari akun Google. Aplikasi kembali ke Mode Lokal.',
      });
      onReconnectFirestore();
    } catch (err) {
      setStatusBanner({
        ok: false,
        msg: err instanceof Error ? err.message : 'Gagal keluar dari sesi Firebase.',
      });
    } finally {
      setAuthBusy(false);
    }
  };

  const handleTestAndSeed = async () => {
    if (!canManageSystem) return;
    setTesting(true);
    setStatusBanner(null);
    try {
      const conn = await testFirestoreConnection();
      if (!conn.ok) {
        setStatusBanner({ ok: false, msg: conn.message });
        setTesting(false);
        return;
      }
      if (!authUser) {
        setStatusBanner({
          ok: true,
          msg: `${conn.message} Silakan masuk dengan akun Google Admin (${BOOTSTRAPPED_ADMIN_EMAIL}) untuk sinkronisasi & seed data.`,
        });
        setTesting(false);
        return;
      }
      const res = await seedFirestoreIfEmpty(false);
      setStatusBanner({ ok: res.ok, msg: res.message });
      if (res.ok) onReconnectFirestore();
    } catch (err) {
      setStatusBanner({
        ok: false,
        msg: err instanceof Error ? err.message : 'Gagal menguji koneksi Firestore.',
      });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="space-y-6">
      {!canManageSystem && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-300 flex items-center gap-2">
          <Lock className="w-4 h-4 shrink-0" />
          <span>
            Hak uji &amp; seed koleksi Firestore dibatasi untuk admin simulasi saat ini.
          </span>
        </div>
      )}

      {/* Connection & Authentication Status Card */}
      <section className="rounded-xl border border-[#333E59] bg-[#1E2433] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              {dbMode === 'firestore' ? (
                <span className="inline-flex items-center gap-1.5 text-teal-400">
                  <CheckCircle2 className="w-4 h-4" /> Firestore Live Terhubung
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-amber-400">
                  <Database className="w-4 h-4" /> Mode Lokal (localStorage Fallback)
                </span>
              )}
              {lastSyncAt && (
                <>
                  <span className="text-slate-600">·</span>
                  <span className="text-slate-400 font-mono tabular-nums">
                    Sinkron terakhir: {new Date(lastSyncAt).toLocaleTimeString('id-ID')}
                  </span>
                </>
              )}
            </div>
            <h2 className="text-base font-bold text-slate-100">
              Firebase Authentication &amp; Cloud Firestore
            </h2>
            <p className="text-xs text-slate-400">{dbStatusMessage}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {authReady && !authUser ? (
              <button
                type="button"
                disabled={authBusy}
                onClick={handleSignIn}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 text-xs font-bold cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                {authBusy ? 'Membuka Google...' : 'Masuk dengan Google'}
              </button>
            ) : authUser ? (
              <button
                type="button"
                disabled={authBusy}
                onClick={handleSignOut}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#333E59] bg-[#232A3D] hover:bg-[#2A3248] text-slate-200 text-xs font-semibold cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" /> Keluar ({authUser.email})
              </button>
            ) : null}

            <button
              type="button"
              disabled={testing || !canManageSystem}
              onClick={handleTestAndSeed}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#333E59] bg-[#232A3D] hover:bg-[#2A3248] disabled:opacity-40 disabled:cursor-not-allowed text-slate-100 text-xs font-semibold cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${testing ? 'animate-spin' : ''}`} />
              {testing ? 'Menguji...' : 'Uji Koneksi & Seed Koleksi'}
            </button>
          </div>
        </div>

        {/* Auth Role Banner */}
        <div className="rounded-lg border border-[#333E59] bg-[#141824] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-slate-300">
            <Shield className="w-4 h-4 text-amber-400 shrink-0" />
            {authUser ? (
              <span>
                Masuk sebagai <strong>{authUser.displayName || authUser.email}</strong> (
                <code className="text-cyan-300">{authUser.email}</code>) · Peran Cloud:{' '}
                <strong className={isCloudAdmin ? 'text-teal-400' : 'text-amber-400'}>
                  {isCloudAdmin ? 'Admin Penuh' : 'Mitra Terverifikasi'}
                </strong>
              </span>
            ) : (
              <span>
                Belum login Firebase. Masuk dengan akun Google Admin (
                <code className="text-cyan-300">{BOOTSTRAPPED_ADMIN_EMAIL}</code>) untuk sinkronisasi penuh ke Cloud Firestore.
              </span>
            )}
          </div>
          <span className="font-mono text-[11px] text-slate-400">
            Project: {provisioned.projectId}
          </span>
        </div>

        {statusBanner && (
          <div
            className={`rounded-lg border px-3.5 py-2.5 text-xs flex items-start gap-2 ${
              statusBanner.ok
                ? 'border-teal-500/30 bg-teal-500/10 text-teal-300'
                : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
            }`}
          >
            {statusBanner.ok ? (
              <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            )}
            <span className="break-words">{statusBanner.msg}</span>
          </div>
        )}

        {/* Synced Collections Summary */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-1">
          {[
            { name: FIRESTORE_COLLECTIONS.tenants, count: counts.tenants, label: 'Tenant Aktif' },
            {
              name: FIRESTORE_COLLECTIONS.partnerApplications,
              count: counts.applications,
              label: 'Pengajuan Mitra',
            },
            { name: FIRESTORE_COLLECTIONS.games, count: counts.games, label: 'Katalog Game' },
            { name: FIRESTORE_COLLECTIONS.invoices, count: counts.invoices, label: 'Invoice' },
            { name: FIRESTORE_COLLECTIONS.events, count: counts.events, label: 'Event Log' },
            {
              name: FIRESTORE_COLLECTIONS.adminUsers,
              count: counts.admins ?? 0,
              label: 'Operator Admin',
            },
          ].map((col) => (
            <div
              key={col.name}
              className="rounded-lg border border-[#333E59] bg-[#141824] px-3 py-2.5"
            >
              <div className="font-mono text-[11px] font-semibold text-amber-400 truncate">
                /{col.name}
              </div>
              <div className="text-lg font-bold text-slate-100 font-mono tabular-nums mt-0.5">
                {col.count}
              </div>
              <div className="text-[11px] text-slate-400">{col.label}</div>
            </div>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Provisioned Firebase Project Details */}
        <section className="xl:col-span-6 rounded-xl border border-[#333E59] bg-[#1E2433] p-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-slate-100">
              Konfigurasi Proyek Firebase Terpasang
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Terhubung ke database Cloud Firestore proyek{' '}
              <code className="text-amber-400">{provisioned.projectId}</code> dengan ID database eksplisit.
            </p>
          </div>

          <div className="divide-y divide-[#333E59] border border-[#333E59] rounded-lg overflow-hidden text-xs">
            {[
              { label: 'Project ID', value: provisioned.projectId },
              { label: 'Firestore Database ID', value: provisioned.firestoreDatabaseId },
              { label: 'Auth Domain', value: provisioned.authDomain },
              { label: 'Storage Bucket', value: provisioned.storageBucket },
              { label: 'Web App ID', value: provisioned.appId },
            ].map((row) => (
              <div
                key={row.label}
                className="px-3.5 py-2.5 flex items-center justify-between gap-3 bg-[#141824]"
              >
                <span className="text-slate-400 font-medium shrink-0">{row.label}</span>
                <span className="font-mono text-[11px] text-slate-100 truncate">{row.value}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Security Rules & Production Best Practices */}
        <section className="xl:col-span-6 rounded-xl border border-[#333E59] bg-[#1E2433] p-5 space-y-3">
          <h3 className="text-sm font-bold text-slate-100">
            Keamanan Rules &amp; Efisiensi Cloud Firestore
          </h3>

          <div className="space-y-2.5 text-xs text-slate-400 leading-relaxed">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
              <div>
                <strong className="text-slate-100">Aturan Keamanan Terdeploy:</strong>{' '}
                File <code className="text-amber-400">firestore.rules</code> memvalidasi skema,
                batas panjang string/array, izin granular <code className="text-amber-400">admin_users</code>,
                timestamp server <code className="text-amber-400">request.time</code>, dan isolasi PII pada{' '}
                <code className="text-amber-400">partner_applications</code>.
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Lock className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
              <div>
                <strong className="text-slate-100">Verifikasi Origin &amp; Token SDK:</strong>{' '}
                Saat produksi, validasi <code className="text-amber-400">event.origin</code> pada{' '}
                <code className="text-amber-400">postMessage()</code> terhadap domain tenant serta
                verifikasi <code className="text-amber-400">session_token</code> di backend mitra.
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Gauge className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <strong className="text-slate-100">Efisiensi Baca/Tulis:</strong>{' '}
                Listener <code className="text-amber-400">onSnapshot</code> dibatasi dengan{' '}
                <code className="text-amber-400">limit()</code> dan tidak menulis tick simulasi UI ke
                Firestore agar pemakaian kuota harian tetap minimal.
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
