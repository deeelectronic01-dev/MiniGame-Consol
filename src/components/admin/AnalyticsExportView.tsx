import React, { useState, useMemo } from 'react';
import { Download, FileJson, FileSpreadsheet, Lock } from 'lucide-react';
import { GlobalGameStats, TenantApp } from '../../types/admin';
import { GameSlug } from '../../types/console';
import { GAMES_CATALOG } from '../../data/gamesCatalog';
import { HorizontalBarChart } from './AdminCharts';
import { formatIdr } from '../../data/adminSeed';

interface AnalyticsExportViewProps {
  tenants: TenantApp[];
  globalGames: Record<GameSlug, GlobalGameStats>;
  canAccessSdkExport?: boolean;
}

type RangeKey = 'today' | '7d' | '30d';

const RANGE_MULTIPLIER: Record<RangeKey, number> = {
  today: 0.12,
  '7d': 0.45,
  '30d': 1,
};

export const AnalyticsExportView: React.FC<AnalyticsExportViewProps> = ({
  tenants,
  globalGames,
  canAccessSdkExport = true,
}) => {
  const [range, setRange] = useState<RangeKey>('30d');
  const [selectedTenantId, setSelectedTenantId] = useState<string>('ALL');

  const mult = RANGE_MULTIPLIER[range];

  const scopedTenants = useMemo(() => {
    const list =
      selectedTenantId === 'ALL'
        ? tenants
        : tenants.filter((t) => t.id === selectedTenantId);

    return list.map((t) => ({
      ...t,
      scaledSessions: Math.round(t.totalSessions * mult),
      scaledCoins: Math.round(t.totalCoinsVolume * mult),
      scaledRevenue: Math.round(t.monthlyRevenueIdr * mult),
      avgDurationSec: 118 + (t.allowedGames.length % 5) * 14,
      conversionPct: Number((19.5 + (t.revSharePct % 8) * 1.4).toFixed(1)),
    }));
  }, [tenants, selectedTenantId, mult]);

  const scopedGames = useMemo(() => {
    const selectedTenant = tenants.find((t) => t.id === selectedTenantId);
    const tenantScale = selectedTenant
      ? Math.max(0.08, selectedTenant.totalSessions / Math.max(1, tenants.reduce((s, x) => s + x.totalSessions, 0)))
      : 1;

    return GAMES_CATALOG.filter(
      (g) => !selectedTenant || selectedTenant.allowedGames.includes(g.slug)
    )
      .map((g) => {
        const st = globalGames[g.slug];
        const plays = Math.round((st?.totalPlays || 1000) * mult * tenantScale);
        const coins = Math.round((st?.totalCoinsVolume || 20000) * mult * tenantScale);
        return {
          ...g,
          plays,
          coins,
          avgDurationSec: st?.avgDurationSec || 105,
          conversionRatePct: st?.conversionRatePct || 21.0,
        };
      })
      .sort((a, b) => b.plays - a.plays);
  }, [tenants, selectedTenantId, globalGames, mult]);

  const triggerDownload = (filename: string, content: string, mime: string) => {
    if (!canAccessSdkExport) return;
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExportCsv = () => {
    if (!canAccessSdkExport) return;
    const header = [
      'Tipe',
      'Nama',
      'ID/Slug',
      'Rentang',
      'Sesi/Putaran',
      'RataDurasi(detik)',
      'VolumeKoinVirtual',
      'Konversi(%)',
    ].join(',');

    const tenantRows = scopedTenants.map((t) =>
      [
        'Tenant',
        `"${t.name}"`,
        t.appId,
        range,
        t.scaledSessions,
        t.avgDurationSec,
        t.scaledCoins,
        t.conversionPct,
      ].join(',')
    );

    const gameRows = scopedGames.map((g) =>
      [
        'Game',
        `"${g.title}"`,
        g.slug,
        range,
        g.plays,
        g.avgDurationSec,
        g.coins,
        g.conversionRatePct,
      ].join(',')
    );

    const csv = [header, ...tenantRows, ...gameRows].join('\n');
    triggerDownload(`dee-cloud-analytics-${range}.csv`, csv, 'text/csv;charset=utf-8;');
  };

  const handleExportJson = () => {
    if (!canAccessSdkExport) return;
    const payload = {
      exportedAt: new Date().toISOString(),
      platform: 'MiniGame Consol By DEE — Admin Cloud',
      range,
      tenantFilter: selectedTenantId,
      tenants: scopedTenants.map((t) => ({
        appId: t.appId,
        name: t.name,
        status: t.status,
        sessions: t.scaledSessions,
        avgDurationSec: t.avgDurationSec,
        virtualCoinsVolume: t.scaledCoins,
        revenueIdr: t.scaledRevenue,
      })),
      games: scopedGames.map((g) => ({
        slug: g.slug,
        title: g.title,
        category: g.category,
        plays: g.plays,
        avgDurationSec: g.avgDurationSec,
        virtualCoinsVolume: g.coins,
        conversionRatePct: g.conversionRatePct,
      })),
    };
    triggerDownload(
      `dee-cloud-analytics-${range}.json`,
      JSON.stringify(payload, null, 2),
      'application/json'
    );
  };

  return (
    <div className="space-y-6">
      {/* Filter & Export Toolbar */}
      <div className="rounded-xl border border-[#333E59] bg-[#1E2433] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#141824] border border-[#333E59]">
            {(
              [
                { key: 'today', label: 'Hari Ini' },
                { key: '7d', label: '7 Hari' },
                { key: '30d', label: '30 Hari' },
              ] as const
            ).map((r) => (
              <button
                key={r.key}
                type="button"
                onClick={() => setRange(r.key)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  range === r.key
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>

          <select
            value={selectedTenantId}
            onChange={(e) => setSelectedTenantId(e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#333E59] bg-[#141824] text-xs text-slate-100 focus:outline-none focus:border-amber-500"
          >
            <option value="ALL">Semua Penyewa ({tenants.length})</option>
            {tenants.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} ({t.appId})
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!canAccessSdkExport}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#333E59] bg-[#232A3D] hover:bg-[#2A3248] disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold text-slate-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-4 h-4 text-teal-400" /> Ekspor CSV
          </button>
          <button
            type="button"
            disabled={!canAccessSdkExport}
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-bold text-slate-950 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <FileJson className="w-4 h-4" /> Ekspor JSON
          </button>
        </div>
      </div>

      {!canAccessSdkExport && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-300 flex items-center gap-2">
          <Lock className="w-4 h-4 shrink-0" />
          <span>
            Hak akses ekspor data CSV/JSON dibatasi untuk akun admin simulasi saat ini.
          </span>
        </div>
      )}

      {/* Comparison Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="rounded-xl border border-[#333E59] bg-[#1E2433] p-5 space-y-4">
          <h3 className="text-sm font-bold text-slate-100">
            Perbandingan Sesi per Penyewa
          </h3>
          <HorizontalBarChart
            items={scopedTenants.map((t) => ({
              label: t.name,
              value: t.scaledSessions,
              formattedValue: `${t.scaledSessions.toLocaleString('id-ID')} sesi`,
              color: t.status === 'Suspended' ? '#FB7185' : '#22D3EE',
            }))}
          />
        </section>

        <section className="rounded-xl border border-[#333E59] bg-[#1E2433] p-5 space-y-4">
          <h3 className="text-sm font-bold text-slate-100">
            Top 6 Game Berdasarkan Volume Koin / Taruhan
          </h3>
          <HorizontalBarChart
            items={scopedGames.slice(0, 6).map((g) => ({
              label: g.title,
              value: g.coins,
              formattedValue: `${g.coins.toLocaleString('id-ID')} koin`,
              color: g.category === 'Slot & Lucky' ? '#F59E0B' : '#14B8A6',
            }))}
          />
        </section>
      </div>

      {/* Detailed Tenant & Game Analytics Table */}
      <section className="rounded-xl border border-[#333E59] bg-[#1E2433] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#333E59] flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-100">
            Rincian Statistik Performa per Game
          </h3>
          <button
            type="button"
            disabled={!canAccessSdkExport}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1 text-xs font-semibold text-amber-400 hover:text-amber-300 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Unduh Tabel
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#333E59] bg-[#232A3D] text-[11px] font-semibold text-slate-400">
                <th className="py-2.5 px-4">Judul Mini Game</th>
                <th className="py-2.5 px-4">Kategori</th>
                <th className="py-2.5 px-4 text-right">Putaran / Sesi</th>
                <th className="py-2.5 px-4 text-right">Rata-rata Durasi</th>
                <th className="py-2.5 px-4 text-right">Total Taruhan / Koin</th>
                <th className="py-2.5 px-4 text-right">Konversi Interaksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#333E59]/70 text-xs tabular-nums">
              {scopedGames.map((g) => (
                <tr key={g.slug} className="hover:bg-[#232A3D]/60 transition-colors">
                  <td className="py-2.5 px-4 font-semibold text-slate-100">{g.title}</td>
                  <td className="py-2.5 px-4 text-slate-400">{g.category}</td>
                  <td className="py-2.5 px-4 text-right font-mono text-slate-100">
                    {g.plays.toLocaleString('id-ID')}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono text-slate-400">
                    {g.avgDurationSec} dtk
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono text-amber-400 font-semibold">
                    {g.coins.toLocaleString('id-ID')}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono text-teal-400 font-semibold">
                    {g.conversionRatePct}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Tenant Financial Summary Table */}
      <section className="rounded-xl border border-[#333E59] bg-[#1E2433] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#333E59]">
          <h3 className="text-sm font-bold text-slate-100">Ringkasan Metrik per Penyewa</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#333E59] bg-[#232A3D] text-[11px] font-semibold text-slate-400">
                <th className="py-2.5 px-4">Tenant</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4 text-right">Sesi ({range})</th>
                <th className="py-2.5 px-4 text-right">Volume Koin</th>
                <th className="py-2.5 px-4 text-right">Estimasi Pendapatan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#333E59]/70 text-xs tabular-nums">
              {scopedTenants.map((t) => (
                <tr key={t.id} className="hover:bg-[#232A3D]/60 transition-colors">
                  <td className="py-2.5 px-4 font-semibold text-slate-100">
                    {t.name} <span className="font-mono text-slate-400 font-normal">({t.appId})</span>
                  </td>
                  <td className="py-2.5 px-4 text-slate-300">{t.status}</td>
                  <td className="py-2.5 px-4 text-right font-mono text-slate-100">
                    {t.scaledSessions.toLocaleString('id-ID')}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono text-slate-300">
                    {t.scaledCoins.toLocaleString('id-ID')}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono font-semibold text-teal-400">
                    {formatIdr(t.scaledRevenue)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
