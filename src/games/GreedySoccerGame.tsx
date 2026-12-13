import React, { useState, useEffect, useRef } from 'react';
import { Coins, Trophy, Play } from 'lucide-react';
import { GameProps } from '../types/console';
import { soundEngine } from '../utils/sound';

interface GoalZone {
  id: 'tl' | 'bl' | 'mid' | 'br' | 'tr';
  label: string;
  mult: number;
  ballX: number; // % inside goal SVG
  ballY: number;
  keeperLane: 'left' | 'center' | 'right';
}

const GOAL_ZONES: GoalZone[] = [
  { id: 'tl', label: 'Kiri Atas', mult: 3.2, ballX: 18, ballY: 28, keeperLane: 'left' },
  { id: 'mid', label: 'Tengah Atas', mult: 2.4, ballX: 50, ballY: 26, keeperLane: 'center' },
  { id: 'tr', label: 'Kanan Atas', mult: 3.2, ballX: 82, ballY: 28, keeperLane: 'right' },
  { id: 'bl', label: 'Kiri Bawah', mult: 2.1, ballX: 20, ballY: 74, keeperLane: 'left' },
  { id: 'br', label: 'Kanan Bawah', mult: 2.1, ballX: 80, ballY: 74, keeperLane: 'right' },
];

const BETS = [20, 50, 100, 250];

interface KickHistory {
  zoneLabel: string;
  goal: boolean;
  payout: number;
}

export const GreedySoccerGame: React.FC<GameProps> = ({
  balance,
  onBalanceChange,
  onScoreChange,
  onGameStart,
  onGameOver,
  restartSignal,
}) => {
  const [bet, setBet] = useState(50);
  const [selectedZone, setSelectedZone] = useState<GoalZone>(GOAL_ZONES[0]);
  const [phase, setPhase] = useState<'ready' | 'kicking' | 'result'>('ready');
  const [keeperDive, setKeeperDive] = useState<'left' | 'center' | 'right'>('center');
  const [ballPos, setBallPos] = useState<{ x: number; y: number; scale: number }>({ x: 50, y: 94, scale: 1 });
  const [history, setHistory] = useState<KickHistory[]>([
    { zoneLabel: 'Kiri Atas', goal: true, payout: 160 },
    { zoneLabel: 'Kanan Bawah', goal: false, payout: 0 },
    { zoneLabel: 'Tengah Atas', goal: true, payout: 120 },
  ]);
  const [statusMsg, setStatusMsg] = useState('Pilih taruhan & sudut target gawang, lalu tekan Tendang Bola!');
  const [sessionScore, setSessionScore] = useState(0);

  const balanceRef = useRef(balance);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    balanceRef.current = balance;
  }, [balance]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  useEffect(() => {
    if (restartSignal > 0) {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      setPhase('ready');
      setKeeperDive('center');
      setBallPos({ x: 50, y: 94, scale: 1 });
      setStatusMsg('Lapangan penalti disiapkan ulang. Pilih target tendangan!');
    }
  }, [restartSignal]);

  const shootBall = (overrideZone?: GoalZone) => {
    if (phase === 'kicking') return;
    const target = overrideZone || selectedZone;
    if (overrideZone) setSelectedZone(overrideZone);

    if (balanceRef.current < bet) {
      soundEngine.playHit();
      setStatusMsg('Saldo koin tidak mencukupi!');
      return;
    }

    const nb = balanceRef.current - bet;
    balanceRef.current = nb;
    onBalanceChange(nb, -bet, `Soccer Tendang ${target.label}`);
    onGameStart();

    setPhase('kicking');
    setBallPos({ x: 50, y: 94, scale: 1 });
    setKeeperDive('center');
    soundEngine.playPop();
    setStatusMsg(`Menendang ke ${target.label}...`);

    // Launch animation on next frame
    window.requestAnimationFrame(() => {
      const lanes: ('left' | 'center' | 'right')[] = ['left', 'center', 'right'];
      // Slightly lower save rate on upper corners (3.2x) vs lower corners (2.1x)
      const saveRoll = Math.random();
      const saveThreshold = target.mult >= 3 ? 0.42 : target.mult >= 2.4 ? 0.34 : 0.28;
      let dive: 'left' | 'center' | 'right';
      if (saveRoll < saveThreshold) {
        dive = target.keeperLane;
      } else {
        const others = lanes.filter((l) => l !== target.keeperLane);
        dive = others[Math.floor(Math.random() * others.length)];
      }

      setKeeperDive(dive);
      setBallPos({ x: target.ballX, y: target.ballY, scale: 0.72 });

      timerRef.current = window.setTimeout(() => {
        const isSaved = dive === target.keeperLane;
        const isGoal = !isSaved;
        setPhase('result');

        if (isGoal) {
          const payout = Math.round(bet * target.mult);
          const wb = balanceRef.current + payout;
          balanceRef.current = wb;
          onBalanceChange(wb, payout, `Soccer GOL ${target.label}`);
          const ns = sessionScore + payout;
          setSessionScore(ns);
          onScoreChange(ns);
          if (target.mult >= 3) soundEngine.playJackpot();
          else soundEngine.playWin();
          setStatusMsg(`GOOOAL di ${target.label}! Pengali ×${target.mult} (+${payout.toLocaleString('id-ID')} koin)!`);
          setHistory((prev) => [{ zoneLabel: target.label, goal: true, payout }, ...prev.slice(0, 7)]);
          onGameOver(ns, payout);
        } else {
          soundEngine.playHit();
          setStatusMsg(`Ditepis Kiper di sisi ${dive === 'left' ? 'Kiri' : dive === 'right' ? 'Kanan' : 'Tengah'}! Tendang lagi!`);
          setHistory((prev) => [{ zoneLabel: target.label, goal: false, payout: 0 }, ...prev.slice(0, 7)]);
          onGameOver(sessionScore, 0);
        }
      }, 540);
    });
  };

  const keeperLeftPct = keeperDive === 'left' ? '22%' : keeperDive === 'right' ? '78%' : '50%';

  return (
    <div className="w-full max-w-2xl rounded-2xl border-2 border-emerald-400/45 bg-gradient-to-b from-[#083D27] via-[#05291A] to-[#03170F] p-4 sm:p-5 shadow-2xl space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-emerald-300/20">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center shadow">
            <Trophy className="w-5 h-5 text-slate-950" />
          </div>
          <div>
            <h3 className="text-base font-extrabold text-emerald-200 tracking-tight">SOCCER PENALTY</h3>
            <p className="text-[11px] text-emerald-100/75">Pilih Target Sudut Gawang · Tendang & Kalahkan Kiper</p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/45 border border-amber-300/35 text-amber-300 text-xs font-bold tabular-nums">
          <Coins className="w-3.5 h-3.5" /> {balance.toLocaleString('id-ID')}
        </span>
      </div>

      {/* History Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <span className="text-[10px] text-emerald-200/75 shrink-0">Riwayat Tendangan:</span>
        {history.map((h, i) => (
          <span
            key={i}
            className={`px-2 py-0.5 rounded-md text-[10px] font-bold tabular-nums shrink-0 border ${
              h.goal
                ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                : 'bg-rose-500/20 border-rose-400/40 text-rose-200'
            }`}
          >
            {h.goal ? `GOL +${h.payout}` : `Tepis (${h.zoneLabel})`}
          </span>
        ))}
      </div>

      {/* Interactive Pitch & Goalpost */}
      <div className="relative rounded-2xl border-2 border-white/25 bg-gradient-to-b from-[#0F172A] via-[#064E3B] to-[#047857] h-56 sm:h-64 overflow-hidden shadow-inner select-none">
        {/* Stadium Pitch Stripes */}
        <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-emerald-950/70 to-transparent pointer-events-none" />
        <div className="absolute inset-x-8 top-4 bottom-12 border-t-4 border-x-4 border-white/85 rounded-t-md bg-black/25">
          {/* Goal Net Grid */}
          <div className="w-full h-full opacity-20 bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:12px_12px]" />

          {/* Selectable Target Zones Inside Goal */}
          {GOAL_ZONES.map((z) => {
            const active = selectedZone.id === z.id;
            return (
              <button
                key={z.id}
                type="button"
                disabled={phase === 'kicking'}
                onClick={() => {
                  soundEngine.playClick();
                  setSelectedZone(z);
                }}
                style={{ left: `${z.ballX}%`, top: `${z.ballY}%` }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 px-2.5 py-1.5 rounded-xl border text-center transition-all cursor-pointer z-10 ${
                  active
                    ? 'bg-amber-400 text-slate-950 border-white font-black shadow-lg scale-105'
                    : 'bg-black/55 hover:bg-black/75 text-white border-emerald-300/45 font-bold'
                }`}
              >
                <span className="block text-[10px] leading-tight whitespace-nowrap">{z.label}</span>
                <span className={`block text-[10px] tabular-nums ${active ? 'text-slate-900' : 'text-amber-300'}`}>
                  ×{z.mult}
                </span>
              </button>
            );
          })}

          {/* Goalkeeper */}
          <div
            style={{ left: keeperLeftPct }}
            className="absolute bottom-2 -translate-x-1/2 transition-all duration-500 ease-out pointer-events-none z-20 flex flex-col items-center"
          >
            <div className="px-2 py-1 rounded-lg bg-sky-500/85 border border-white text-white text-xs font-black shadow-lg">
              🧤 Kiper
            </div>
          </div>
        </div>

        {/* Soccer Ball (animates from penalty spot to selected target) */}
        <div
          style={{
            left: `${ballPos.x}%`,
            top: `${ballPos.y}%`,
            transform: `translate(-50%, -50%) scale(${ballPos.scale})`,
          }}
          className="absolute transition-all duration-500 ease-out pointer-events-none z-30 text-2xl sm:text-3xl drop-shadow-[0_6px_10px_rgba(0,0,0,0.7)]"
        >
          ⚽
        </div>
      </div>

      <div className="rounded-xl bg-black/40 border border-emerald-300/20 px-3 py-2 text-center text-xs text-emerald-100">
        {statusMsg}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-emerald-200/80 mr-1">Taruhan:</span>
          {BETS.map((b) => (
            <button
              key={b}
              type="button"
              disabled={phase === 'kicking'}
              onClick={() => {
                soundEngine.playClick();
                setBet(b);
              }}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold tabular-nums border cursor-pointer disabled:opacity-50 ${
                bet === b ? 'bg-amber-400 text-slate-950 border-white' : 'bg-black/35 text-emerald-200 border-emerald-400/30'
              }`}
            >
              {b}
            </button>
          ))}
        </div>

        <button
          type="button"
          disabled={phase === 'kicking'}
          onClick={() => shootBall()}
          className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-300 via-amber-400 to-emerald-400 hover:brightness-110 disabled:opacity-50 text-slate-950 font-black text-xs shadow-lg cursor-pointer whitespace-nowrap shrink-0 ml-auto"
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          {phase === 'kicking' ? 'Menendang...' : `Tendang ${selectedZone.label} (${bet})`}
        </button>
      </div>
    </div>
  );
};
