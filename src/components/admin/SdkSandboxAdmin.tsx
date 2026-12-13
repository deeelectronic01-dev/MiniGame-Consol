import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Copy,
  Check,
  Play,
  Coins,
  RotateCcw,
  Trash2,
  AlertTriangle,
  Code2,
  Terminal,
  ArrowLeft,
  Lock,
} from 'lucide-react';
import { TenantApp, AdminLiveEvent } from '../../types/admin';
import { ConsolePostMessageEvent, EmbedMode, EmbedTheme, GameSlug } from '../../types/console';
import { GAMES_CATALOG } from '../../data/gamesCatalog';

interface SdkSandboxAdminProps {
  tenants: TenantApp[];
  externalTenantId?: string | null;
  canAccessSdkExport?: boolean;
  onForwardTenantEvent: (evt: AdminLiveEvent) => void;
}

export const SdkSandboxAdmin: React.FC<SdkSandboxAdminProps> = ({
  tenants,
  externalTenantId,
  canAccessSdkExport = true,
  onForwardTenantEvent,
}) => {
  const [selectedTenantId, setSelectedTenantId] = useState<string>(
    externalTenantId || tenants[0]?.id || ''
  );
  const [mode, setMode] = useState<EmbedMode>('full_console');
  const [theme, setTheme] = useState<EmbedTheme>('dark');
  const [singleGameSlug, setSingleGameSlug] = useState<GameSlug>('greedy-box');
  const [activeCodeTab, setActiveCodeTab] = useState<'iframe' | 'sdk'>('iframe');
  const [copiedType, setCopiedType] = useState<'iframe' | 'sdk' | null>(null);

  const [playerId, setPlayerId] = useState('usr_tenant_9012');
  const [hostBalance, setHostBalance] = useState(2000);
  const [logs, setLogs] = useState<ConsolePostMessageEvent[]>([]);
  const [iframeKey, setIframeKey] = useState(0);

  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  useEffect(() => {
    if (externalTenantId) {
      setSelectedTenantId(externalTenantId);
    }
  }, [externalTenantId]);

  const selectedTenant = useMemo(
    () => tenants.find((t) => t.id === selectedTenantId) || tenants[0],
    [tenants, selectedTenantId]
  );

  const allowedGamesMeta = useMemo(() => {
    if (!selectedTenant) return GAMES_CATALOG;
    const set = new Set(selectedTenant.allowedGames);
    const filtered = GAMES_CATALOG.filter((g) => set.has(g.slug));
    return filtered.length > 0 ? filtered : GAMES_CATALOG;
  }, [selectedTenant]);

  useEffect(() => {
    if (allowedGamesMeta.length > 0 && !allowedGamesMeta.some((g) => g.slug === singleGameSlug)) {
      setSingleGameSlug(allowedGamesMeta[0].slug);
    }
  }, [allowedGamesMeta, singleGameSlug]);

  const originUrl = typeof window !== 'undefined' ? window.location.origin : 'https://cloud.dee.app';

  const embedUrl = useMemo(() => {
    const params = new URLSearchParams({
      embed: '1',
      app_id: selectedTenant?.appId || 'app_demo_01',
      tenant_key: selectedTenant?.embedKey || 'dee_live_demo',
      partner_id: selectedTenant?.appId || 'app_demo_01',
      mode,
      locale: 'id',
      theme,
      ad_mode: 'both',
    });
    if (mode === 'single_game') {
      params.set('game', singleGameSlug);
    }
    return `${originUrl}/?${params.toString()}`;
  }, [selectedTenant, mode, theme, singleGameSlug, originUrl]);

  const iframeSnippet = useMemo(() => {
    return `<iframe
  id="dee-tenant-console"
  src="${embedUrl}"
  title="MiniGame Consol By DEE — ${selectedTenant?.name || 'Partner'}"
  width="100%"
  height="640"
  style="border:0;border-radius:14px;overflow:hidden;"
  allow="autoplay; fullscreen"
></iframe>`;
  }, [embedUrl, selectedTenant]);

  const sdkSnippet = useMemo(() => {
    return `// SDK Integrasi Tenant: ${selectedTenant?.name || 'Partner'} (${selectedTenant?.appId})
const frame = document.getElementById('dee-tenant-console');

window.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || data.source !== 'MINIGAME_CONSOL_BY_DEE') return;

  if (data.type === 'CONSOLE_READY') {
    // Kirim sesi pengguna dari aplikasi ${selectedTenant?.name || 'Partner'}
    frame.contentWindow.postMessage({
      target: 'MINIGAME_CONSOL_BY_DEE',
      command: 'SET_PLAYER_SESSION',
      payload: {
        app_id: '${selectedTenant?.appId}',
        tenant_key: '${selectedTenant?.embedKey}',
        player_id: '${playerId}',
        session_token: 'jwt_signed_by_partner_backend',
        virtual_balance: ${hostBalance}
      }
    }, '*');
  }

  // Forward event skor & saldo ke callback server: ${selectedTenant?.callbackUrl}
  if (['SCORE_CHANGED', 'BALANCE_CHANGED', 'GAME_OVER'].includes(data.type)) {
    console.log('[Tenant Hook]', data.type, data.payload);
  }
});`;
  }, [selectedTenant, playerId, hostBalance]);

  const sendCommand = (command: string, payload: Record<string, unknown> = {}) => {
    if (!canAccessSdkExport) return;
    if (!iframeRef.current?.contentWindow) return;
    iframeRef.current.contentWindow.postMessage(
      {
        target: 'MINIGAME_CONSOL_BY_DEE',
        command,
        payload,
      },
      '*'
    );
  };

  useEffect(() => {
    const onMessage = (ev: MessageEvent) => {
      const data = ev.data as ConsolePostMessageEvent;
      if (!data || data.source !== 'MINIGAME_CONSOL_BY_DEE') return;
      if (selectedTenant && data.partner_id !== selectedTenant.appId) return;

      setLogs((prev) => [data, ...prev.slice(0, 29)]);

      if (data.type === 'BALANCE_CHANGED' && typeof data.payload.virtual_balance === 'number') {
        setHostBalance(data.payload.virtual_balance);
      }

      if (
        selectedTenant &&
        ['GAME_STARTED', 'GAME_OVER', 'BALANCE_CHANGED', 'AD_REQUESTED'].includes(data.type)
      ) {
        const gSlug = (data.payload.game_slug as GameSlug) || 'system';
        const gMeta = GAMES_CATALOG.find((g) => g.slug === gSlug);
        onForwardTenantEvent({
          id: `evt_sandbox_${Date.now()}_${Math.random()}`,
          timestamp: data.timestamp,
          tenantId: selectedTenant.id,
          tenantName: selectedTenant.name,
          appId: selectedTenant.appId,
          gameSlug: gSlug,
          gameTitle: gMeta?.title || 'Konsol Sandbox',
          eventType: data.type as AdminLiveEvent['eventType'],
          detail:
            data.type === 'GAME_OVER'
              ? `Sandbox selesai dengan skor ${data.payload.final_score}`
              : data.type === 'BALANCE_CHANGED'
                ? String(data.payload.reason || 'Perubahan saldo via Sandbox')
                : data.type === 'AD_REQUESTED'
                  ? `Permintaan iklan ${data.payload.ad_type}`
                  : 'Memulai sesi game di Sandbox',
          valueLabel:
            data.type === 'BALANCE_CHANGED'
              ? `${Number(data.payload.delta) >= 0 ? '+' : ''}${data.payload.delta} Koin`
              : data.type === 'GAME_OVER'
                ? `Skor ${data.payload.final_score}`
                : 'Sandbox',
        });
      }
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [selectedTenant, onForwardTenantEvent]);

  const copyCode = (text: string, type: 'iframe' | 'sdk') => {
    if (!canAccessSdkExport) return;
    navigator.clipboard
      .writeText(text)
      .then(() => {
        setCopiedType(type);
        setTimeout(() => setCopiedType(null), 1800);
      })
      .catch(() => {});
  };

  return (
    <div className="space-y-6">
      {!canAccessSdkExport && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-300 flex items-center gap-2">
          <Lock className="w-4 h-4 shrink-0" />
          <span>
            Hak salin snippet SDK &amp; perintah simulasi host sandbox dinonaktifkan untuk admin simulasi saat ini.
          </span>
        </div>
      )}

      {/* Tenant & Embed Configuration Bar */}
      <section className="rounded-xl border border-[#333E59] bg-[#1E2433] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-100">
              SDK Embed Generator &amp; Sandbox Tester per Tenant
            </h2>
            <p className="text-xs text-slate-400">
              Pilih tenant untuk menghasilkan kode embed dengan <code className="text-amber-400">app_id</code> dan{' '}
              <code className="text-amber-400">tenant_key</code> otomatis, lalu uji langsung di preview.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIframeKey((k) => k + 1)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#333E59] bg-[#232A3D] hover:bg-[#2A3248] text-xs font-semibold text-slate-200 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Muat Ulang Preview
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="block font-semibold text-slate-300 mb-1">Pilih Penyewa (Tenant)</label>
            <select
              value={selectedTenant?.id || ''}
              onChange={(e) => setSelectedTenantId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#333E59] bg-[#141824] text-slate-100 font-medium focus:outline-none focus:border-amber-500"
            >
              {tenants.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.status})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-300 mb-1">Mode Embed</label>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as EmbedMode)}
              className="w-full px-3 py-2 rounded-lg border border-[#333E59] bg-[#141824] text-slate-100 focus:outline-none focus:border-amber-500"
            >
              <option value="full_console">Seluruh Konsol (full_console)</option>
              <option value="single_game">Game Spesifik (single_game)</option>
            </select>
          </div>

          {mode === 'single_game' ? (
            <div>
              <label className="block font-semibold text-slate-300 mb-1">Game Diizinkan Tenant</label>
              <select
                value={singleGameSlug}
                onChange={(e) => setSingleGameSlug(e.target.value as GameSlug)}
                className="w-full px-3 py-2 rounded-lg border border-[#333E59] bg-[#141824] text-slate-100 focus:outline-none focus:border-amber-500"
              >
                {allowedGamesMeta.map((g) => (
                  <option key={g.slug} value={g.slug}>
                    {g.title}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div>
              <label className="block font-semibold text-slate-300 mb-1">Tema Embed</label>
              <select
                value={theme}
                onChange={(e) => setTheme(e.target.value as EmbedTheme)}
                className="w-full px-3 py-2 rounded-lg border border-[#333E59] bg-[#141824] text-slate-100 focus:outline-none focus:border-amber-500"
              >
                <option value="dark">Dark Slate</option>
                <option value="light">Light Clean</option>
                <option value="neon">Neon Arcade</option>
              </select>
            </div>
          )}

          <div>
            <label className="block font-semibold text-slate-300 mb-1">Kredensial Aktif</label>
            <div className="px-3 py-2 rounded-lg border border-[#333E59] bg-[#141824] font-mono text-[11px] text-cyan-300 truncate">
              {selectedTenant?.appId} · {selectedTenant?.allowedGames.length} game
            </div>
          </div>
        </div>

        {selectedTenant?.status === 'Suspended' && (
          <div className="rounded-lg border border-rose-500/30 bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-300 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>
              Tenant <strong>{selectedTenant.name}</strong> berstatus <strong>Suspended</strong>. Preview embed di bawah otomatis memblokir akses hingga Anda mengaktifkannya kembali di menu Manajemen Penyewa.
            </span>
          </div>
        )}
      </section>

      {/* Code Snippet Viewer */}
      <section className="rounded-xl border border-[#333E59] bg-[#1E2433] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#333E59] bg-[#232A3D] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#141824] border border-[#333E59]">
            <button
              type="button"
              onClick={() => setActiveCodeTab('iframe')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                activeCodeTab === 'iframe' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" /> Kode Embed &lt;iframe&gt;
            </button>
            <button
              type="button"
              onClick={() => setActiveCodeTab('sdk')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                activeCodeTab === 'sdk' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <Terminal className="w-3.5 h-3.5" /> SDK postMessage()
            </button>
          </div>

          <button
            type="button"
            disabled={!canAccessSdkExport}
            onClick={() =>
              copyCode(activeCodeTab === 'iframe' ? iframeSnippet : sdkSnippet, activeCodeTab)
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#333E59] bg-[#1E2433] hover:bg-[#2A3248] disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold text-slate-200 cursor-pointer"
          >
            {copiedType === activeCodeTab ? (
              <>
                <Check className="w-3.5 h-3.5 text-teal-400" /> Tersalin
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" /> Salin Snippet
              </>
            )}
          </button>
        </div>

        <pre className="p-4 bg-[#10141F] text-cyan-200 text-xs font-mono overflow-x-auto max-h-64 leading-relaxed">
          <code>{activeCodeTab === 'iframe' ? iframeSnippet : sdkSnippet}</code>
        </pre>
      </section>

      {/* Live Tenant Sandbox Tester & Event Stream */}
      <section className="rounded-xl border border-[#333E59] bg-[#1E2433] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#333E59] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-100">
              Sandbox Tester: Simulasi Host Tenant → Konsol Embed
            </h3>
            <p className="text-xs text-slate-400">
              Uji kirim saldo, buka Greedy Box langsung, dan pantau event yang masuk ke dashboard admin.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-mono font-semibold text-slate-200 px-2.5 py-1.5 rounded-lg bg-[#141824] border border-[#333E59] tabular-nums">
              Saldo Host: {hostBalance.toLocaleString('id-ID')} Koin
            </span>
            <button
              type="button"
              disabled={!canAccessSdkExport}
              onClick={() => {
                const next = hostBalance + 500;
                setHostBalance(next);
                sendCommand('UPDATE_BALANCE', { virtual_balance: next });
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-teal-500 hover:bg-teal-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-bold cursor-pointer"
            >
              <Coins className="w-3.5 h-3.5" /> Kirim +500 Koin
            </button>
            <button
              type="button"
              disabled={!canAccessSdkExport}
              onClick={() => sendCommand('OPEN_GAME', { game_slug: 'greedy-box' })}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-bold cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" /> Buka Greedy Box
            </button>
            <button
              type="button"
              disabled={!canAccessSdkExport}
              onClick={() => sendCommand('CLOSE_GAME')}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#333E59] bg-[#232A3D] hover:bg-[#2A3248] disabled:opacity-40 disabled:cursor-not-allowed text-slate-200 font-semibold cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Kembali ke Menu
            </button>
          </div>
        </div>

        <div className="p-4 grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          <div className="xl:col-span-8 rounded-xl border border-[#333E59] overflow-hidden bg-[#0E121B]">
            <iframe
              key={`${iframeKey}-${selectedTenant?.id}-${mode}-${theme}-${singleGameSlug}-${selectedTenant?.status}`}
              ref={iframeRef}
              src={embedUrl}
              title="Tenant Sandbox Embed"
              className="w-full h-[560px] border-0 block"
            />
          </div>

          <div className="xl:col-span-4 rounded-xl border border-[#333E59] bg-[#141824] flex flex-col h-[560px]">
            <div className="px-4 py-2.5 border-b border-[#333E59] bg-[#232A3D] flex items-center justify-between">
              <span className="text-xs font-bold text-slate-100">
                Log postMessage() ({logs.length})
              </span>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={playerId}
                  onChange={(e) => setPlayerId(e.target.value)}
                  className="w-28 px-2 py-1 rounded border border-[#333E59] bg-[#141824] text-[11px] font-mono text-slate-200 focus:outline-none focus:border-amber-500"
                  title="ID Pemain Sandbox"
                />
                <button
                  type="button"
                  onClick={() => setLogs([])}
                  className="p-1.5 rounded hover:bg-[#2A3248] text-slate-400 hover:text-slate-100 cursor-pointer"
                  title="Bersihkan Log"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2 font-mono text-[11px]">
              {logs.length === 0 ? (
                <div className="h-full flex items-center justify-center text-center text-slate-400 px-3">
                  Mainkan game di preview sebelah kiri atau klik Buka Greedy Box untuk memantau pesan SDK.
                </div>
              ) : (
                logs.map((item, i) => (
                  <div key={i} className="rounded-lg border border-[#333E59] bg-[#1E2433] p-2.5 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-amber-400">{item.type}</span>
                      <span className="text-slate-500 tabular-nums">
                        {new Date(item.timestamp).toLocaleTimeString('id-ID')}
                      </span>
                    </div>
                    <pre className="text-slate-300 overflow-x-auto leading-snug">
                      {JSON.stringify(item.payload, null, 2)}
                    </pre>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
