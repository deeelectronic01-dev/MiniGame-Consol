import React, { useState, useMemo } from 'react';
import { Sliders, DollarSign, ShieldCheck, CheckCircle2, Play } from 'lucide-react';
import { MonetizationConfig } from '../types/console';

interface MonetizationPanelProps {
  config: MonetizationConfig;
  onUpdateConfig: (next: MonetizationConfig) => void;
  onSimulateAdHook: (type: 'interstitial' | 'rewarded') => void;
}

export const MonetizationPanel: React.FC<MonetizationPanelProps> = ({
  config,
  onUpdateConfig,
  onSimulateAdHook,
}) => {
  // Revenue simulator inputs
  const [mau, setMau] = useState(25000);
  const [sessionsPerDay, setSessionsPerDay] = useState(2.5);
  const [interstitialEcpm, setInterstitialEcpm] = useState(3.2);
  const [rewardedEcpm, setRewardedEcpm] = useState(8.5);
  const [rewardedShareOfSessions, setRewardedShareOfSessions] = useState(35);
  const [fillRatePct, setFillRatePct] = useState(85);
  const [hookTestMessage, setHookTestMessage] = useState<string | null>(null);

  const simulation = useMemo(() => {
    const daysInMonth = 30;
    const totalSessions = mau * sessionsPerDay * daysInMonth;
    const fill = fillRatePct / 100;

    const interstitialImpressions = config.interstitialEnabled
      ? (totalSessions / Math.max(1, config.interstitialEveryNGames)) * fill
      : 0;
    const rewardedImpressions = config.rewardedEnabled
      ? totalSessions * (rewardedShareOfSessions / 100) * fill
      : 0;

    const grossInterstitial = (interstitialImpressions / 1000) * interstitialEcpm;
    const grossRewarded = (rewardedImpressions / 1000) * rewardedEcpm;
    const totalGross = grossInterstitial + grossRewarded;

    const partnerRevenue = totalGross * (config.partnerSharePct / 100);
    const platformRevenue = totalGross * (config.platformSharePct / 100);
    const arpu = mau > 0 ? partnerRevenue / mau : 0;

    return {
      totalImpressions: Math.round(interstitialImpressions + rewardedImpressions),
      totalGross,
      partnerRevenue,
      platformRevenue,
      arpu,
    };
  }, [
    config,
    fillRatePct,
    interstitialEcpm,
    mau,
    rewardedEcpm,
    rewardedShareOfSessions,
    sessionsPerDay,
  ]);

  const handleShareSlider = (partnerPct: number) => {
    const clamped = Math.max(0, Math.min(100, partnerPct));
    onUpdateConfig({
      ...config,
      partnerSharePct: clamped,
      platformSharePct: 100 - clamped,
    });
  };

  const triggerTest = (type: 'interstitial' | 'rewarded') => {
    onSimulateAdHook(type);
    setHookTestMessage(
      type === 'rewarded'
        ? `Hook Rewarded Ad dipicu! Event AD_REQUESTED dikirim & +${config.rewardedCoinBonus} koin disiapkan.`
        : 'Hook Interstitial Ad dipicu! Event AD_REQUESTED dikirim ke SDK aplikasi induk.'
    );
    setTimeout(() => setHookTestMessage(null), 4000);
  };

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <p className="text-xs font-medium text-emerald-400">Konfigurasi Ad Hook & Skema Bagi Hasil</p>
        <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
          Panel Monetisasi & Bagi Hasil Mitra
        </h2>
        <p className="text-sm text-slate-300 max-w-2xl">
          Atur pemicu slot iklan Interstitial dan Rewarded, tentukan persentase pembagian pendapatan mitra vs platform DEE, serta hitung estimasi pendapatan bulanan.
        </p>
      </div>

      {/* Ad Hooks & Revenue Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#131A26] p-5 space-y-5">
          <div className="flex items-center gap-2 text-white font-bold text-base">
            <Sliders className="w-4 h-4 text-amber-400" />
            <h3>Pengaturan Slot & Hook Iklan</h3>
          </div>

          {/* Interstitial Hook */}
          <div className="rounded-xl border border-white/10 bg-[#0B0F17] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-semibold text-white">Interstitial Ad Hook</h4>
                <p className="text-xs text-slate-400">Muncul otomatis saat jeda setelah game selesai.</p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onUpdateConfig({ ...config, interstitialEnabled: !config.interstitialEnabled })
                }
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  config.interstitialEnabled
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                {config.interstitialEnabled ? 'Aktif' : 'Nonaktif'}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Muncul setiap N Game Over</label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={config.interstitialEveryNGames}
                  onChange={(e) =>
                    onUpdateConfig({
                      ...config,
                      interstitialEveryNGames: Math.max(1, Number(e.target.value) || 1),
                    })
                  }
                  className="w-full px-3 py-1.5 rounded bg-slate-900 border border-white/10 text-xs text-white tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Jeda Minimal (detik)</label>
                <input
                  type="number"
                  min={10}
                  max={300}
                  value={config.interstitialCooldownSec}
                  onChange={(e) =>
                    onUpdateConfig({
                      ...config,
                      interstitialCooldownSec: Math.max(10, Number(e.target.value) || 30),
                    })
                  }
                  className="w-full px-3 py-1.5 rounded bg-slate-900 border border-white/10 text-xs text-white tabular-nums"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => triggerTest('interstitial')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-sky-300 cursor-pointer"
            >
              <Play className="w-3 h-3 fill-current" /> Uji Hook Interstitial
            </button>
          </div>

          {/* Rewarded Hook */}
          <div className="rounded-xl border border-white/10 bg-[#0B0F17] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-semibold text-white">Rewarded Ad Hook</h4>
                <p className="text-xs text-slate-400">Pemain menonton iklan atas kemauan sendiri demi bonus koin.</p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onUpdateConfig({ ...config, rewardedEnabled: !config.rewardedEnabled })
                }
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  config.rewardedEnabled
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                {config.rewardedEnabled ? 'Aktif' : 'Nonaktif'}
              </button>
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Bonus Koin Virtual per Tayangan</label>
              <input
                type="number"
                min={25}
                step={25}
                value={config.rewardedCoinBonus}
                onChange={(e) =>
                  onUpdateConfig({
                    ...config,
                    rewardedCoinBonus: Math.max(25, Number(e.target.value) || 50),
                  })
                }
                className="w-full px-3 py-1.5 rounded bg-slate-900 border border-white/10 text-xs text-white tabular-nums"
              />
            </div>

            <button
              type="button"
              onClick={() => triggerTest('rewarded')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-xs font-semibold text-slate-950 cursor-pointer"
            >
              <Play className="w-3 h-3 fill-current" /> Uji Hook Rewarded (+{config.rewardedCoinBonus} Koin)
            </button>
          </div>

          {hookTestMessage && (
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{hookTestMessage}</span>
            </div>
          )}

          {/* Revenue Split Slider */}
          <div className="rounded-xl border border-white/10 bg-[#0B0F17] p-4 space-y-3">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-white">Rasio Bagi Hasil (Revenue Share)</span>
              <span className="text-amber-400 tabular-nums">
                Mitra {config.partnerSharePct}% / DEE {config.platformSharePct}%
              </span>
            </div>
            <input
              type="range"
              min={10}
              max={90}
              step={5}
              value={config.partnerSharePct}
              onChange={(e) => handleShareSlider(Number(e.target.value))}
              className="w-full accent-amber-500 cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-slate-400 tabular-nums">
              <span>Mitra (Aplikasi/Web Induk): {config.partnerSharePct}%</span>
              <span>Platform DEE: {config.platformSharePct}%</span>
            </div>
          </div>
        </div>

        {/* Right: Revenue Simulation Calculator */}
        <div className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#131A26] p-5 space-y-5">
          <div className="flex items-center gap-2 text-white font-bold text-base">
            <DollarSign className="w-4 h-4 text-emerald-400" />
            <h3>Kalkulator Simulasi Pendapatan Bulanan</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-300 mb-1">Pengguna Aktif Bulanan (MAU)</label>
              <input
                type="number"
                min={100}
                step={500}
                value={mau}
                onChange={(e) => setMau(Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-3 py-2 rounded-lg bg-[#0B0F17] border border-white/10 text-xs text-white tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-300 mb-1">Rata-rata Sesi / Pemain / Hari</label>
              <input
                type="number"
                min={0.5}
                step={0.5}
                value={sessionsPerDay}
                onChange={(e) => setSessionsPerDay(Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-3 py-2 rounded-lg bg-[#0B0F17] border border-white/10 text-xs text-white tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-300 mb-1">eCPM Interstitial (USD $)</label>
              <input
                type="number"
                min={0.1}
                step={0.1}
                value={interstitialEcpm}
                onChange={(e) => setInterstitialEcpm(Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-3 py-2 rounded-lg bg-[#0B0F17] border border-white/10 text-xs text-white tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-300 mb-1">eCPM Rewarded (USD $)</label>
              <input
                type="number"
                min={0.1}
                step={0.5}
                value={rewardedEcpm}
                onChange={(e) => setRewardedEcpm(Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-3 py-2 rounded-lg bg-[#0B0F17] border border-white/10 text-xs text-white tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-300 mb-1">Rasio Sesi Tonton Rewarded (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                value={rewardedShareOfSessions}
                onChange={(e) => setRewardedShareOfSessions(Math.max(0, Math.min(100, Number(e.target.value) || 0)))}
                className="w-full px-3 py-2 rounded-lg bg-[#0B0F17] border border-white/10 text-xs text-white tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-300 mb-1">Ad Fill Rate (%)</label>
              <input
                type="number"
                min={10}
                max={100}
                value={fillRatePct}
                onChange={(e) => setFillRatePct(Math.max(0, Math.min(100, Number(e.target.value) || 0)))}
                className="w-full px-3 py-2 rounded-lg bg-[#0B0F17] border border-white/10 text-xs text-white tabular-nums"
              />
            </div>
          </div>

          {/* Calculated Outputs */}
          <div className="rounded-xl border border-white/10 bg-[#0B0F17] p-4 grid grid-cols-2 gap-4 tabular-nums">
            <div>
              <p className="text-[11px] text-slate-400">Estimasi Impresi / Bulan</p>
              <p className="text-lg font-bold text-white">
                {simulation.totalImpressions.toLocaleString('id-ID')}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-400">Pendapatan Kotor (Gross)</p>
              <p className="text-lg font-bold text-slate-200">
                ${simulation.totalGross.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-emerald-400">Bagian Bersih Mitra ({config.partnerSharePct}%)</p>
              <p className="text-2xl font-extrabold text-emerald-400">
                ${simulation.partnerRevenue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-amber-400">Bagian Platform DEE ({config.platformSharePct}%)</p>
              <p className="text-2xl font-extrabold text-amber-400">
                ${simulation.platformRevenue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
            </div>
            <div className="col-span-2 pt-2 border-t border-white/10 flex items-center justify-between text-xs text-slate-300">
              <span>Estimasi ARPU Mitra per MAU</span>
              <strong className="text-white">${simulation.arpu.toFixed(3)} / bulan</strong>
            </div>
          </div>
        </div>
      </div>

      {/* Production Integration Notes */}
      <section className="rounded-2xl border border-white/10 bg-[#131A26] p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2 text-white font-bold text-base">
          <ShieldCheck className="w-4 h-4 text-sky-400" />
          <h3>Panduan Ringkas Integrasi Iklan HTML5 Resmi & Backend Produksi</h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 text-xs leading-relaxed text-slate-300">
          <div className="space-y-1.5">
            <h4 className="font-semibold text-white">1. Jaringan Iklan HTML5 Resmi</h4>
            <p>
              Sambungkan listener event <code className="text-sky-300">AD_REQUESTED</code> ke SDK iklan resmi seperti <strong>Google H5 Games Ads (AdSense for Games)</strong>, <strong>Google Ad Manager IMA SDK</strong>, atau <strong>AppLovin / Unity Ads Web</strong> pada aplikasi induk saat akan dipublikasikan secara luas.
            </p>
          </div>
          <div className="space-y-1.5">
            <h4 className="font-semibold text-white">2. Validasi Sesi & Koin di Backend</h4>
            <p>
              Untuk mencegah manipulasi saldo di sisi klien, kirim <code className="text-sky-300">session_token</code> bertanda tangan JWT/HMAC saat memanggil <code className="text-sky-300">SET_PLAYER_SESSION</code>, lalu verifikasi event <code className="text-sky-300">BALANCE_CHANGED</code> melalui webhook server-to-server sebelum mencatat saldo permanen.
            </p>
          </div>
          <div className="space-y-1.5">
            <h4 className="font-semibold text-white">3. Keamanan Domain & Origin</h4>
            <p>
              Pada lingkungan produksi, ganti target origin <code className="text-sky-300">&apos;*&apos;</code> pada <code className="text-sky-300">postMessage()</code> dengan daftar domain mitra resmi (allowlist) dan aktifkan header <code className="text-sky-300">Content-Security-Policy: frame-ancestors</code> sesuai daftar partner_id yang terdaftar.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
