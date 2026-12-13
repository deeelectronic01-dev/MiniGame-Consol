import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Wallet,
  Play,
  RotateCcw,
  Coins,
  Code2,
  Copy,
  Check,
  Trash2,
  UserCheck,
  ArrowLeft,
  Trophy,
} from 'lucide-react';
import { ConsolePostMessageEvent, GameSlug } from '../types/console';
import { GAMES_CATALOG } from '../data/gamesCatalog';

interface HostLogEntry {
  id: number;
  receivedAt: string;
  event: ConsolePostMessageEvent;
}

const DEFAULT_HOST_BALANCE = 1500;
const PARTNER_ID = 'superapp-partner-demo';

export const ExternalSandboxDemo: React.FC = () => {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const [playerId, setPlayerId] = useState('superapp_user_1042');
  const [hostBalance, setHostBalance] = useState(DEFAULT_HOST_BALANCE);
  const [activeEmbedGame, setActiveEmbedGame] = useState<string | null>(null);
  const [lastScore, setLastScore] = useState<number>(0);
  const [lastGameResult, setLastGameResult] = useState<string>('Belum ada putaran selesai');
  const [consoleReady, setConsoleReady] = useState(false);
  const [logs, setLogs] = useState<HostLogEntry[]>([]);
  const [showCode, setShowCode] = useState(false);
  const [copied, setCopied] = useState(false);
  const [selectedQuickGame, setSelectedQuickGame] = useState<GameSlug>('greedy-box');

  const originUrl = typeof window !== 'undefined' ? window.location.origin : 'https://konsol.dee.app';
  const embedSrc = useMemo(() => {
    const params = new URLSearchParams({
      embed: '1',
      partner_id: PARTNER_ID,
      mode: 'full_console',
      locale: 'id',
      theme: 'dark',
      ad_mode: 'both',
    });
    return `${originUrl}/?${params.toString()}`;
  }, [originUrl]);

  const integrationSnippet = useMemo(() => {
    return `<!-- 1. Sematkan MiniGame Consol By DEE di Aplikasi SuperApp Partner -->
<iframe
  id="superapp-dee-console"
  src="${embedSrc}"
  width="100%"
  height="640"
  style="border:0;border-radius:16px;"
  allow="autoplay; fullscreen"
></iframe>

<script>
  const consoleFrame = document.getElementById('superapp-dee-console');

  // 2. Terima event real-time dari konsol via window.postMessage()
  window.addEventListener('message', (event) => {
    const data = event.data;
    if (!data || data.source !== 'MINIGAME_CONSOL_BY_DEE') return;

    if (data.type === 'CONSOLE_READY') {
      // Kirim sesi pengguna & saldo awal dari aplikasi induk
      consoleFrame.contentWindow.postMessage({
        target: 'MINIGAME_CONSOL_BY_DEE',
        command: 'SET_PLAYER_SESSION',
        payload: {
          player_id: '${playerId}',
          session_token: 'jwt_superapp_demo_token',
          virtual_balance: ${DEFAULT_HOST_BALANCE}
        }
      }, '*');
    }

    if (data.type === 'BALANCE_CHANGED') {
      console.log('Saldo SuperApp diperbarui:', data.payload.virtual_balance);
    }

    if (data.type === 'GAME_OVER') {
      console.log('Hasil Game:', data.payload.game_slug, 'Skor:', data.payload.final_score);
    }
  });

  // 3. Contoh panggil game Greedy Box secara langsung dari tombol aplikasi induk
  function openGreedyBox() {
    consoleFrame.contentWindow.postMessage({
      target: 'MINIGAME_CONSOL_BY_DEE',
      command: 'OPEN_GAME',
      payload: { game_slug: 'greedy-box' }
    }, '*');
  }
</script>`;
  }, [embedSrc, playerId]);

  const sendCommand = (command: string, payload: Record<string, unknown> = {}) => {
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

  // Listen to real postMessage events emitted by the embedded console iframe
  useEffect(() => {
    const onMessage = (ev: MessageEvent) => {
      const data = ev.data as ConsolePostMessageEvent;
      if (!data || data.source !== 'MINIGAME_CONSOL_BY_DEE') return;
      if (data.partner_id !== PARTNER_ID) return;

      setLogs((prev) => [
        {
          id: Date.now() + Math.random(),
          receivedAt: new Date().toLocaleTimeString('id-ID'),
          event: data,
        },
        ...prev.slice(0, 39),
      ]);

      if (data.type === 'CONSOLE_READY') {
        setConsoleReady(true);
        // Sync initial SuperApp partner balance on ready
        sendCommand('SET_PLAYER_SESSION', {
          player_id: playerId,
          session_token: 'jwt_superapp_demo_token',
          virtual_balance: hostBalance,
        });
      } else if (data.type === 'GAME_STARTED') {
        setActiveEmbedGame(String(data.payload.title || data.payload.game_slug || 'Aktif'));
      } else if (data.type === 'SCORE_CHANGED') {
        setLastScore(Number(data.payload.score) || 0);
      } else if (data.type === 'BALANCE_CHANGED') {
        if (typeof data.payload.virtual_balance === 'number') {
          setHostBalance(data.payload.virtual_balance);
        }
      } else if (data.type === 'GAME_OVER') {
        const finalScore = Number(data.payload.final_score) || 0;
        const coins = Number(data.payload.earned_coins) || 0;
        setLastScore(finalScore);
        setLastGameResult(
          `${String(data.payload.game_slug)} · Skor ${finalScore.toLocaleString('id-ID')}${
            coins > 0 ? ` (+${coins} koin)` : ''
          }`
        );
      }
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [hostBalance, playerId]);

  const handleSendCoins = (amount: number) => {
    const nextBal = hostBalance + amount;
    setHostBalance(nextBal);
    sendCommand('UPDATE_BALANCE', { virtual_balance: nextBal });
  };

  const handleOpenGreedyBox = () => {
    sendCommand('OPEN_GAME', { game_slug: 'greedy-box' });
  };

  const handleOpenSelectedGame = () => {
    sendCommand('OPEN_GAME', { game_slug: selectedQuickGame });
  };

  const handleReturnToConsole = () => {
    sendCommand('CLOSE_GAME');
    setActiveEmbedGame(null);
  };

  const handleResetSession = () => {
    const newId = `superapp_user_${1000 + Math.floor(Math.random() * 9000)}`;
    setPlayerId(newId);
    setHostBalance(DEFAULT_HOST_BALANCE);
    setLastScore(0);
    setActiveEmbedGame(null);
    setLastGameResult('Sesi direset oleh aplikasi induk');
    sendCommand('CLOSE_GAME');
    sendCommand('SET_PLAYER_SESSION', {
      player_id: newId,
      session_token: `tok_${Date.now()}`,
      virtual_balance: DEFAULT_HOST_BALANCE,
    });
  };

  const copySnippet = () => {
    navigator.clipboard.writeText(integrationSnippet).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }).catch(() => {});
  };

  return (
    <div className="space-y-6">
      {/* Intro Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-amber-400">
            Simulasi Aplikasi Pihak Ketiga · Embed Iframe &amp; Komunikasi Host-to-Console
          </p>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
            External App Sandbox Demo
          </h2>
          <p className="text-sm text-slate-300 max-w-2xl">
            Halaman ini mensimulasikan portal aplikasi mitra (<strong>SuperApp Partner Demo</strong>) yang menyematkan seluruh <strong>MiniGame Consol By DEE</strong> dan mengontrolnya lewat <code className="text-sky-300">window.postMessage()</code>.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCode((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-xs font-semibold text-white transition-colors shrink-0 cursor-pointer"
        >
          <Code2 className="w-4 h-4 text-sky-400" />
          {showCode ? 'Sembunyikan Kode Integrasi' : 'Lihat Kode Integrasi Host'}
        </button>
      </div>

      {showCode && (
        <div className="rounded-2xl border border-white/10 bg-[#090D16] overflow-hidden">
          <div className="px-4 py-2.5 border-b border-white/10 bg-[#131A26] flex items-center justify-between text-xs">
            <span className="font-semibold text-white">Contoh Kode HTML + JS SDK pada SuperApp Partner Demo</span>
            <button
              type="button"
              onClick={copySnippet}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer"
            >
              {copied ? <><Check className="w-3.5 h-3.5 text-emerald-400" /> Tersalin</> : <><Copy className="w-3.5 h-3.5" /> Salin Kode</>}
            </button>
          </div>
          <pre className="p-4 text-xs font-mono text-sky-200 overflow-x-auto max-h-80 leading-relaxed">
            <code>{integrationSnippet}</code>
          </pre>
        </div>
      )}

      {/* Simulated Third-Party Host App Frame ("SuperApp Partner Demo") */}
      <div className="rounded-2xl border border-sky-500/30 bg-[#101725] overflow-hidden shadow-2xl">
        {/* Mock Host App Header Bar */}
        <div className="px-4 sm:px-6 py-4 border-b border-white/10 bg-[#0B111D] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-sky-500 text-slate-950 font-extrabold text-sm flex items-center justify-center shrink-0">
              SA
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-white">SuperApp Partner Demo</h3>
              <p className="text-xs text-slate-400 font-mono">
                ID: {playerId} · {consoleReady ? 'Konsol Terhubung' : 'Memuat Konsol...'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs tabular-nums">
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-900 border border-white/10">
              <Wallet className="w-4 h-4 text-amber-400" />
              <span className="text-slate-400">Dompet SuperApp:</span>
              <strong className="text-amber-400 text-sm">{hostBalance.toLocaleString('id-ID')} Koin</strong>
            </div>
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-900 border border-white/10">
              <Trophy className="w-4 h-4 text-emerald-400" />
              <span className="text-slate-400">Skor Terakhir:</span>
              <strong className="text-white text-sm">{lastScore.toLocaleString('id-ID')}</strong>
            </div>
          </div>
        </div>

        {/* Host App Control Bar (Simulating Host Actions via postMessage) */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-white/10 bg-[#131B2B] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleSendCoins(500)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-colors cursor-pointer"
            >
              <Coins className="w-3.5 h-3.5" /> Kirim +500 Koin ke Konsol
            </button>

            <button
              type="button"
              onClick={handleOpenGreedyBox}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-colors cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" /> Buka Greedy Box Langsung
            </button>

            <div className="flex items-center gap-1.5">
              <select
                value={selectedQuickGame}
                onChange={(e) => setSelectedQuickGame(e.target.value as GameSlug)}
                className="px-2.5 py-2 rounded-lg bg-[#0B0F17] border border-white/10 text-xs text-white"
              >
                {GAMES_CATALOG.map((g) => (
                  <option key={g.slug} value={g.slug}>
                    {g.title}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleOpenSelectedGame}
                className="px-3 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs cursor-pointer"
              >
                Buka Game
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {activeEmbedGame && (
              <button
                type="button"
                onClick={handleReturnToConsole}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Tutup Game Aktif
              </button>
            )}
            <button
              type="button"
              onClick={handleResetSession}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 font-semibold text-xs transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset Sesi
            </button>
          </div>
        </div>

        {/* Workspace Split: Embedded Console on Left + Real-Time Host Log on Right */}
        <div className="p-4 sm:p-5 grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Embedded Console Container */}
          <div className="xl:col-span-8 rounded-xl border border-white/10 bg-[#060911] overflow-hidden">
            <div className="px-3.5 py-2 border-b border-white/10 bg-slate-900/70 flex items-center justify-between text-[11px] text-slate-400">
              <span>Iframe Container: MiniGame Consol By DEE (mode=full_console)</span>
              <span className="text-slate-300 font-medium">
                {activeEmbedGame ? `Sedang main: ${activeEmbedGame}` : 'Menu Peluncur Konsol'}
              </span>
            </div>
            <iframe
              ref={iframeRef}
              src={embedSrc}
              title="SuperApp Partner Embedded Console"
              className="w-full h-[620px] border-0 block"
            />
          </div>

          {/* Host Event Listener Log */}
          <div className="xl:col-span-4 rounded-xl border border-white/10 bg-[#090D16] flex flex-col h-[656px]">
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
              <div>
                <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
                  Log Event Diterima Aplikasi Induk
                </h4>
                <p className="text-[11px] text-slate-400 mt-0.5 truncate max-w-[230px]">
                  {lastGameResult}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLogs([])}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                title="Bersihkan Log"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2.5 font-mono text-[11px]">
              {logs.length === 0 ? (
                <div className="h-full flex items-center justify-center text-center text-slate-500 px-4">
                  Menunggu pesan postMessage dari konsol tersemat. Coba klik tombol simulasi di atas atau mainkan salah satu game di dalam frame.
                </div>
              ) : (
                logs.map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-lg border border-white/10 bg-slate-900/80 p-2.5 space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-emerald-400">{entry.event.type}</span>
                      <span className="text-slate-500 tabular-nums">{entry.receivedAt}</span>
                    </div>
                    <pre className="text-slate-200 overflow-x-auto leading-snug">
                      {JSON.stringify(entry.event.payload, null, 2)}
                    </pre>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
