import React, { useState, useMemo } from 'react';
import { Receipt, Plus, CheckCircle2, Clock, AlertCircle, Lock } from 'lucide-react';
import { InvoiceStatus, TenantApp, TenantInvoice } from '../../types/admin';
import { formatIdr } from '../../data/adminSeed';

interface FinanceBillingViewProps {
  tenants: TenantApp[];
  invoices: TenantInvoice[];
  canManageBilling?: boolean;
  onToggleInvoiceStatus: (invoiceId: string) => void;
  onCreateInvoice: (invoice: TenantInvoice) => void;
  onUpdateTenantTariff: (tenantId: string, monthlyFeeIdr: number, revSharePct: number) => void;
}

export const FinanceBillingView: React.FC<FinanceBillingViewProps> = ({
  tenants,
  invoices,
  canManageBilling = true,
  onToggleInvoiceStatus,
  onCreateInvoice,
  onUpdateTenantTariff,
}) => {
  const [selectedTenantId, setSelectedTenantId] = useState<string>(tenants[0]?.id || '');
  const [periodInput, setPeriodInput] = useState('Januari 2027');
  const [revShareExtra, setRevShareExtra] = useState(1500000);

  const summary = useMemo(() => {
    const paidTotal = invoices
      .filter((i) => i.status === 'Lunas')
      .reduce((s, i) => s + i.totalIdr, 0);
    const pendingTotal = invoices
      .filter((i) => i.status === 'Menunggu')
      .reduce((s, i) => s + i.totalIdr, 0);
    const overdueTotal = invoices
      .filter((i) => i.status === 'Jatuh Tempo')
      .reduce((s, i) => s + i.totalIdr, 0);
    const revShareTotal = invoices.reduce((s, i) => s + i.revShareIdr, 0);
    return { paidTotal, pendingTotal, overdueTotal, revShareTotal };
  }, [invoices]);

  const handleGenerateInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageBilling) return;
    const tenant = tenants.find((t) => t.id === selectedTenantId);
    if (!tenant) return;

    const newInv: TenantInvoice = {
      id: `inv_${Date.now()}`,
      invoiceNumber: `INV-DEE-${new Date().getFullYear()}-${1300 + invoices.length}`,
      tenantId: tenant.id,
      tenantName: tenant.name,
      period: periodInput.trim() || 'Periode Baru',
      plan: tenant.packagePlan,
      subscriptionFeeIdr: tenant.monthlyFeeIdr,
      revShareIdr: Number(revShareExtra) || 0,
      totalIdr: tenant.monthlyFeeIdr + (Number(revShareExtra) || 0),
      status: 'Menunggu',
      dueDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
      paidAt: null,
    };
    onCreateInvoice(newInv);
  };

  const statusBadge = (status: InvoiceStatus) => {
    if (status === 'Lunas') {
      return (
        <span className="inline-flex items-center gap-1 text-teal-400 font-semibold">
          <CheckCircle2 className="w-3.5 h-3.5" /> Lunas
        </span>
      );
    }
    if (status === 'Menunggu') {
      return (
        <span className="inline-flex items-center gap-1 text-amber-400 font-semibold">
          <Clock className="w-3.5 h-3.5" /> Menunggu
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-rose-400 font-semibold">
        <AlertCircle className="w-3.5 h-3.5" /> Jatuh Tempo
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {!canManageBilling && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-300 flex items-center gap-2">
          <Lock className="w-4 h-4 shrink-0" />
          <span>
            Mode lihat-saja: perubahan tarif, penerbitan invoice, dan status pelunasan dinonaktifkan untuk admin simulasi saat ini.
          </span>
        </div>
      )}

      {/* Financial KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 tabular-nums">
        <div className="rounded-xl border border-[#333E59] bg-[#1E2433] p-4 space-y-1">
          <span className="text-xs font-medium text-slate-400">Total Tagihan Lunas</span>
          <p className="text-xl font-bold text-teal-400 font-mono">{formatIdr(summary.paidTotal)}</p>
        </div>
        <div className="rounded-xl border border-[#333E59] bg-[#1E2433] p-4 space-y-1">
          <span className="text-xs font-medium text-slate-400">Menunggu Pembayaran</span>
          <p className="text-xl font-bold text-amber-400 font-mono">{formatIdr(summary.pendingTotal)}</p>
        </div>
        <div className="rounded-xl border border-[#333E59] bg-[#1E2433] p-4 space-y-1">
          <span className="text-xs font-medium text-slate-400">Tagihan Jatuh Tempo</span>
          <p className="text-xl font-bold text-rose-400 font-mono">{formatIdr(summary.overdueTotal)}</p>
        </div>
        <div className="rounded-xl border border-[#333E59] bg-[#1E2433] p-4 space-y-1">
          <span className="text-xs font-medium text-slate-400">Akumulasi Bagi Hasil (Rev-Share)</span>
          <p className="text-xl font-bold text-cyan-400 font-mono">{formatIdr(summary.revShareTotal)}</p>
        </div>
      </section>

      {/* Tariff & Rev-Share Configurator + Create Invoice */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <section className="lg:col-span-7 rounded-xl border border-[#333E59] bg-[#1E2433] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#333E59]">
            <h3 className="text-sm font-bold text-slate-100">
              Pengaturan Tarif Langganan &amp; Bagi Hasil per Tenant
            </h3>
            <p className="text-xs text-slate-400">
              Sesuaikan biaya sewa bulanan dan persentase bagi hasil platform DEE secara langsung.
            </p>
          </div>
          <div className="divide-y divide-[#333E59]/70">
            {tenants.map((t) => (
              <div key={t.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-bold text-slate-100">{t.name}</div>
                  <div className="text-slate-400">
                    Paket {t.packagePlan} · Status: {t.status}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 tabular-nums">
                  <label className="text-slate-400">Sewa:</label>
                  <input
                    type="number"
                    min={0}
                    step={250000}
                    disabled={!canManageBilling}
                    value={t.monthlyFeeIdr}
                    onChange={(e) =>
                      onUpdateTenantTariff(t.id, Math.max(0, Number(e.target.value) || 0), t.revSharePct)
                    }
                    className="w-28 px-2.5 py-1.5 rounded-lg border border-[#333E59] bg-[#141824] font-mono text-slate-100 disabled:opacity-50 focus:outline-none focus:border-amber-500"
                  />
                  <label className="text-slate-400 ml-1">Rev-Share %:</label>
                  <input
                    type="number"
                    min={0}
                    max={90}
                    disabled={!canManageBilling}
                    value={t.revSharePct}
                    onChange={(e) =>
                      onUpdateTenantTariff(
                        t.id,
                        t.monthlyFeeIdr,
                        Math.max(0, Math.min(90, Number(e.target.value) || 0))
                      )
                    }
                    className="w-16 px-2.5 py-1.5 rounded-lg border border-[#333E59] bg-[#141824] font-mono text-slate-100 disabled:opacity-50 focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-5 rounded-xl border border-[#333E59] bg-[#1E2433] p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Receipt className="w-4 h-4 text-amber-400" />
            <h3 className="text-sm font-bold text-slate-100">Terbitkan Invoice Tagihan Baru</h3>
          </div>

          <form onSubmit={handleGenerateInvoice} className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-300 mb-1">Pilih Penyewa</label>
              <select
                value={selectedTenantId}
                disabled={!canManageBilling}
                onChange={(e) => setSelectedTenantId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#333E59] bg-[#141824] text-slate-100 disabled:opacity-50 focus:outline-none focus:border-amber-500"
              >
                {tenants.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.packagePlan})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-300 mb-1">Periode Tagihan</label>
              <input
                type="text"
                disabled={!canManageBilling}
                value={periodInput}
                onChange={(e) => setPeriodInput(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#333E59] bg-[#141824] text-slate-100 disabled:opacity-50 focus:outline-none focus:border-amber-500"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-300 mb-1">
                Nilai Bagi Hasil (Rev-Share IDR)
              </label>
              <input
                type="number"
                min={0}
                step={100000}
                disabled={!canManageBilling}
                value={revShareExtra}
                onChange={(e) => setRevShareExtra(Number(e.target.value) || 0)}
                className="w-full px-3 py-2 rounded-lg border border-[#333E59] bg-[#141824] font-mono text-slate-100 tabular-nums disabled:opacity-50 focus:outline-none focus:border-amber-500"
              />
            </div>
            <button
              type="submit"
              disabled={!canManageBilling}
              className="w-full py-2.5 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Buat Invoice Baru
            </button>
          </form>
        </section>
      </div>

      {/* Invoice Ledger Table */}
      <section className="rounded-xl border border-[#333E59] bg-[#1E2433] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#333E59]">
          <h3 className="text-sm font-bold text-slate-100">Riwayat Tagihan &amp; Status Pelunasan</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#333E59] bg-[#232A3D] text-[11px] font-semibold text-slate-400">
                <th className="py-2.5 px-4">No. Invoice</th>
                <th className="py-2.5 px-4">Penyewa &amp; Paket</th>
                <th className="py-2.5 px-4">Periode</th>
                <th className="py-2.5 px-4 text-right">Biaya Sewa</th>
                <th className="py-2.5 px-4 text-right">Rev-Share</th>
                <th className="py-2.5 px-4 text-right">Total Tagihan</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#333E59]/70 text-xs tabular-nums">
              {invoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-[#232A3D]/60 transition-colors">
                  <td className="py-3 px-4 font-mono font-semibold text-slate-100">{inv.invoiceNumber}</td>
                  <td className="py-3 px-4">
                    <div className="font-semibold text-slate-100">{inv.tenantName}</div>
                    <div className="text-[11px] text-slate-400">{inv.plan} · Jatuh tempo {inv.dueDate}</div>
                  </td>
                  <td className="py-3 px-4 text-slate-300">{inv.period}</td>
                  <td className="py-3 px-4 text-right font-mono text-slate-300">{formatIdr(inv.subscriptionFeeIdr)}</td>
                  <td className="py-3 px-4 text-right font-mono text-slate-300">{formatIdr(inv.revShareIdr)}</td>
                  <td className="py-3 px-4 text-right font-mono font-bold text-slate-100">{formatIdr(inv.totalIdr)}</td>
                  <td className="py-3 px-4">{statusBadge(inv.status)}</td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      disabled={!canManageBilling}
                      onClick={() => onToggleInvoiceStatus(inv.id)}
                      className={`px-3 py-1.5 rounded-md text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer ${
                        inv.status === 'Lunas'
                          ? 'border border-[#333E59] bg-[#232A3D] hover:bg-[#2A3248] text-slate-200'
                          : 'bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold'
                      }`}
                    >
                      {inv.status === 'Lunas' ? 'Batalkan Lunas' : 'Tandai Lunas'}
                    </button>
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
