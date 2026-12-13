import React, { useMemo, useState } from 'react';
import {
  UserPlus,
  CheckCircle2,
  XCircle,
  KeyRound,
  Copy,
  Check,
  Building2,
  Globe,
  Mail,
  Webhook,
  Gamepad2,
  ArrowRight,
  Clock,
  Lock,
} from 'lucide-react';
import { PackagePlan, PartnerApplication, PartnerApplicationStatus } from '../../types/admin';
import { GameSlug } from '../../types/console';
import { GAMES_CATALOG } from '../../data/gamesCatalog';
import { PLAN_DEFAULTS, formatIdr } from '../../data/adminSeed';

interface PartnerOnboardingViewProps {
  applications: PartnerApplication[];
  canManageOnboarding?: boolean;
  onSubmitApplication: (
    payload: Omit<
      PartnerApplication,
      'id' | 'status' | 'submittedAt' | 'reviewedAt' | 'issuedAppId' | 'issuedEmbedKey' | 'issuedTenantId'
    >
  ) => void;
  onApproveApplication: (applicationId: string) => void;
  onRejectApplication: (applicationId: string) => void;
  onOpenSdkForTenant: (tenantId: string) => void;
}

export const PartnerOnboardingView: React.FC<PartnerOnboardingViewProps> = ({
  applications,
  canManageOnboarding = true,
  onSubmitApplication,
  onApproveApplication,
  onRejectApplication,
  onOpenSdkForTenant,
}) => {
  const [filterStatus, setFilterStatus] = useState<'ALL' | PartnerApplicationStatus>('ALL');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [submitBanner, setSubmitBanner] = useState<string | null>(null);

  const [appName, setAppName] = useState('');
  const [company, setCompany] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [email, setEmail] = useState('');
  const [packageName, setPackageName] = useState('');
  const [domain, setDomain] = useState('');
  const [callbackUrl, setCallbackUrl] = useState('');
  const [requestedPlan, setRequestedPlan] = useState<PackagePlan>('Growth');
  const [requestedRevSharePct, setRequestedRevSharePct] = useState<number>(
    PLAN_DEFAULTS.Growth.revSharePct
  );
  const [selectedGames, setSelectedGames] = useState<GameSlug[]>([
    'greedy-box',
    'greedy-baby',
    'greedy-lion',
    'gates-of-olympus',
    'mahjong-ways-2',
    'tembak-ikan',
  ]);
  const [notes, setNotes] = useState('');

  const counts = useMemo(() => {
    const pending = applications.filter((a) => a.status === 'Menunggu Review').length;
    const approved = applications.filter((a) => a.status === 'Disetujui').length;
    const rejected = applications.filter((a) => a.status === 'Ditolak').length;
    return { pending, approved, rejected };
  }, [applications]);

  const filteredApps = useMemo(() => {
    if (filterStatus === 'ALL') return applications;
    return applications.filter((a) => a.status === filterStatus);
  }, [applications, filterStatus]);

  const handlePlanChange = (plan: PackagePlan) => {
    setRequestedPlan(plan);
    setRequestedRevSharePct(PLAN_DEFAULTS[plan].revSharePct);
  };

  const toggleGame = (slug: GameSlug) => {
    setSelectedGames((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!appName.trim() || !company.trim() || !email.trim()) return;

    const cleanDomain =
      domain.trim() ||
      `games.${appName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'partner'}.id`;
    const cleanPkg =
      packageName.trim() ||
      `id.${appName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'partner'}.app`;

    onSubmitApplication({
      appName: appName.trim(),
      company: company.trim(),
      contactPerson: contactPerson.trim() || 'Tim Teknis Mitra',
      email: email.trim(),
      packageName: cleanPkg,
      domain: cleanDomain,
      callbackUrl: callbackUrl.trim() || `https://${cleanDomain}/api/dee-callback`,
      requestedPlan,
      requestedRevSharePct,
      selectedGames: selectedGames.length > 0 ? selectedGames : ['greedy-box', 'greedy-baby'],
      notes: notes.trim() || 'Pengajuan integrasi MiniGame Consol By DEE.',
    });

    setSubmitBanner(
      `Pengajuan mitra "${appName.trim()}" berhasil dikirim dan masuk ke antrean verifikasi admin.`
    );
    setAppName('');
    setCompany('');
    setContactPerson('');
    setEmail('');
    setPackageName('');
    setDomain('');
    setCallbackUrl('');
    setNotes('');
    window.setTimeout(() => setSubmitBanner(null), 5000);
  };

  const copyValue = (id: string, val: string) => {
    navigator.clipboard
      .writeText(val)
      .then(() => {
        setCopiedKey(id);
        window.setTimeout(() => setCopiedKey(null), 1600);
      })
      .catch(() => {});
  };

  return (
    <div className="space-y-6">
      {/* Top KPI Summary Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-[#333E59] bg-[#1E2433] p-4">
          <div className="text-xs font-medium text-slate-400">Menunggu Verifikasi Admin</div>
          <p className="text-2xl font-bold text-amber-400 font-mono tabular-nums mt-1">
            {counts.pending}
          </p>
          <p className="text-xs text-slate-400 mt-0.5">Siap diterbitkan App ID &amp; Tenant Key</p>
        </div>

        <div className="rounded-xl border border-[#333E59] bg-[#1E2433] p-4">
          <div className="text-xs font-medium text-slate-400">Mitra Disetujui &amp; Aktif</div>
          <p className="text-2xl font-bold text-teal-400 font-mono tabular-nums mt-1">
            {counts.approved}
          </p>
          <p className="text-xs text-slate-400 mt-0.5">Otomatis terdaftar di Manajemen Penyewa</p>
        </div>

        <div className="rounded-xl border border-[#333E59] bg-[#1E2433] p-4">
          <div className="text-xs font-medium text-slate-400">Total Pengajuan Masuk</div>
          <p className="text-2xl font-bold text-slate-100 font-mono tabular-nums mt-1">
            {applications.length}
          </p>
          <p className="text-xs text-slate-400 mt-0.5">Ditolak: {counts.rejected} pengajuan</p>
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Partner Self-Service Onboarding Form */}
        <section className="xl:col-span-5 rounded-xl border border-[#333E59] bg-[#1E2433] p-5 space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-100 inline-flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-amber-400" />
              Form Pendaftaran Mitra / Developer
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Calon penyewa mengisi detail aplikasi, domain/package, skema paket, dan pilihan game awal untuk ditinjau admin.
            </p>
          </div>

          {submitBanner && (
            <div className="rounded-lg border border-teal-500/30 bg-teal-500/10 px-3.5 py-2.5 text-xs text-teal-300 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
              <span>{submitBanner}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-300 mb-1">
                  Nama Aplikasi / Platform *
                </label>
                <input
                  type="text"
                  required
                  value={appName}
                  onChange={(e) => setAppName(e.target.value)}
                  placeholder="cth: KasirPintar Loyalty"
                  className="w-full px-3 py-2 rounded-lg border border-[#333E59] bg-[#141824] text-slate-100 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1">
                  Perusahaan / Badan Usaha *
                </label>
                <input
                  type="text"
                  required
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="cth: PT Kasir Digital Nusantara"
                  className="w-full px-3 py-2 rounded-lg border border-[#333E59] bg-[#141824] text-slate-100 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-300 mb-1">Nama Kontak / PIC</label>
                <input
                  type="text"
                  value={contactPerson}
                  onChange={(e) => setContactPerson(e.target.value)}
                  placeholder="Nama penanggung jawab"
                  className="w-full px-3 py-2 rounded-lg border border-[#333E59] bg-[#141824] text-slate-100 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1">Email Bisnis / Dev *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="dev@perusahaan.id"
                  className="w-full px-3 py-2 rounded-lg border border-[#333E59] bg-[#141824] text-slate-100 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-300 mb-1">
                  Package Name (Android/iOS)
                </label>
                <input
                  type="text"
                  value={packageName}
                  onChange={(e) => setPackageName(e.target.value)}
                  placeholder="id.perusahaan.app"
                  className="w-full px-3 py-2 rounded-lg border border-[#333E59] bg-[#141824] font-mono text-slate-100 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1">Domain Embed Web</label>
                <input
                  type="text"
                  value={domain}
                  onChange={(e) => setDomain(e.target.value)}
                  placeholder="games.perusahaan.id"
                  className="w-full px-3 py-2 rounded-lg border border-[#333E59] bg-[#141824] font-mono text-slate-100 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-300 mb-1">
                Webhook / Callback URL Skor &amp; Saldo
              </label>
              <input
                type="url"
                value={callbackUrl}
                onChange={(e) => setCallbackUrl(e.target.value)}
                placeholder="https://api.perusahaan.id/webhooks/dee-console"
                className="w-full px-3 py-2 rounded-lg border border-[#333E59] bg-[#141824] font-mono text-slate-100 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-300 mb-1">
                  Paket Langganan / Skema
                </label>
                <select
                  value={requestedPlan}
                  onChange={(e) => handlePlanChange(e.target.value as PackagePlan)}
                  className="w-full px-3 py-2 rounded-lg border border-[#333E59] bg-[#141824] font-medium text-slate-100 focus:border-amber-500 focus:outline-none"
                >
                  <option value="Starter">Starter ({formatIdr(PLAN_DEFAULTS.Starter.feeIdr)}/bln)</option>
                  <option value="Growth">Growth ({formatIdr(PLAN_DEFAULTS.Growth.feeIdr)}/bln)</option>
                  <option value="Enterprise">Enterprise ({formatIdr(PLAN_DEFAULTS.Enterprise.feeIdr)}/bln)</option>
                  <option value="Rev-Share">Rev-Share Murni (Rp 0/bln)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1">
                  Pengajuan Bagi Hasil (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={requestedRevSharePct}
                  onChange={(e) => setRequestedRevSharePct(Math.max(0, Number(e.target.value)))}
                  className="w-full px-3 py-2 rounded-lg border border-[#333E59] bg-[#141824] font-mono text-slate-100 tabular-nums focus:border-amber-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Game Selection */}
            <div className="space-y-2 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="font-semibold text-slate-300">
                  Pilihan Game Awal ({selectedGames.length}/{GAMES_CATALOG.length})
                </label>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setSelectedGames(GAMES_CATALOG.map((g) => g.slug))}
                    className="text-cyan-400 hover:underline cursor-pointer"
                  >
                    Semua {GAMES_CATALOG.length}
                  </button>
                  <span className="text-slate-600">·</span>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedGames(
                        GAMES_CATALOG.filter((g) => g.category === 'Slot & Lucky').map((g) => g.slug)
                      )
                    }
                    className="text-amber-400 hover:underline cursor-pointer"
                  >
                    Slot &amp; Lucky
                  </button>
                  <span className="text-slate-600">·</span>
                  <button
                    type="button"
                    onClick={() => setSelectedGames([])}
                    className="text-slate-400 hover:underline cursor-pointer"
                  >
                    Kosongkan
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5 max-h-44 overflow-y-auto p-2 rounded-lg border border-[#333E59] bg-[#141824]">
                {GAMES_CATALOG.map((g) => {
                  const checked = selectedGames.includes(g.slug);
                  return (
                    <label
                      key={g.slug}
                      className={`flex items-center gap-2 px-2 py-1.5 rounded border text-[11px] cursor-pointer ${
                        checked
                          ? 'bg-[#232A3D] border-amber-500/50 text-slate-100 font-medium'
                          : 'bg-transparent border-transparent text-slate-400'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleGame(g.slug)}
                        className="accent-amber-500 shrink-0"
                      />
                      <span className="truncate">{g.title}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-300 mb-1">Catatan Integrasi</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Estimasi trafik harian, rencana reward koin, atau kebutuhan khusus..."
                className="w-full px-3 py-2 rounded-lg border border-[#333E59] bg-[#141824] text-slate-100 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <UserPlus className="w-4 h-4" /> Kirim Pengajuan Mitra
            </button>
          </form>
        </section>

        {/* Admin Review & Approval Queue */}
        <section className="xl:col-span-7 space-y-4">
          <div className="rounded-xl border border-[#333E59] bg-[#1E2433] p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-100">
                Antrean Verifikasi &amp; Persetujuan Mitra
              </h3>
              <p className="text-xs text-slate-400">
                Setujui pengajuan untuk menerbitkan <code className="text-amber-400">app_id</code> dan{' '}
                <code className="text-amber-400">tenant_key</code> secara otomatis.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#141824] border border-[#333E59] text-xs">
              {(['ALL', 'Menunggu Review', 'Disetujui', 'Ditolak'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setFilterStatus(status)}
                  className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                    filterStatus === status
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {status === 'ALL' ? 'Semua' : status}
                </button>
              ))}
            </div>
          </div>

          {!canManageOnboarding && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-300 flex items-center gap-2">
              <Lock className="w-4 h-4 shrink-0" />
              <span>
                Hak persetujuan &amp; penolakan pengajuan mitra dinonaktifkan untuk admin simulasi saat ini.
              </span>
            </div>
          )}

          <div className="space-y-3">
            {filteredApps.length === 0 ? (
              <div className="rounded-xl border border-[#333E59] bg-[#1E2433] p-8 text-center text-xs text-slate-400">
                Tidak ada pengajuan mitra dengan status ini.
              </div>
            ) : (
              filteredApps.map((app) => {
                const statusColor =
                  app.status === 'Disetujui'
                    ? 'text-teal-400'
                    : app.status === 'Ditolak'
                      ? 'text-rose-400'
                      : 'text-amber-400';

                return (
                  <article
                    key={app.id}
                    className="rounded-xl border border-[#333E59] bg-[#1E2433] p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-sm font-bold text-slate-100">{app.appName}</h4>
                          <span className="text-slate-600">·</span>
                          <span className={`text-xs font-semibold ${statusColor}`}>
                            {app.status}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400 mt-1">
                          <span className="inline-flex items-center gap-1">
                            <Building2 className="w-3.5 h-3.5 text-slate-500" /> {app.company}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Mail className="w-3.5 h-3.5 text-slate-500" /> {app.email}
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                            <Clock className="w-3 h-3 text-slate-500" />{' '}
                            {new Date(app.submittedAt).toLocaleDateString('id-ID')}
                          </span>
                        </div>
                      </div>

                      <div className="text-right text-xs">
                        <span className="font-bold text-amber-400">{app.requestedPlan}</span>
                        <span className="text-slate-500"> · </span>
                        <span className="font-mono font-semibold text-slate-200 tabular-nums">
                          Rev-Share {app.requestedRevSharePct}%
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-[#141824] border border-[#333E59] rounded-lg p-3">
                      <div className="flex items-center gap-1.5 text-slate-300 truncate">
                        <Globe className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        <span className="font-mono text-[11px] truncate">{app.domain}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-slate-300 truncate">
                        <Gamepad2 className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        <span className="font-mono text-[11px] truncate">
                          {app.packageName} · {app.selectedGames.length} game
                        </span>
                      </div>
                      <div className="sm:col-span-2 flex items-center gap-1.5 text-slate-400 truncate">
                        <Webhook className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        <span className="font-mono text-[11px] truncate">{app.callbackUrl}</span>
                      </div>
                    </div>

                    {app.notes && (
                      <p className="text-xs text-slate-300 leading-relaxed">{app.notes}</p>
                    )}

                    {/* Issued Credentials Box when Approved */}
                    {app.status === 'Disetujui' && app.issuedAppId && app.issuedEmbedKey && (
                      <div className="rounded-lg border border-teal-500/30 bg-teal-500/10 p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div className="space-y-1 font-mono text-[11px]">
                          <div className="flex items-center gap-2">
                            <span className="text-teal-300 font-semibold">app_id:</span>
                            <code className="text-slate-100 font-bold">{app.issuedAppId}</code>
                            <button
                              type="button"
                              onClick={() => copyValue(`${app.id}_app`, app.issuedAppId || '')}
                              className="text-teal-300 hover:text-teal-200 cursor-pointer"
                              title="Salin App ID"
                            >
                              {copiedKey === `${app.id}_app` ? (
                                <Check className="w-3.5 h-3.5" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-teal-300 font-semibold">tenant_key:</span>
                            <code className="text-slate-100 font-bold">{app.issuedEmbedKey}</code>
                            <button
                              type="button"
                              onClick={() => copyValue(`${app.id}_key`, app.issuedEmbedKey || '')}
                              className="text-teal-300 hover:text-teal-200 cursor-pointer"
                              title="Salin Tenant Key"
                            >
                              {copiedKey === `${app.id}_key` ? (
                                <Check className="w-3.5 h-3.5" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </div>

                        {app.issuedTenantId && (
                          <button
                            type="button"
                            onClick={() => onOpenSdkForTenant(app.issuedTenantId!)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs cursor-pointer"
                          >
                            Buka di SDK &amp; Sandbox <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )}

                    {/* Action Buttons for Pending Review */}
                    {app.status === 'Menunggu Review' && (
                      <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                        <button
                          type="button"
                          disabled={!canManageOnboarding}
                          onClick={() => onRejectApplication(app.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-500/30 bg-rose-500/15 hover:bg-rose-500/25 disabled:opacity-40 disabled:cursor-not-allowed text-rose-300 text-xs font-semibold cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Tolak Pengajuan
                        </button>
                        <button
                          type="button"
                          disabled={!canManageOnboarding}
                          onClick={() => onApproveApplication(app.id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 text-xs font-bold cursor-pointer"
                        >
                          <KeyRound className="w-3.5 h-3.5" /> Setujui &amp; Terbitkan App ID
                        </button>
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
