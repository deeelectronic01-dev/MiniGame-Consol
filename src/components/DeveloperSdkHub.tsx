import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Copy, Check, Send, Trash2, Terminal, Code2, Play } from 'lucide-react';
import {
  AdMode,
  ConsolePostMessageEvent,
  ConsolePostMessageType,
  EmbedConfig,
  EmbedLocale,
  EmbedMode,
  EmbedTheme,
  GameSlug,
} from '../types/console';
import { GAMES_CATALOG } from '../data/gamesCatalog';

interface DeveloperSdkHubProps {
  recentEvents: ConsolePostMessageEvent[];
  onClearEvents: () => void;
}

const ALL_EVENT_TYPES: ConsolePostMessageType[] = [
  'CONSOLE_READY',
  'GAME_STARTED',
  'SCORE_CHANGED',
  'BALANCE_CHANGED',
  'GAME_OVER',
  'AD_REQUESTED',
  'EMBED_RESIZE',
];

export const DeveloperSdkHub: React.FC<DeveloperSdkHubProps> = ({
  recentEvents,
  onClearEvents,
}) => {
  const [config, setConfig] = useState<EmbedConfig>({
    partner_id: 'partner-app-01',
    mode: 'full_console',
    game_slug: 'greedy-box',
    locale: 'id',
    theme: 'dark',
    ad_mode: 'both',
  });

  const [copiedType, setCopiedType] = useState<'iframe' | 'sdk' | null>(null);
  const [activeCodeTab, setActiveCodeTab] = useState<'iframe' | 'sdk'>('iframe');
  const [simLogs, setSimLogs] = useState<ConsolePostMessageEvent[]>([]);
  const [showLiveIframe, setShowLiveIframe] = useState(true);

  // Simulator inbound command inputs
  const [playerId, setPlayerId] = useState('usr_88412');
  const [sessionToken, setSessionToken] = useState('tok_live_9f8a21c');
  const [virtualBalance, setVirtualBalance] = useState(2500);
  const [targetGame, setTargetGame] = useState<GameSlug>('greedy-box');

  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const originUrl = typeof window !== 'undefined' ? window.location.origin : 'https://konsol.dee.app';

  const embedUrl = useMemo(() => {
    const params = new URLSearchParams({
      embed: '1',
      partner_id: config.partner_id || 'partner-app-01',
      mode: config.mode,
      locale: config.locale,
      theme: config.theme,
      ad_mode: config.ad_mode,
    });
    if (config.mode === 'single_game') {
      params.set('game', config.game_slug);
    }
    return `${originUrl}/?${params.toString()}`;
  }, [config, originUrl]);

  const iframeCode = useMemo(() => {
    return `<iframe
  id="dee-minigame-console"
  src="${embedUrl}"
  title="MiniGame Consol By DEE"
  width="100%"
  height="680"
  style="border:0;border-radius:16px;overflow:hidden;"
  allow="autoplay; fullscreen"
  loading="lazy"
></iframe>`;
  }, [embedUrl]);

  const jsSdkCode = useMemo(() => {
    return `// MiniGame Consol By DEE - JavaScript SDK Helper
class DeeConsoleSDK {
  constructor(origin = '${originUrl}') {
    this.origin = origin;
    this.iframe = null;
    this.handlers = new Map();
    window.addEventListener('message', this._handleMessage.bind(this));
  }

  // a) Muat konsol/game ke container DOM aplikasi Anda
  mount(containerId, options = {}) {
    const container = document.getElementById(containerId);
    if (!container) throw new Error('Container DOM tidak ditemukan');

    const params = new URLSearchParams({
      embed: '1',
      partner_id: options.partner_id || '${config.partner_id}',
      mode: options.mode || '${config.mode}',
      locale: options.locale || '${config.locale}',
      theme: options.theme || '${config.theme}',
      ad_mode: options.ad_mode || '${config.ad_mode}',
      ...(options.mode === 'single_game' && options.game_slug ? { game: options.game_slug } : {})
    });

    const iframe = document.createElement('iframe');
    iframe.src = \`\${this.origin}/?\${params.toString()}\`;
    iframe.style.width = '100%';
    iframe.style.height = options.height || '680px';
    iframe.style.border = '0';
    iframe.allow = 'autoplay; fullscreen';
    container.innerHTML = '';
    container.appendChild(iframe);
    this.iframe = iframe;
    return this;
  }

  // b) Kirim data pengguna/sesi & perintah dari aplikasi induk ke konsol
  setSession({ player_id, session_token, virtual_balance }) {
    this._send('SET_PLAYER_SESSION', { player_id, session_token, virtual_balance });
  }

  openGame(game_slug) {
    this._send('OPEN_GAME', { game_slug });
  }

  updateBalance(virtual_balance) {
    this._send('UPDATE_BALANCE', { virtual_balance });
  }

  _send(command, payload) {
    if (!this.iframe?.contentWindow) return;
    this.iframe.contentWindow.postMessage({
      target: 'MINIGAME_CONSOL_BY_DEE',
      command,
      payload
    }, '*');
  }

  // c) Terima event dari konsol/game via window.postMessage()
  on(eventType, callback) {
    if (!this.handlers.has(eventType)) this.handlers.set(eventType, []);
    this.handlers.get(eventType).push(callback);
    return this;
  }

  _handleMessage(event) {
    const data = event.data;
    if (!data || data.source !== 'MINIGAME_CONSOL_BY_DEE') return;
    if (data.type === 'EMBED_RESIZE' && this.iframe && data.payload?.height) {
      this.iframe.style.height = \`\${data.payload.height}px\`;
    }
    const list = this.handlers.get(data.type) || [];
    list.forEach((cb) => cb(data.payload, data));
  }
}

// Contoh Penggunaan:
const deeConsole = new DeeConsoleSDK();
deeConsole
  .on('CONSOLE_READY', () => {
    deeConsole.setSession({
      player_id: '${playerId}',
      session_token: '${sessionToken}',
      virtual_balance: ${virtualBalance}
    });
  })
  .on('GAME_STARTED', (p) => console.log('Mulai:', p.game_slug))
  .on('SCORE_CHANGED', (p) => console.log('Skor:', p.score))
  .on('BALANCE_CHANGED', (p) => console.log('Saldo baru:', p.virtual_balance))
  .on('GAME_OVER', (p) => console.log('Selesai:', p.final_score))
  .on('AD_REQUESTED', (p) => console.log('Tampilkan iklan:', p.ad_type))
  .on('EMBED_RESIZE', (p) => console.log('Tinggi embed:', p.height))
  .mount('game-console-container', {
    partner_id: '${config.partner_id}',
    mode: '${config.mode}',
    game_slug: '${config.game_slug}'
  });`;
  }, [config, originUrl, playerId, sessionToken, virtualBalance]);

  // Listen to real postMessage events coming from the live embedded iframe
  useEffect(() => {
    const onMessage = (ev: MessageEvent) => {
      const data = ev.data as ConsolePostMessageEvent;
      if (data && data.source === 'MINIGAME_CONSOL_BY_DEE') {
        setSimLogs((prev) => [data, ...prev.slice(0, 29)]);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const combinedLogs = useMemo(() => {
    const merged = [...simLogs, ...recentEvents];
    const seen = new Set<string>();
    return merged.filter((item) => {
      const key = `${item.timestamp}-${item.type}-${JSON.stringify(item.payload)}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }).slice(0, 30);
  }, [simLogs, recentEvents]);

  const copyText = (text: string, type: 'iframe' | 'sdk') => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedType(type);
      setTimeout(() => setCopiedType(null), 2000);
    }).catch(() => {});
  };

  const sendCommandToIframe = (command: string, payload: Record<string, unknown>) => {
    if (iframeRef.current?.contentWindow) {
      iframeRef.current.contentWindow.postMessage(
        {
          target: 'MINIGAME_CONSOL_BY_DEE',
          command,
          payload,
        },
        '*'
      );
    }
  };

  const simulateSampleEvent = (type: ConsolePostMessageType) => {
    const samples: Record<ConsolePostMessageType, Record<string, unknown>> = {
      CONSOLE_READY: { version: '2.0', locale: config.locale, available_games: GAMES_CATALOG.length },
      GAME_STARTED: { game_slug: config.game_slug, title: 'Greedy Box', player_id: playerId },
      SCORE_CHANGED: { game_slug: config.game_slug, score: 450, high_score: 1200 },
      BALANCE_CHANGED: { virtual_balance: virtualBalance + 150, delta: 150, reason: 'Greedy Box Payout' },
      GAME_OVER: { game_slug: config.game_slug, final_score: 450, earned_coins: 30, is_new_record: false },
      AD_REQUESTED: { ad_type: 'rewarded', partner_id: config.partner_id, reward_coins: 150 },
      EMBED_RESIZE: { width: 960, height: 680 },
    };

    const sampleEvt: ConsolePostMessageEvent = {
      source: 'MINIGAME_CONSOL_BY_DEE',
      type,
      timestamp: new Date().toISOString(),
      partner_id: config.partner_id,
      payload: samples[type],
    };
    setSimLogs((prev) => [sampleEvt, ...prev.slice(0, 29)]);
  };

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <p className="text-xs font-medium text-sky-400">Integrasi Partner Web & Aplikasi Mobile WebView</p>
        <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
          Developer SDK & Embed Hub
        </h2>
        <p className="text-sm text-slate-300 max-w-2xl">
          Konfigurasi parameter embed untuk menyematkan seluruh konsol atau satu game spesifik, salin JavaScript SDK Helper, dan uji komunikasi dua arah <code className="text-sky-300">window.postMessage()</code> secara langsung.
        </p>
      </div>

      {/* Configurator + Code Generator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Configuration Form */}
        <div className="lg:col-span-5 rounded-2xl border border-white/10 bg-[#131A26] p-5 space-y-4">
          <h3 className="text-base font-bold text-white">Konfigurasi Embed</h3>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Partner ID</label>
              <input
                type="text"
                value={config.partner_id}
                onChange={(e) => setConfig({ ...config, partner_id: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#0B0F17] border border-white/10 text-xs text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Mode Tampilan</label>
              <div className="grid grid-cols-2 gap-2">
                {(['full_console', 'single_game'] as EmbedMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setConfig({ ...config, mode: m })}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      config.mode === m
                        ? 'bg-amber-500 text-slate-950 border-amber-500'
                        : 'bg-[#0B0F17] text-slate-300 border-white/10 hover:text-white'
                    }`}
                  >
                    {m === 'full_console' ? 'full_console' : 'single_game'}
                  </button>
                ))}
              </div>
            </div>

            {config.mode === 'single_game' && (
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Pilih Game (game_slug)</label>
                <select
                  value={config.game_slug}
                  onChange={(e) => setConfig({ ...config, game_slug: e.target.value as GameSlug })}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0F17] border border-white/10 text-xs text-white focus:outline-none focus:border-amber-500"
                >
                  {GAMES_CATALOG.map((g) => (
                    <option key={g.slug} value={g.slug}>
                      {g.title} ({g.slug})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Bahasa (locale)</label>
                <select
                  value={config.locale}
                  onChange={(e) => setConfig({ ...config, locale: e.target.value as EmbedLocale })}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0F17] border border-white/10 text-xs text-white focus:outline-none focus:border-amber-500"
                >
                  <option value="id">Indonesia (id)</option>
                  <option value="en">English (en)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Tema (theme)</label>
                <select
                  value={config.theme}
                  onChange={(e) => setConfig({ ...config, theme: e.target.value as EmbedTheme })}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0F17] border border-white/10 text-xs text-white focus:outline-none focus:border-amber-500"
                >
                  <option value="dark">Dark Slate (dark)</option>
                  <option value="neon">Neon Arcade (neon)</option>
                  <option value="light">Light Clean (light)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Mode Iklan (ad_mode)</label>
              <select
                value={config.ad_mode}
                onChange={(e) => setConfig({ ...config, ad_mode: e.target.value as AdMode })}
                className="w-full px-3 py-2 rounded-lg bg-[#0B0F17] border border-white/10 text-xs text-white focus:outline-none focus:border-amber-500"
              >
                <option value="both">Interstitial + Rewarded (both)</option>
                <option value="rewarded">Rewarded Only (rewarded)</option>
                <option value="interstitial">Interstitial Only (interstitial)</option>
                <option value="none">Tanpa Iklan (none)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Right: Code Snippets */}
        <div className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#131A26] overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-[#0D1320]">
            <div className="flex items-center gap-1 bg-[#0B0F17] p-1 rounded-lg border border-white/5">
              <button
                type="button"
                onClick={() => setActiveCodeTab('iframe')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  activeCodeTab === 'iframe' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Code2 className="w-3.5 h-3.5" /> Embed &lt;iframe&gt;
              </button>
              <button
                type="button"
                onClick={() => setActiveCodeTab('sdk')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  activeCodeTab === 'sdk' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Terminal className="w-3.5 h-3.5" /> JavaScript SDK Helper
              </button>
            </div>

            <button
              type="button"
              onClick={() => copyText(activeCodeTab === 'iframe' ? iframeCode : jsSdkCode, activeCodeTab)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white transition-colors cursor-pointer"
            >
              {copiedType === activeCodeTab ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" /> Tersalin
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" /> Salin Kode
                </>
              )}
            </button>
          </div>

          <pre className="p-4 text-xs font-mono text-sky-200 bg-[#090D16] overflow-x-auto max-h-[380px] leading-relaxed">
            <code>{activeCodeTab === 'iframe' ? iframeCode : jsSdkCode}</code>
          </pre>
        </div>
      </div>

      {/* Live Event Console & Simulator */}
      <section className="rounded-2xl border border-white/10 bg-[#131A26] overflow-hidden">
        <div className="px-5 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-white">Live Event Console & PostMessage Simulator</h3>
            <p className="text-xs text-slate-400">
              Uji pengiriman data sesi dari aplikasi induk dan pantau event <code className="text-sky-300">window.postMessage()</code> secara real-time.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowLiveIframe((v) => !v)}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer"
            >
              {showLiveIframe ? 'Sembunyikan Preview Iframe' : 'Tampilkan Preview Iframe'}
            </button>
            <button
              type="button"
              onClick={() => {
                setSimLogs([]);
                onClearEvents();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" /> Bersihkan Log
            </button>
          </div>
        </div>

        <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Host-to-Console Commands & Sample Triggers */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-xl border border-white/10 bg-[#0B0F17] p-4 space-y-3">
              <h4 className="text-xs font-semibold text-amber-400">Kirim Sesi & Perintah ke Konsol (Host → Iframe)</h4>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">player_id</label>
                  <input
                    type="text"
                    value={playerId}
                    onChange={(e) => setPlayerId(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-white/10 text-xs text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">virtual_balance</label>
                  <input
                    type="number"
                    value={virtualBalance}
                    onChange={(e) => setVirtualBalance(Number(e.target.value) || 0)}
                    className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-white/10 text-xs text-white font-mono tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">session_token</label>
                <input
                  type="text"
                  value={sessionToken}
                  onChange={(e) => setSessionToken(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-white/10 text-xs text-white font-mono"
                />
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    sendCommandToIframe('SET_PLAYER_SESSION', {
                      player_id: playerId,
                      session_token: sessionToken,
                      virtual_balance: virtualBalance,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" /> Kirim Sesi Pemain
                </button>
                <button
                  type="button"
                  onClick={() =>
                    sendCommandToIframe('UPDATE_BALANCE', { virtual_balance: virtualBalance })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs cursor-pointer"
                >
                  Sinkron Saldo
                </button>
              </div>

              <div className="pt-3 border-t border-white/10 flex items-center gap-2">
                <select
                  value={targetGame}
                  onChange={(e) => setTargetGame(e.target.value as GameSlug)}
                  className="flex-1 px-2.5 py-2 rounded-lg bg-slate-900 border border-white/10 text-xs text-white"
                >
                  {GAMES_CATALOG.map((g) => (
                    <option key={g.slug} value={g.slug}>{g.title}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => sendCommandToIframe('OPEN_GAME', { game_slug: targetGame })}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs cursor-pointer shrink-0"
                >
                  <Play className="w-3.5 h-3.5 fill-current" /> Buka Game
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#0B0F17] p-4 space-y-2.5">
              <h4 className="text-xs font-semibold text-sky-400">Simulasikan Contoh Payload Event (7 Tipe)</h4>
              <div className="flex flex-wrap gap-1.5">
                {ALL_EVENT_TYPES.map((evtType) => (
                  <button
                    key={evtType}
                    type="button"
                    onClick={() => simulateSampleEvent(evtType)}
                    className="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-[11px] font-mono text-slate-200 cursor-pointer"
                  >
                    {evtType}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Event Stream JSON Viewer */}
          <div className="lg:col-span-7 rounded-xl border border-white/10 bg-[#090D16] flex flex-col h-[380px]">
            <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between text-xs text-slate-400">
              <span>Event Stream (window.postMessage)</span>
              <span className="tabular-nums">{combinedLogs.length} pesan</span>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-2.5 font-mono text-xs">
              {combinedLogs.length === 0 ? (
                <div className="h-full flex items-center justify-center text-slate-500 text-center px-4">
                  Belum ada pesan masuk. Mainkan game di preview iframe atau klik tombol tipe event di sebelah kiri untuk melihat payload JSON.
                </div>
              ) : (
                combinedLogs.map((log, idx) => (
                  <div key={idx} className="rounded-lg border border-white/10 bg-slate-900/80 p-3 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-emerald-400">{log.type}</span>
                      <span className="text-slate-500 tabular-nums">
                        {new Date(log.timestamp).toLocaleTimeString('id-ID')} · {log.partner_id}
                      </span>
                    </div>
                    <pre className="text-[11px] text-slate-200 overflow-x-auto">
                      {JSON.stringify(log, null, 2)}
                    </pre>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Real Live Embed Iframe Preview */}
        {showLiveIframe && (
          <div className="px-5 pb-5">
            <div className="rounded-xl border border-white/10 overflow-hidden bg-[#060911]">
              <div className="px-4 py-2 border-b border-white/10 bg-slate-900/70 flex items-center justify-between text-xs text-slate-300">
                <span>Preview Langsung Iframe Embed ({config.mode})</span>
                <span className="font-mono text-[11px] text-slate-400 truncate max-w-md">{embedUrl}</span>
              </div>
              <iframe
                ref={iframeRef}
                src={embedUrl}
                title="Live Embed Preview"
                className="w-full h-[540px] border-0"
              />
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
