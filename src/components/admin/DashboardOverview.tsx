import React, { useState, useMemo } from 'react';
import {
  Users,
  UserPlus,
  Gamepad2,
  Wallet,
  TrendingUp,
  CheckCircle2,
  ArrowRight,
  Radio,
  Filter,
} from 'lucide-react';
import { AdminLiveEvent, AdminTab, LiveTrendPoint, TenantApp } from '../../types/admin';
import { formatIdr } from '../../data/adminSeed';
import { LiveTrendChart } from './AdminCharts';

interface DashboardOverviewProps {
  tenants: TenantApp[];
  events: AdminLiveEvent[];
  trendData: LiveTrendPoint[];
  isLive: boolean;
  newUsersToday: number;
  newUsersYesterday: number;
  canManageTenants?: boolean;
  onNavigate: (tab: AdminTab) => void;
  onQuickAddTenant: () => void;
}

export const DashboardOverview: React.FC<DashboardOverviewProps> = ({
  tenants,
  events,
  trendData,
  isLive,
  newUsersToday,
  newUsersYesterday,
  canManageTenants = true,
  onNavigate,
  onQuickAddTenant,
}) => {
  const [filterTenantId, setFilterTenantId] = useState<string>('ALL');
  const [filterEventType, setFilterEventType] = useState<string>('ALL');

  const totals = useMemo(() => {
    const activeUsers = tenants.reduce(
      (sum, t) => sum + (t.status === 'Suspended' ? 0 : t.activeUsers),
      0
    );
    const totalSessions = tenants.reduce((sum, t) => sum + t.totalSessions, 0);
    const totalRevenue = tenants.reduce((sum, t) => sum + t.monthlyRevenueIdr, 0);
    const activeTenantsCount = tenants.filter((t) => t.status === 'Aktif').length;
    return { activeUsers, totalSessions, totalRevenue, activeTenantsCount };
  }, [tenants]);

  const filteredEvents = useMemo(() => {
    return events.filter((ev) => {
      const tOk = filterTenantId === 'ALL' || ev.tenantId === filterTenantId;
      const eOk = filterEventType === 'ALL' || ev.eventType === filterEventType;
      return tOk && eOk;
    });
  }, [events, filterTenantId, filterEventType]);

  const newUserDeltaPct =
    newUsersYesterday > 0
      ? (((newUsersToday - newUsersYesterday) / newUsersYesterday) * 100).toFixed(1)
      : '12.4';

  const hasTenants = tenants.length > 0;
  const hasAssignedGames = tenants.some((t) => t.allowedGames.length > 0);
  const hasCallbackConfigured = tenants.some((t) => Boolean(t.domain && t.callbackUrl));
  const hasEmbedActive = tenants.some((t) => t.status === 'Aktif' && Boolean(t.embedKey));

  const checklistSteps = [
    {
      num: '01',
      title: 'Buat Aplikasi / Tenant',
      done: hasTenants,
      cta: canManageTenants ? 'Tambah Tenant' : 'Lihat Tenant',
      action: canManageTenants ? onQuickAddTenant : () => onNavigate('tenants'),
    },
    {
      num: '02',
      title: 'Pilih & Assign Game',
      done: hasAssignedGames,
      cta: 'Atur Game',
      action: () => onNavigate('tenants'),
    },
    {
      num: '03',
      title: 'Package Name & Callback',
      done: hasCallbackConfigured,
      cta: 'Konfigurasi',
      action: () => onNavigate('tenants'),
    },
    {
      num: '04',
      title: 'Aktifkan SDK Embed',
      done: hasEmbedActive,
      cta: 'Buka SDK',
      action: () => onNavigate('sdk'),
    },
  ];

  return (
    <div className="w-full space-y-6">
      {/* 4 Main Real-Time KPI Cards (Always 2x2 Grid across all viewports) */}
      <section
        aria-label="Metrik Utama Real-Time"
        className="grid grid-cols-2 gap-3 sm:gap-4 w-full"
      >
        {/* Kartu 1 (Kiri Atas): Pengguna Aktif Realtime (Cyan-Teal) */}
        <article className="min-w-0 w-full rounded-2xl border border-cyan-400/30 bg-gradient-to-br from-cyan-500/12 via-[#1E2433] to-[#1B2130] p-3 sm:p-5 flex flex-col justify-between gap-2.5 sm:gap-4 shadow-sm hover:border-cyan-400/50 transition-colors">
          <div className="flex items-start justify-between gap-2 sm:gap-3 min-w-0">
            <div className="space-y-0.5 sm:space-y-1 min-w-0 flex-1">
              <p className="text-[11px] sm:text-xs font-semibold text-cyan-300/90 leading-snug line-clamp-2 sm:truncate">
                Pengguna Aktif Realtime
              </p>
              <p className="text-base sm:text-2xl font-bold text-slate-50 font-mono tabular-nums tracking-tight truncate">
                {totals.activeUsers.toLocaleString('id-ID')}
              </p>
            </div>
            <div
              className="w-8 h-8 sm:w-11 sm:h-11 rounded-lg sm:rounded-xl bg-cyan-500/15 border border-cyan-400/35 text-cyan-300 flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <Users className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
          </div>
          <div className="pt-2 border-t border-cyan-400/15 flex items-center gap-1 sm:gap-1.5 text-[11px] sm:text-xs text-teal-300 font-medium tabular-nums min-w-0">
            <TrendingUp className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
            <span className="truncate">+8,4% dibanding jam lalu</span>
          </div>
        </article>

        {/* Kartu 2 (Kanan Atas): Pengguna Baru Hari Ini (Violet-Indigo) */}
        <article className="min-w-0 w-full rounded-2xl border border-indigo-400/30 bg-gradient-to-br from-indigo-500/12 via-[#1E2433] to-[#1B2130] p-3 sm:p-5 flex flex-col justify-between gap-2.5 sm:gap-4 shadow-sm hover:border-indigo-400/50 transition-colors">
          <div className="flex items-start justify-between gap-2 sm:gap-3 min-w-0">
            <div className="space-y-0.5 sm:space-y-1 min-w-0 flex-1">
              <p className="text-[11px] sm:text-xs font-semibold text-indigo-300/95 leading-snug line-clamp-2 sm:truncate">
                Pengguna Baru Hari Ini
              </p>
              <p className="text-base sm:text-2xl font-bold text-slate-50 font-mono tabular-nums tracking-tight truncate">
                {newUsersToday.toLocaleString('id-ID')}
              </p>
            </div>
            <div
              className="w-8 h-8 sm:w-11 sm:h-11 rounded-lg sm:rounded-xl bg-indigo-500/15 border border-indigo-400/35 text-indigo-300 flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <UserPlus className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
          </div>
          <div className="pt-2 border-t border-indigo-400/15 text-[11px] sm:text-xs text-slate-300 tabular-nums truncate">
            Kemarin: {newUsersYesterday.toLocaleString('id-ID')} ·{' '}
            <span className="text-indigo-300 font-semibold">+{newUserDeltaPct}%</span>
          </div>
        </article>

        {/* Kartu 3 (Kiri Bawah): Total Sesi & Putaran Game (Amber-Gold) */}
        <article className="min-w-0 w-full rounded-2xl border border-amber-400/30 bg-gradient-to-br from-amber-500/12 via-[#1E2433] to-[#1B2130] p-3 sm:p-5 flex flex-col justify-between gap-2.5 sm:gap-4 shadow-sm hover:border-amber-400/50 transition-colors">
          <div className="flex items-start justify-between gap-2 sm:gap-3 min-w-0">
            <div className="space-y-0.5 sm:space-y-1 min-w-0 flex-1">
              <p className="text-[11px] sm:text-xs font-semibold text-amber-300/95 leading-snug line-clamp-2 sm:truncate">
                Total Sesi &amp; Putaran Game
              </p>
              <p className="text-base sm:text-2xl font-bold text-slate-50 font-mono tabular-nums tracking-tight truncate">
                {totals.totalSessions.toLocaleString('id-ID')}
              </p>
            </div>
            <div
              className="w-8 h-8 sm:w-11 sm:h-11 rounded-lg sm:rounded-xl bg-amber-500/15 border border-amber-400/35 text-amber-300 flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <Gamepad2 className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
          </div>
          <div className="pt-2 border-t border-amber-400/15 text-[11px] sm:text-xs text-slate-300 tabular-nums truncate">
            <span className="text-amber-300 font-semibold">14 game aktif</span> · lintas{' '}
            {tenants.length} tenant
          </div>
        </article>

        {/* Kartu 4 (Kanan Bawah): Pendapatan Sewa & Rev-Share (Emerald-Jade) */}
        <article className="min-w-0 w-full rounded-2xl border border-emerald-400/30 bg-gradient-to-br from-emerald-500/12 via-[#1E2433] to-[#1B2130] p-3 sm:p-5 flex flex-col justify-between gap-2.5 sm:gap-4 shadow-sm hover:border-emerald-400/50 transition-colors">
          <div className="flex items-start justify-between gap-2 sm:gap-3 min-w-0">
            <div className="space-y-0.5 sm:space-y-1 min-w-0 flex-1">
              <p className="text-[11px] sm:text-xs font-semibold text-emerald-300/95 leading-snug line-clamp-2 sm:truncate">
                Pendapatan Sewa &amp; Rev-Share
              </p>
              <p className="text-[15px] sm:text-2xl font-bold text-slate-50 font-mono tabular-nums tracking-tight truncate">
                {formatIdr(totals.totalRevenue)}
              </p>
            </div>
            <div
              className="w-8 h-8 sm:w-11 sm:h-11 rounded-lg sm:rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <Wallet className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
          </div>
          <div className="pt-2 border-t border-emerald-400/15 flex items-center gap-1 sm:gap-1.5 text-[11px] sm:text-xs text-emerald-300 font-medium tabular-nums min-w-0">
            <TrendingUp className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
            <span className="truncate">+14,2% proyeksi bulan berjalan</span>
          </div>
        </article>
      </section>

      {/* System Status Banner & Onboarding Checklist */}
      <section className="rounded-xl border border-[#333E59] bg-[#1E2433] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 text-xs font-medium text-teal-400">
              <Radio className="w-3.5 h-3.5" />
              <span>
                Infrastruktur Cloud Konsol Beroperasi Normal · {totals.activeTenantsCount} dari {tenants.length} Tenant Aktif
              </span>
            </div>
            <h2 className="text-lg font-bold text-slate-100">
              Alur Cepat Aktivasi Mitra &amp; Penyewa Konsol
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('onboarding')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#333E59] bg-[#232A3D] hover:bg-[#2A3248] text-slate-200 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Pendaftaran Mitra
            </button>
            <button
              type="button"
              onClick={() => onNavigate('sdk')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Buka SDK &amp; Sandbox <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:gap-4 w-full pt-1">
          {checklistSteps.map((step) => (
            <div
              key={step.num}
              className="min-w-0 w-full rounded-xl border border-[#333E59] bg-[#232A3D] p-3 sm:p-4 flex flex-col justify-between gap-2.5 sm:gap-3"
            >
              <div className="flex items-start justify-between gap-2 min-w-0">
                <div className="min-w-0 flex-1">
                  <span className="block text-[10px] sm:text-[11px] font-mono font-semibold text-amber-400 truncate">
                    Langkah {step.num}
                  </span>
                  <h3 className="text-[11px] sm:text-xs font-bold text-slate-100 mt-0.5 leading-snug break-words">
                    {step.title}
                  </h3>
                </div>
                <CheckCircle2
                  className={`w-4 h-4 shrink-0 mt-0.5 ${step.done ? 'text-teal-400' : 'text-slate-600'}`}
                />
              </div>
              <button
                type="button"
                onClick={step.action}
                className="text-left text-[11px] sm:text-xs font-semibold text-amber-400 hover:text-amber-300 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap min-w-0"
              >
                <span className="truncate">{step.cta}</span>
                <ArrowRight className="w-3 h-3 shrink-0" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Real-Time Chart & Live Event Feed */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <section className="xl:col-span-7 rounded-xl border border-[#333E59] bg-[#1E2433] p-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-slate-100">
              Grafik Tren Trafik &amp; Sesi Real-Time
            </h3>
            <p className="text-xs text-slate-400">
              Pemantauan serentak pengguna aktif dan putaran game di seluruh tenant terhubung.
            </p>
          </div>
          <LiveTrendChart data={trendData} isLive={isLive} />
        </section>

        <section className="xl:col-span-5 rounded-xl border border-[#333E59] bg-[#1E2433] overflow-hidden flex flex-col">
          <div className="p-4 border-b border-[#333E59] space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-100">Feed Aktivitas &amp; Event Real-Time</h3>
              <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                {filteredEvents.length} event
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="relative">
                <Filter className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  value={filterTenantId}
                  onChange={(e) => setFilterTenantId(e.target.value)}
                  className="w-full pl-8 pr-2 py-1.5 rounded-lg border border-[#333E59] bg-[#141824] text-xs text-slate-200 focus:outline-none focus:border-amber-500"
                >
                  <option value="ALL">Semua Tenant</option>
                  {tenants.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>

              <select
                value={filterEventType}
                onChange={(e) => setFilterEventType(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[#333E59] bg-[#141824] text-xs text-slate-200 focus:outline-none focus:border-amber-500"
              >
                <option value="ALL">Semua Event</option>
                <option value="GAME_STARTED">GAME_STARTED</option>
                <option value="SCORE_CHANGED">SCORE_CHANGED</option>
                <option value="GAME_OVER">GAME_OVER</option>
                <option value="BALANCE_CHANGED">BALANCE_CHANGED</option>
                <option value="AD_REQUESTED">AD_REQUESTED</option>
                <option value="SUBSCRIPTION_EVENT">SUBSCRIPTION_EVENT</option>
              </select>
            </div>
          </div>

          <div className="divide-y divide-[#333E59]/70 max-h-[300px] overflow-y-auto">
            {filteredEvents.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                Belum ada event yang cocok dengan filter ini.
              </div>
            ) : (
              filteredEvents.slice(0, 15).map((ev) => (
                <div
                  key={ev.id}
                  className="px-4 py-2.5 hover:bg-[#232A3D] transition-colors flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs">
                      <span className="font-semibold text-slate-100 truncate">{ev.tenantName}</span>
                      <span className="text-slate-600">·</span>
                      <span className="font-mono text-[11px] text-cyan-400">{ev.eventType}</span>
                    </div>
                    <p className="text-xs text-slate-400 truncate mt-0.5">
                      {ev.gameTitle} — {ev.detail}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="block text-xs font-mono font-semibold text-amber-300 tabular-nums">
                      {ev.valueLabel}
                    </span>
                    <span className="block text-[10px] font-mono text-slate-500 tabular-nums">
                      {new Date(ev.timestamp).toLocaleTimeString('id-ID')}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
