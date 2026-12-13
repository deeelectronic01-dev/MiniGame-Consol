import React, { useState, useMemo, useEffect } from 'react';
import {
  Plus,
  Search,
  KeyRound,
  PauseCircle,
  PlayCircle,
  Edit3,
  Gamepad2,
  Check,
  Copy,
  X,
  Lock,
} from 'lucide-react';
import { PackagePlan, TenantApp, TenantStatus } from '../../types/admin';
import { GameSlug } from '../../types/console';
import { GAMES_CATALOG } from '../../data/gamesCatalog';
import { PLAN_DEFAULTS, formatIdr, generateEmbedKey } from '../../data/adminSeed';

interface TenantManagerProps {
  tenants: TenantApp[];
  openAddSignal?: number;
  canManageTenants?: boolean;
  onAddTenant: (tenant: TenantApp) => void;
  onUpdateTenant: (tenant: TenantApp) => void;
  onToggleSuspend: (tenantId: string) => void;
  onRotateKey: (tenantId: string) => void;
}

export const TenantManager: React.FC<TenantManagerProps> = ({
  tenants,
  openAddSignal = 0,
  canManageTenants = true,
  onAddTenant,
  onUpdateTenant,
  onToggleSuspend,
  onRotateKey,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Semua' | TenantStatus>('Semua');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [editingTenant, setEditingTenant] = useState<TenantApp | null>(null);
  const [isAddMode, setIsAddMode] = useState(false);

  const [assigningTenantId, setAssigningTenantId] = useState<string | null>(null);
  const [draftGames, setDraftGames] = useState<GameSlug[]>([]);

  const [formName, setFormName] = useState('');
  const [formCompany, setFormCompany] = useState('');
  const [formAppId, setFormAppId] = useState('');
  const [formPlan, setFormPlan] = useState<PackagePlan>('Growth');
  const [formFee, setFormFee] = useState(4500000);
  const [formRevShare, setFormRevShare] = useState(15);
  const [formStatus, setFormStatus] = useState<TenantStatus>('Aktif');
  const [formDomain, setFormDomain] = useState('');
  const [formPackageName, setFormPackageName] = useState('');
  const [formCallbackUrl, setFormCallbackUrl] = useState('');
  const [formExpiresAt, setFormExpiresAt] = useState('2027-06-30');

  const openAddModal = () => {
    if (!canManageTenants) return;
    const num = tenants.length + 1;
    setIsAddMode(true);
    setEditingTenant(null);
    setFormName('');
    setFormCompany('');
    setFormAppId(`app_mitra_0${num}`);
    setFormPlan('Growth');
    setFormFee(PLAN_DEFAULTS.Growth.feeIdr);
    setFormRevShare(PLAN_DEFAULTS.Growth.revSharePct);
    setFormStatus('Aktif');
    setFormDomain('games.mitrabaru.id');
    setFormPackageName('id.mitrabaru.app');
    setFormCallbackUrl('https://api.mitrabaru.id/webhooks/dee-console');
    setFormExpiresAt('2027-06-30');
  };

  useEffect(() => {
    if (openAddSignal > 0 && canManageTenants) {
      openAddModal();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openAddSignal, canManageTenants]);

  const openEditModal = (t: TenantApp) => {
    if (!canManageTenants) return;
    setIsAddMode(false);
    setEditingTenant(t);
    setFormName(t.name);
    setFormCompany(t.company);
    setFormAppId(t.appId);
    setFormPlan(t.packagePlan);
    setFormFee(t.monthlyFeeIdr);
    setFormRevShare(t.revSharePct);
    setFormStatus(t.status);
    setFormDomain(t.domain);
    setFormPackageName(t.packageName);
    setFormCallbackUrl(t.callbackUrl);
    setFormExpiresAt(t.expiresAt);
  };

  const closeFormModal = () => {
    setIsAddMode(false);
    setEditingTenant(null);
  };

  const handlePlanChange = (plan: PackagePlan) => {
    setFormPlan(plan);
    setFormFee(PLAN_DEFAULTS[plan].feeIdr);
    setFormRevShare(PLAN_DEFAULTS[plan].revSharePct);
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageTenants) return;
    if (!formName.trim() || !formAppId.trim()) return;

    if (isAddMode) {
      const created: TenantApp = {
        id: `ten_${Date.now()}`,
        name: formName.trim(),
        company: formCompany.trim() || 'Mitra Digital Indonesia',
        appId: formAppId.trim(),
        embedKey: generateEmbedKey(),
        packagePlan: formPlan,
        monthlyFeeIdr: Number(formFee) || 0,
        revSharePct: Number(formRevShare) || 0,
        status: formStatus,
        domain: formDomain.trim(),
        packageName: formPackageName.trim(),
        callbackUrl: formCallbackUrl.trim(),
        expiresAt: formExpiresAt,
        allowedGames: GAMES_CATALOG.map((g) => g.slug),
        activeUsers: formStatus === 'Suspended' ? 0 : 18,
        totalSessions: 0,
        totalCoinsVolume: 0,
        monthlyRevenueIdr: Number(formFee) || 0,
      };
      onAddTenant(created);
    } else if (editingTenant) {
      onUpdateTenant({
        ...editingTenant,
        name: formName.trim(),
        company: formCompany.trim(),
        appId: formAppId.trim(),
        packagePlan: formPlan,
        monthlyFeeIdr: Number(formFee) || 0,
        revSharePct: Number(formRevShare) || 0,
        status: formStatus,
        domain: formDomain.trim(),
        packageName: formPackageName.trim(),
        callbackUrl: formCallbackUrl.trim(),
        expiresAt: formExpiresAt,
      });
    }
    closeFormModal();
  };

  const openGameAssignModal = (t: TenantApp) => {
    if (!canManageTenants) return;
    setAssigningTenantId(t.id);
    setDraftGames([...t.allowedGames]);
  };

  const assigningTenant = useMemo(
    () => tenants.find((t) => t.id === assigningTenantId) || null,
    [assigningTenantId, tenants]
  );

  const toggleDraftGame = (slug: GameSlug) => {
    setDraftGames((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]
    );
  };

  const saveAssignedGames = () => {
    if (!assigningTenant || !canManageTenants) return;
    onUpdateTenant({ ...assigningTenant, allowedGames: draftGames });
    setAssigningTenantId(null);
  };

  const filteredTenants = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tenants.filter((t) => {
      const sOk = statusFilter === 'Semua' || t.status === statusFilter;
      const qOk =
        !q ||
        t.name.toLowerCase().includes(q) ||
        t.company.toLowerCase().includes(q) ||
        t.appId.toLowerCase().includes(q) ||
        t.domain.toLowerCase().includes(q) ||
        t.packageName.toLowerCase().includes(q);
      return sOk && qOk;
    });
  }, [tenants, search, statusFilter]);

  const copyKey = (id: string, key: string) => {
    navigator.clipboard
      .writeText(key)
      .then(() => {
        setCopiedId(id);
        setTimeout(() => setCopiedId(null), 1800);
      })
      .catch(() => {});
  };

  const statusTextStyle = (status: TenantStatus) => {
    if (status === 'Aktif') return 'text-teal-400 font-semibold';
    if (status === 'Masa Tenggang') return 'text-amber-400 font-semibold';
    return 'text-rose-400 font-semibold';
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="rounded-xl border border-[#333E59] bg-[#1E2433] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#141824] border border-[#333E59]">
            {(['Semua', 'Aktif', 'Masa Tenggang', 'Suspended'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === st
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="relative min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari tenant, App ID, domain..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#333E59] bg-[#141824] text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
            />
          </div>
        </div>

        <button
          type="button"
          disabled={!canManageTenants}
          onClick={openAddModal}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Tambah Penyewa Baru
        </button>
      </div>

      {!canManageTenants && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-300 flex items-center gap-2">
          <Lock className="w-4 h-4 shrink-0" />
          <span>
            Akses hanya-baca: kontrol manajemen Penyewa (tambah/edit, atur game, rotasi key, suspend) dinonaktifkan untuk admin simulasi saat ini.
          </span>
        </div>
      )}

      {/* Tenant Table */}
      <div className="rounded-xl border border-[#333E59] bg-[#1E2433] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#333E59] bg-[#232A3D] text-[11px] font-semibold text-slate-400">
                <th className="py-3 px-4">Penyewa &amp; Perusahaan</th>
                <th className="py-3 px-4">App ID &amp; Embed Key</th>
                <th className="py-3 px-4">Domain &amp; Package</th>
                <th className="py-3 px-4">Paket &amp; Status</th>
                <th className="py-3 px-4 text-right">Pemakaian</th>
                <th className="py-3 px-4 text-right">Aksi Admin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#333E59]/70 text-xs">
              {filteredTenants.map((t) => (
                <tr key={t.id} className="hover:bg-[#232A3D]/60 transition-colors align-top">
                  <td className="py-3.5 px-4">
                    <div className="font-bold text-slate-100">{t.name}</div>
                    <div className="text-slate-400 text-[11px]">{t.company}</div>
                    <div className="text-[11px] text-cyan-400 font-medium mt-1">
                      {t.allowedGames.length} / {GAMES_CATALOG.length} Game Diizinkan
                    </div>
                  </td>

                  <td className="py-3.5 px-4 font-mono">
                    <div className="text-slate-100 font-semibold">{t.appId}</div>
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mt-1">
                      <span className="truncate max-w-[130px]">{t.embedKey}</span>
                      <button
                        type="button"
                        onClick={() => copyKey(t.id, t.embedKey)}
                        className="text-slate-400 hover:text-amber-400 cursor-pointer"
                        title="Salin Embed Key"
                      >
                        {copiedId === t.id ? (
                          <Check className="w-3.5 h-3.5 text-teal-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </td>

                  <td className="py-3.5 px-4">
                    <div className="text-slate-200 font-medium">{t.domain}</div>
                    <div className="text-[11px] font-mono text-slate-400">{t.packageName}</div>
                    <div
                      className="text-[11px] text-slate-500 truncate max-w-[180px]"
                      title={t.callbackUrl}
                    >
                      Callback: {t.callbackUrl}
                    </div>
                  </td>

                  <td className="py-3.5 px-4 tabular-nums">
                    <div className="font-semibold text-slate-100">
                      {t.packagePlan} · {t.revSharePct}% Rev-Share
                    </div>
                    <div className={`text-[11px] mt-0.5 ${statusTextStyle(t.status)}`}>
                      {t.status} · Berakhir {t.expiresAt}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Sewa: {formatIdr(t.monthlyFeeIdr)}/bln
                    </div>
                  </td>

                  <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                    <div className="font-semibold text-slate-100">
                      {t.totalSessions.toLocaleString('id-ID')} sesi
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {t.activeUsers} aktif · {formatIdr(t.monthlyRevenueIdr)}
                    </div>
                  </td>

                  <td className="py-3.5 px-4">
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      <button
                        type="button"
                        disabled={!canManageTenants}
                        onClick={() => openGameAssignModal(t)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#333E59] bg-[#232A3D] hover:bg-[#2A3248] disabled:opacity-40 disabled:cursor-not-allowed text-slate-200 font-medium cursor-pointer"
                        title="Atur Daftar Game Diizinkan"
                      >
                        <Gamepad2 className="w-3.5 h-3.5 text-cyan-400" /> Game
                      </button>
                      <button
                        type="button"
                        disabled={!canManageTenants}
                        onClick={() => openEditModal(t)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#333E59] bg-[#232A3D] hover:bg-[#2A3248] disabled:opacity-40 disabled:cursor-not-allowed text-slate-200 font-medium cursor-pointer"
                        title="Edit Paket, Domain & Callback"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-slate-300" /> Edit
                      </button>
                      <button
                        type="button"
                        disabled={!canManageTenants}
                        onClick={() => onRotateKey(t.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#333E59] bg-[#232A3D] hover:bg-[#2A3248] disabled:opacity-40 disabled:cursor-not-allowed text-slate-200 font-medium cursor-pointer"
                        title="Putar API / Embed Key Baru"
                      >
                        <KeyRound className="w-3.5 h-3.5 text-amber-400" /> Rotate
                      </button>
                      <button
                        type="button"
                        disabled={!canManageTenants}
                        onClick={() => onToggleSuspend(t.id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md font-semibold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer ${
                          t.status === 'Suspended'
                            ? 'bg-teal-500 hover:bg-teal-400 text-slate-950'
                            : 'bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30'
                        }`}
                      >
                        {t.status === 'Suspended' ? (
                          <>
                            <PlayCircle className="w-3.5 h-3.5" /> Aktifkan
                          </>
                        ) : (
                          <>
                            <PauseCircle className="w-3.5 h-3.5" /> Suspend
                          </>
                        )}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Tenant Modal */}
      {(isAddMode || editingTenant) && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-xl rounded-2xl border border-[#333E59] bg-[#1E2433] shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#333E59] flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-100">
                {isAddMode ? 'Tambah Penyewa / Aplikasi Baru' : `Edit Tenant: ${editingTenant?.name}`}
              </h3>
              <button
                type="button"
                onClick={closeFormModal}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-[#2A3248] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Nama Aplikasi Tenant</label>
                  <input
                    required
                    type="text"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="cth: BelanjaKuy SuperApp"
                    className="w-full px-3 py-2 rounded-lg border border-[#333E59] bg-[#141824] text-slate-100 focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Nama Perusahaan</label>
                  <input
                    type="text"
                    value={formCompany}
                    onChange={(e) => setFormCompany(e.target.value)}
                    placeholder="cth: PT Belanja Digital"
                    className="w-full px-3 py-2 rounded-lg border border-[#333E59] bg-[#141824] text-slate-100 focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">App ID</label>
                  <input
                    required
                    type="text"
                    value={formAppId}
                    onChange={(e) => setFormAppId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#333E59] bg-[#141824] font-mono text-slate-100 focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Paket Langganan</label>
                  <select
                    value={formPlan}
                    onChange={(e) => handlePlanChange(e.target.value as PackagePlan)}
                    className="w-full px-3 py-2 rounded-lg border border-[#333E59] bg-[#141824] text-slate-100 focus:outline-none focus:border-amber-500"
                  >
                    <option value="Starter">Starter</option>
                    <option value="Growth">Growth</option>
                    <option value="Enterprise">Enterprise</option>
                    <option value="Rev-Share">Rev-Share</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Biaya Bulanan (IDR)</label>
                  <input
                    type="number"
                    min={0}
                    step={100000}
                    value={formFee}
                    onChange={(e) => setFormFee(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 rounded-lg border border-[#333E59] bg-[#141824] font-mono text-slate-100 tabular-nums focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Bagi Hasil Platform (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={90}
                    value={formRevShare}
                    onChange={(e) => setFormRevShare(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 rounded-lg border border-[#333E59] bg-[#141824] font-mono text-slate-100 tabular-nums focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Status Langganan</label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as TenantStatus)}
                    className="w-full px-3 py-2 rounded-lg border border-[#333E59] bg-[#141824] text-slate-100 focus:outline-none focus:border-amber-500"
                  >
                    <option value="Aktif">Aktif</option>
                    <option value="Masa Tenggang">Masa Tenggang</option>
                    <option value="Suspended">Suspended</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Berakhir Pada</label>
                  <input
                    type="date"
                    value={formExpiresAt}
                    onChange={(e) => setFormExpiresAt(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#333E59] bg-[#141824] font-mono text-slate-100 focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Domain Web Embed</label>
                  <input
                    type="text"
                    value={formDomain}
                    onChange={(e) => setFormDomain(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#333E59] bg-[#141824] font-mono text-slate-100 focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Package Name (Mobile)</label>
                  <input
                    type="text"
                    value={formPackageName}
                    onChange={(e) => setFormPackageName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#333E59] bg-[#141824] font-mono text-slate-100 focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-300 mb-1">Webhook / Callback URL</label>
                  <input
                    type="url"
                    value={formCallbackUrl}
                    onChange={(e) => setFormCallbackUrl(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#333E59] bg-[#141824] font-mono text-slate-100 focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-[#333E59]">
                <button
                  type="button"
                  onClick={closeFormModal}
                  className="px-4 py-2 rounded-lg border border-[#333E59] bg-[#232A3D] text-slate-200 font-semibold hover:bg-[#2A3248] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold cursor-pointer"
                >
                  {isAddMode ? 'Simpan Penyewa Baru' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Assign Games Checklist Modal */}
      {assigningTenant && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-[#333E59] bg-[#1E2433] shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
            <div className="px-5 py-4 border-b border-[#333E59] flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-100">
                  Pembatasan &amp; Hak Akses Game: {assigningTenant.name}
                </h3>
                <p className="text-xs text-slate-400">
                  Pilih mini game yang diizinkan muncul saat embed menggunakan{' '}
                  <code className="text-amber-400">{assigningTenant.appId}</code>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAssigningTenantId(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-[#2A3248] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-5 py-3 border-b border-[#333E59] bg-[#232A3D] flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-200 tabular-nums">
                Terpilih: {draftGames.length} dari {GAMES_CATALOG.length} game
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDraftGames(GAMES_CATALOG.map((g) => g.slug))}
                  className="px-2.5 py-1 rounded border border-[#333E59] bg-[#1E2433] hover:bg-[#2A3248] font-medium text-slate-200 cursor-pointer"
                >
                  Pilih Semua
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDraftGames(
                      GAMES_CATALOG.filter((g) => g.category === 'Slot & Lucky').map((g) => g.slug)
                    )
                  }
                  className="px-2.5 py-1 rounded border border-[#333E59] bg-[#1E2433] hover:bg-[#2A3248] font-medium text-amber-300 cursor-pointer"
                >
                  Hanya Slot &amp; Lucky
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDraftGames(
                      GAMES_CATALOG.filter((g) => g.category !== 'Slot & Lucky').map((g) => g.slug)
                    )
                  }
                  className="px-2.5 py-1 rounded border border-[#333E59] bg-[#1E2433] hover:bg-[#2A3248] font-medium text-cyan-300 cursor-pointer"
                >
                  Greedy, Arcade &amp; Meja
                </button>
                <button
                  type="button"
                  onClick={() => setDraftGames([])}
                  className="px-2.5 py-1 rounded border border-[#333E59] bg-[#1E2433] hover:bg-[#2A3248] font-medium text-rose-400 cursor-pointer"
                >
                  Kosongkan
                </button>
              </div>
            </div>

            <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {GAMES_CATALOG.map((g) => {
                const checked = draftGames.includes(g.slug);
                return (
                  <label
                    key={g.slug}
                    className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                      checked
                        ? 'border-amber-500/70 bg-amber-500/10'
                        : 'border-[#333E59] bg-[#141824] hover:bg-[#232A3D]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleDraftGame(g.slug)}
                      className="mt-0.5 accent-amber-500 cursor-pointer"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-100">{g.title}</div>
                      <div className="text-[11px] text-slate-400">
                        {g.category} · <span className="font-mono">{g.slug}</span>
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>

            <div className="px-5 py-3.5 border-t border-[#333E59] bg-[#232A3D] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setAssigningTenantId(null)}
                className="px-4 py-2 rounded-lg border border-[#333E59] bg-[#1E2433] text-xs font-semibold text-slate-200 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={saveAssignedGames}
                className="px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
              >
                Simpan Daftar Game Tenant
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
