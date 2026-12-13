import React, { useState } from 'react';
import { User } from 'firebase/auth';
import {
  Building2,
  UserPlus,
  BarChart3,
  Code2,
  Database,
  LogIn,
  LogOut,
  RotateCcw,
  ArrowRight,
  ShieldCheck,
  Radio,
  Pause,
  Play,
  UserCircle2,
  Crown,
  Trash2,
  Plus,
  Lock,
  UserCheck,
  Power,
  Eye,
} from 'lucide-react';
import {
  AdminPermissions,
  AdminRole,
  AdminTab,
  DatabaseMode,
  ManagedAdminUser,
} from '../../types/admin';
import { ROLE_PERMISSION_PRESETS } from '../../data/adminSeed';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  getProvisionedFirebaseInfo,
  signInWithGooglePopup,
  signOutFirebase,
} from '../../lib/firebase';

interface AdminProfileHubProps {
  authUser: User | null;
  authReady: boolean;
  isCloudAdmin: boolean;
  adminRole: AdminRole;
  isLiveStream: boolean;
  dbMode: DatabaseMode;
  dbStatusMessage: string;
  lastSyncAt: string | null;
  managedAdmins: ManagedAdminUser[];
  activeAdminId: string;
  restrictSensitiveToOwner: boolean;
  effectivePermissions: AdminPermissions;
  canResetDemo: boolean;
  counts: {
    tenants: number;
    activeTenants: number;
    pendingApplications: number;
    totalApplications: number;
    gamesCount: number;
    invoicesCount: number;
  };
  onChangeRole: (role: AdminRole) => void;
  onToggleLiveStream: () => void;
  onResetDemo: () => void;
  onNavigate: (tab: AdminTab) => void;
  onReconnectFirestore: () => void;
  onSelectSimulatedAdmin: (adminId: string) => void;
  onAddManagedAdmin: (admin: ManagedAdminUser) => void;
  onToggleAdminActive: (adminId: string) => void;
  onUpdateAdminPermission: (
    adminId: string,
    key: keyof AdminPermissions,
    value: boolean
  ) => void;
  onDeleteManagedAdmin: (adminId: string) => void;
  onToggleRestrictSensitive: (val: boolean) => void;
}

const ADMIN_ROLES: AdminRole[] = [
  'DEE · Super Admin',
  'Ops · Billing & Finance',
  'Tech · SDK Reviewer',
];

const PERMISSION_OPTIONS: Array<{
  key: keyof AdminPermissions;
  label: string;
  desc: string;
}> = [
  {
    key: 'manageTenants',
    label: 'Kelola Penyewa / Tenant',
    desc: 'Tambah/edit tenant, atur game, rotasi key & suspend',
  },
  {
    key: 'manageOnboarding',
    label: 'Kelola Pendaftaran Mitra',
    desc: 'Setujui atau tolak pengajuan mitra baru',
  },
  {
    key: 'manageGames',
    label: 'Kelola Katalog 14 Mini Game',
    desc: 'Aktifkan/matikan game secara global',
  },
  {
    key: 'manageBilling',
    label: 'Kelola Billing & Bagi Hasil',
    desc: 'Ubah status invoice, tarif sewa & rev-share %',
  },
  {
    key: 'accessSdkExport',
    label: 'Akses SDK Embed & Ekspor',
    desc: 'Salin snippet SDK, sandbox tester & ekspor CSV/JSON',
  },
  {
    key: 'manageSystem',
    label: 'Kelola Firebase & Sistem',
    desc: 'Uji koneksi Firestore & inisialisasi koleksi awal',
  },
];

export const AdminProfileHub: React.FC<AdminProfileHubProps> = ({
  authUser,
  authReady,
  isCloudAdmin,
  adminRole,
  isLiveStream,
  dbMode,
  dbStatusMessage,
  lastSyncAt,
  managedAdmins,
  activeAdminId,
  restrictSensitiveToOwner,
  canResetDemo,
  counts,
  onChangeRole,
  onToggleLiveStream,
  onResetDemo,
  onNavigate,
  onReconnectFirestore,
  onSelectSimulatedAdmin,
  onAddManagedAdmin,
  onToggleAdminActive,
  onUpdateAdminPermission,
  onDeleteManagedAdmin,
  onToggleRestrictSensitive,
}) => {
  const [authBusy, setAuthBusy] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const firebaseInfo = getProvisionedFirebaseInfo();

  // Add New Admin Form State
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newRole, setNewRole] = useState<AdminRole>('Tech · SDK Reviewer');
  const [newActive, setNewActive] = useState(true);
  const [newPermissions, setNewPermissions] = useState<AdminPermissions>({
    ...ROLE_PERMISSION_PRESETS['Tech · SDK Reviewer'],
  });
  const [adminFormNotice, setAdminFormNotice] = useState<string | null>(null);

  const activeOperator =
    managedAdmins.find((a) => a.id === activeAdminId) || managedAdmins[0];
  const canManageAdminRoster =
    Boolean(activeOperator?.active) &&
    (activeOperator?.isOwner || (!restrictSensitiveToOwner && activeOperator?.permissions.manageSystem));

  const handleSignIn = async () => {
    setAuthBusy(true);
    setAuthNotice(null);
    try {
      const signedIn = await signInWithGooglePopup();
      setAuthNotice(`Masuk sebagai ${signedIn.email || signedIn.uid}.`);
      onReconnectFirestore();
    } catch (err) {
      setAuthNotice(err instanceof Error ? err.message : 'Login Google dibatalkan.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    setAuthNotice(null);
    try {
      await signOutFirebase();
      setAuthNotice('Sesi Google ditutup. Aplikasi berjalan pada Mode Lokal.');
      onReconnectFirestore();
    } catch (err) {
      setAuthNotice(err instanceof Error ? err.message : 'Gagal keluar dari sesi.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleNewRoleChange = (role: AdminRole) => {
    setNewRole(role);
    setNewPermissions({ ...ROLE_PERMISSION_PRESETS[role] });
  };

  const handleCreateAdmin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageAdminRoster) return;
    if (!newName.trim() || !newEmail.trim()) return;

    const duplicate = managedAdmins.some(
      (a) => a.email.toLowerCase() === newEmail.trim().toLowerCase()
    );
    if (duplicate) {
      setAdminFormNotice('Email admin tersebut sudah terdaftar.');
      return;
    }

    const created: ManagedAdminUser = {
      id: `adm_${Date.now()}`,
      name: newName.trim(),
      email: newEmail.trim().toLowerCase(),
      title: newTitle.trim() || 'Operator Admin Cloud',
      role: newRole,
      isOwner: false,
      active: newActive,
      permissions: { ...newPermissions },
      createdAt: new Date().toISOString(),
    };

    onAddManagedAdmin(created);
    setAdminFormNotice(`Admin "${created.name}" berhasil ditambahkan dengan kontrol khusus.`);
    setNewName('');
    setNewEmail('');
    setNewTitle('');
    setNewActive(true);
    window.setTimeout(() => setAdminFormNotice(null), 4000);
  };

  const moduleCards: Array<{
    tab: AdminTab;
    title: string;
    desc: string;
    metric: string;
    icon: typeof Building2;
    accentClass: string;
  }> = [
    {
      tab: 'tenants',
      title: 'Manajemen Penyewa',
      desc: 'Kelola daftar tenant, suspend/aktifkan embed instan, rotate key, dan hak akses 14 mini game.',
      metric: `${counts.activeTenants}/${counts.tenants} Tenant Aktif`,
      icon: Building2,
      accentClass: 'text-amber-400 bg-amber-500/15 border border-amber-500/30',
    },
    {
      tab: 'onboarding',
      title: 'Pendaftaran Mitra',
      desc: 'Form pendaftaran developer baru serta persetujuan admin untuk menerbitkan app_id & tenant_key.',
      metric:
        counts.pendingApplications > 0
          ? `${counts.pendingApplications} Menunggu Review`
          : `${counts.totalApplications} Total Pengajuan`,
      icon: UserPlus,
      accentClass: 'text-cyan-400 bg-cyan-500/15 border border-cyan-500/30',
    },
    {
      tab: 'analytics',
      title: 'Statistik & Ekspor',
      desc: 'Analitik performa game, rasio konversi, volume koin, dan ekspor laporan CSV atau JSON.',
      metric: `${counts.gamesCount} Game Terukur`,
      icon: BarChart3,
      accentClass: 'text-teal-400 bg-teal-500/15 border border-teal-500/30',
    },
    {
      tab: 'sdk',
      title: 'SDK Embed & Sandbox',
      desc: 'Generator snippet <iframe> & window.postMessage() serta sandbox host tester langsung.',
      metric: 'Mode Full & Single Game',
      icon: Code2,
      accentClass: 'text-amber-400 bg-amber-500/15 border border-amber-500/30',
    },
    {
      tab: 'firebase',
      title: 'Firebase & Sistem',
      desc: 'Status koneksi Cloud Firestore, uji sinkronisasi, seed koleksi awal, dan keamanan rules.',
      metric: dbMode === 'firestore' ? 'Firestore Live' : 'Mode Lokal',
      icon: Database,
      accentClass: 'text-teal-400 bg-teal-500/15 border border-teal-500/30',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top Split: Owner Identity, Simulation Switcher & Cloud Sync Status */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <section className="lg:col-span-7 rounded-xl border border-[#333E59] bg-[#1E2433] p-5 flex flex-col justify-between gap-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="w-12 h-12 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center shrink-0">
                {activeOperator?.isOwner ? (
                  <Crown className="w-6 h-6" />
                ) : (
                  <UserCircle2 className="w-6 h-6" />
                )}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-amber-400">
                  Pemilik Utama · {BOOTSTRAPPED_ADMIN_EMAIL}
                </div>
                <h2 className="text-lg font-bold text-slate-100 truncate mt-0.5">
                  {authUser ? authUser.displayName || authUser.email : 'DEE · Super Admin (Lokal)'}
                </h2>
                <p className="text-xs text-slate-400 truncate mt-0.5">
                  {authUser
                    ? `${authUser.email} · ${isCloudAdmin ? 'Admin Cloud Penuh' : 'Mitra Terverifikasi'}`
                    : `Masuk dengan akun Google (${BOOTSTRAPPED_ADMIN_EMAIL}) untuk sinkronisasi Firestore`}
                </p>
              </div>
            </div>

            {authReady && !authUser ? (
              <button
                type="button"
                disabled={authBusy}
                onClick={handleSignIn}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 text-xs font-bold cursor-pointer shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" />
                {authBusy ? 'Membuka Google...' : 'Masuk Google'}
              </button>
            ) : authUser ? (
              <button
                type="button"
                disabled={authBusy}
                onClick={handleSignOut}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#333E59] bg-[#232A3D] hover:bg-[#2A3248] text-slate-200 text-xs font-semibold cursor-pointer shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" /> Keluar Sesi
              </button>
            ) : null}
          </div>

          {authNotice && (
            <div className="rounded-lg border border-[#333E59] bg-[#141824] px-3.5 py-2 text-xs text-slate-300">
              {authNotice}
            </div>
          )}

          {/* Live Admin Simulation Switcher */}
          <div className="rounded-lg border border-[#333E59] bg-[#141824] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0 space-y-0.5">
              <div className="text-xs font-semibold text-cyan-400 inline-flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5" /> Simulasi Sesi Admin Aktif
              </div>
              <div className="text-xs text-slate-300 truncate">
                Beroperasi sebagai: <strong className="text-slate-100">{activeOperator?.name}</strong> (
                <span className="font-mono text-[11px] text-amber-300">{activeOperator?.email}</span>) ·{' '}
                <span className={activeOperator?.active ? 'text-teal-400' : 'text-rose-400'}>
                  {activeOperator?.active ? 'Aktif' : 'Nonaktif'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <select
                value={activeOperator?.id || ''}
                onChange={(e) => onSelectSimulatedAdmin(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-[#333E59] bg-[#1E2433] text-xs font-semibold text-slate-100 focus:outline-none focus:border-amber-500 cursor-pointer"
                aria-label="Simulasi masuk sebagai admin"
              >
                {managedAdmins.map((adm) => (
                  <option key={adm.id} value={adm.id}>
                    {adm.isOwner ? `★ ${adm.name}` : adm.name} ({adm.active ? 'Aktif' : 'Nonaktif'})
                  </option>
                ))}
              </select>
              {!activeOperator?.isOwner && (
                <button
                  type="button"
                  onClick={() => {
                    const owner = managedAdmins.find((a) => a.isOwner);
                    if (owner) onSelectSimulatedAdmin(owner.id);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 hover:bg-amber-500/25 text-xs font-semibold whitespace-nowrap cursor-pointer"
                >
                  Kembali ke Pemilik
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#333E59] text-xs">
            <div>
              <label className="block font-semibold text-slate-400 mb-1.5">
                Peran Operasional
              </label>
              <select
                value={adminRole}
                onChange={(e) => onChangeRole(e.target.value as AdminRole)}
                className="w-full px-3 py-2 rounded-lg border border-[#333E59] bg-[#141824] text-slate-100 font-semibold focus:outline-none focus:border-amber-500"
              >
                {ADMIN_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block font-semibold text-slate-400 mb-1.5">
                Stream Statistik Live
              </span>
              <button
                type="button"
                onClick={onToggleLiveStream}
                className={`w-full py-2 px-3 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  isLiveStream
                    ? 'bg-teal-500 hover:bg-teal-400 text-slate-950 border-teal-500 font-bold'
                    : 'bg-[#232A3D] hover:bg-[#2A3248] text-slate-200 border-[#333E59]'
                }`}
              >
                {isLiveStream ? (
                  <>
                    <Pause className="w-3.5 h-3.5" /> Stream Aktif
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 fill-current" /> Stream Dijeda
                  </>
                )}
              </button>
            </div>

            <div>
              <span className="block font-semibold text-slate-400 mb-1.5">
                Pemeliharaan Data Demo
              </span>
              <button
                type="button"
                disabled={!canResetDemo}
                onClick={onResetDemo}
                className="w-full py-2 px-3 rounded-lg border border-[#333E59] bg-[#232A3D] hover:bg-[#2A3248] disabled:opacity-40 disabled:cursor-not-allowed text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                title={
                  canResetDemo
                    ? 'Kembalikan seluruh data demo awal'
                    : 'Aksi sensitif ini dikunci khusus untuk Pemilik Utama'
                }
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset Data Demo
              </button>
            </div>
          </div>
        </section>

        {/* Cloud Firestore Connection Card */}
        <section className="lg:col-span-5 rounded-xl border border-[#333E59] bg-[#1E2433] p-5 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                  dbMode === 'firestore' ? 'text-teal-400' : 'text-amber-400'
                }`}
              >
                {dbMode === 'firestore' ? (
                  <>
                    <ShieldCheck className="w-4 h-4" /> Firestore Live Terhubung
                  </>
                ) : (
                  <>
                    <Radio className="w-4 h-4" /> Mode Lokal (localStorage)
                  </>
                )}
              </span>
              {lastSyncAt && (
                <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                  {new Date(lastSyncAt).toLocaleTimeString('id-ID')}
                </span>
              )}
            </div>

            <h3 className="text-sm font-bold text-slate-100">
              Status Sinkronisasi Database Cloud
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed">{dbStatusMessage}</p>
          </div>

          <div className="space-y-2 pt-2 border-t border-[#333E59] text-xs">
            <div className="flex items-center justify-between text-slate-400">
              <span>Proyek Firebase</span>
              <code className="font-mono text-[11px] font-semibold text-slate-100">
                {firebaseInfo.projectId}
              </code>
            </div>
            <div className="flex items-center justify-between text-slate-400">
              <span>Admin Terdaftar</span>
              <span className="font-mono text-[11px] font-semibold text-cyan-400 tabular-nums">
                {managedAdmins.filter((a) => a.active).length} / {managedAdmins.length} Aktif
              </span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('firebase')}
              className="w-full py-2 px-3.5 rounded-lg border border-[#333E59] bg-[#232A3D] hover:bg-[#2A3248] text-slate-100 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              Kelola Koneksi &amp; Seed Firestore <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>
      </div>

      {/* Manajemen Admin & Kontrol Khusus */}
      <section className="rounded-xl border border-[#333E59] bg-[#1E2433] p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#333E59] pb-4">
          <div className="space-y-1">
            <h3 className="text-base font-bold text-slate-100">
              Manajemen Admin &amp; Kontrol Khusus
            </h3>
            <p className="text-xs text-slate-400">
              Tambahkan admin baru, tentukan hak akses granular per modul, aktif/nonaktifkan akses, dan uji simulasi izin sebagai admin tertentu.
            </p>
          </div>

          <label className="inline-flex items-center gap-2.5 px-3 py-2 rounded-lg border border-[#333E59] bg-[#141824] text-xs text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={restrictSensitiveToOwner}
              disabled={!activeOperator?.isOwner}
              onChange={(e) => onToggleRestrictSensitive(e.target.checked)}
              className="accent-amber-500 cursor-pointer disabled:opacity-50"
            />
            <span className="font-medium">
              Batasi aksi sensitif (Reset Demo &amp; Kelola/Hapus Admin) khusus Pemilik Utama
            </span>
          </label>
        </div>

        {!canManageAdminRoster && (
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-300 flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2">
              <Lock className="w-4 h-4 shrink-0" />
              Pengelolaan daftar admin &amp; kontrol khusus saat ini terkunci karena Anda sedang mensimulasikan akun{' '}
              <strong>{activeOperator?.name}</strong>.
            </span>
            <button
              type="button"
              onClick={() => {
                const owner = managedAdmins.find((a) => a.isOwner);
                if (owner) onSelectSimulatedAdmin(owner.id);
              }}
              className="text-amber-200 underline font-semibold cursor-pointer"
            >
              Beralih ke Pemilik Utama
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Form Tambah Admin Baru */}
          <form
            onSubmit={handleCreateAdmin}
            className="xl:col-span-5 rounded-xl border border-[#333E59] bg-[#141824] p-4 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-slate-100 inline-flex items-center gap-1.5">
                <UserPlus className="w-4 h-4 text-amber-400" /> Tambah Admin Baru
              </h4>
              <span className="text-[11px] text-slate-400">Sync ke localStorage &amp; Firestore</span>
            </div>

            {adminFormNotice && (
              <div className="rounded-lg border border-teal-500/30 bg-teal-500/10 px-3 py-2 text-teal-300">
                {adminFormNotice}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-300 mb-1">Nama Admin *</label>
                <input
                  type="text"
                  required
                  disabled={!canManageAdminRoster}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="cth: Rizky Pratama"
                  className="w-full px-3 py-2 rounded-lg border border-[#333E59] bg-[#1E2433] text-slate-100 placeholder:text-slate-500 disabled:opacity-50 focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-300 mb-1">Email Admin *</label>
                <input
                  type="email"
                  required
                  disabled={!canManageAdminRoster}
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="rizky@deeelectronic.id"
                  className="w-full px-3 py-2 rounded-lg border border-[#333E59] bg-[#1E2433] text-slate-100 placeholder:text-slate-500 disabled:opacity-50 focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-300 mb-1">Jabatan / Label</label>
                <input
                  type="text"
                  disabled={!canManageAdminRoster}
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="cth: Finance & Partner Ops"
                  className="w-full px-3 py-2 rounded-lg border border-[#333E59] bg-[#1E2433] text-slate-100 placeholder:text-slate-500 disabled:opacity-50 focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-300 mb-1">Level Kontrol</label>
                <select
                  disabled={!canManageAdminRoster}
                  value={newRole}
                  onChange={(e) => handleNewRoleChange(e.target.value as AdminRole)}
                  className="w-full px-3 py-2 rounded-lg border border-[#333E59] bg-[#1E2433] text-slate-100 disabled:opacity-50 focus:outline-none focus:border-amber-500"
                >
                  {ADMIN_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-semibold text-slate-300">Kontrol Khusus Granular</span>
                <label className="inline-flex items-center gap-1.5 text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!canManageAdminRoster}
                    checked={newActive}
                    onChange={(e) => setNewActive(e.target.checked)}
                    className="accent-teal-500"
                  />
                  <span>Langsung Aktif</span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {PERMISSION_OPTIONS.map((opt) => (
                  <label
                    key={opt.key}
                    className={`flex items-start gap-2 p-2 rounded-lg border cursor-pointer transition-colors ${
                      newPermissions[opt.key]
                        ? 'border-amber-500/40 bg-amber-500/10 text-slate-100'
                        : 'border-[#333E59] bg-[#1E2433] text-slate-400'
                    }`}
                  >
                    <input
                      type="checkbox"
                      disabled={!canManageAdminRoster}
                      checked={newPermissions[opt.key]}
                      onChange={(e) =>
                        setNewPermissions((prev) => ({
                          ...prev,
                          [opt.key]: e.target.checked,
                        }))
                      }
                      className="mt-0.5 accent-amber-500 shrink-0"
                    />
                    <span className="leading-tight font-medium">{opt.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={!canManageAdminRoster}
              className="w-full py-2.5 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Tambah Admin &amp; Simpan Izin
            </button>
          </form>

          {/* Registered Admins & Granular Permission Controls */}
          <div className="xl:col-span-7 space-y-3">
            {managedAdmins.map((adm) => {
              const isSimulated = adm.id === activeOperator?.id;
              return (
                <article
                  key={adm.id}
                  className={`rounded-xl border p-4 space-y-3 transition-colors ${
                    isSimulated
                      ? 'border-amber-500/60 bg-[#232A3D]'
                      : 'border-[#333E59] bg-[#141824]'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-sm font-bold text-slate-100">{adm.name}</h4>
                        <span className="text-slate-600">·</span>
                        <span className="text-xs font-medium text-amber-400">{adm.title}</span>
                        {adm.isOwner && (
                          <>
                            <span className="text-slate-600">·</span>
                            <span className="text-xs font-semibold text-cyan-400">
                              Pemilik Utama (Dilindungi)
                            </span>
                          </>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mt-0.5">
                        <span className="font-mono text-[11px]">{adm.email}</span>
                        <span className="text-slate-600">·</span>
                        <span>{adm.role}</span>
                        <span className="text-slate-600">·</span>
                        <span className={adm.active ? 'text-teal-400 font-semibold' : 'text-rose-400 font-semibold'}>
                          {adm.active ? 'Status Aktif' : 'Nonaktif'}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onSelectSimulatedAdmin(adm.id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                          isSimulated
                            ? 'bg-cyan-500 text-slate-950 font-bold'
                            : 'border border-[#333E59] bg-[#1E2433] hover:bg-[#2A3248] text-slate-200'
                        }`}
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        {isSimulated ? 'Sedang Aktif' : 'Simulasikan'}
                      </button>

                      {!adm.isOwner && (
                        <>
                          <button
                            type="button"
                            disabled={!canManageAdminRoster}
                            onClick={() => onToggleAdminActive(adm.id)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer ${
                              adm.active
                                ? 'border-[#333E59] bg-[#1E2433] hover:bg-[#2A3248] text-slate-200'
                                : 'border-teal-500/30 bg-teal-500/15 hover:bg-teal-500/25 text-teal-300'
                            }`}
                          >
                            <Power className="w-3.5 h-3.5" />
                            {adm.active ? 'Nonaktifkan' : 'Aktifkan'}
                          </button>

                          <button
                            type="button"
                            disabled={!canManageAdminRoster}
                            onClick={() => onDeleteManagedAdmin(adm.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-500/30 bg-rose-500/15 hover:bg-rose-500/25 disabled:opacity-40 disabled:cursor-not-allowed text-rose-300 text-xs font-semibold cursor-pointer"
                            title="Hapus Admin"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Hapus
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Granular Checkboxes per Admin */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-2 border-t border-[#333E59]">
                    {PERMISSION_OPTIONS.map((opt) => {
                      const checked = adm.permissions[opt.key];
                      const disabled = adm.isOwner || !canManageAdminRoster;
                      return (
                        <label
                          key={opt.key}
                          className={`flex items-start gap-2 p-2 rounded-lg border text-[11px] transition-colors ${
                            disabled ? 'cursor-default' : 'cursor-pointer'
                          } ${
                            checked
                              ? 'border-teal-500/35 bg-teal-500/10 text-slate-100'
                              : 'border-[#333E59] bg-[#1E2433] text-slate-400'
                          }`}
                          title={opt.desc}
                        >
                          <input
                            type="checkbox"
                            disabled={disabled}
                            checked={checked}
                            onChange={(e) =>
                              onUpdateAdminPermission(adm.id, opt.key, e.target.checked)
                            }
                            className="mt-0.5 accent-teal-400 shrink-0"
                          />
                          <span className="leading-tight font-medium">{opt.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Additional Admin Cloud Modules Grid */}
      <section className="space-y-3">
        <div>
          <h3 className="text-sm font-bold text-slate-100">
            Modul Kontrol Penyewa, Mitra, Analitik &amp; SDK
          </h3>
          <p className="text-xs text-slate-400">
            Akses seluruh fitur manajemen lanjutan platform MiniGame Consol By DEE dari satu hub.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {moduleCards.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.tab}
                type="button"
                onClick={() => onNavigate(item.tab)}
                className="text-left rounded-xl border border-[#333E59] bg-[#1E2433] hover:border-amber-500/60 p-5 flex flex-col justify-between gap-4 transition-colors cursor-pointer group"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div
                      className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${item.accentClass}`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-mono font-semibold text-slate-300 tabular-nums">
                      {item.metric}
                    </span>
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-100 group-hover:text-amber-400 transition-colors">
                      {item.title}
                    </h4>
                    <p className="text-xs text-slate-400 leading-relaxed mt-1">{item.desc}</p>
                  </div>
                </div>

                <div className="text-xs font-semibold text-amber-400 inline-flex items-center gap-1">
                  Buka Modul <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
