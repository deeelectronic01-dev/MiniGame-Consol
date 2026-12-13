import React, { useState, useEffect, useRef } from 'react';
import { Coins, Star, RotateCcw, Trash2, Play, Sparkles } from 'lucide-react';
import { GameProps } from '../types/console';
import { soundEngine } from '../utils/sound';

interface StarZone {
  id: string;
  label: string;
  symbol: string;
  mult: number;
  ringCls: string;
}

const STAR_ZONES: StarZone[] = [
  { id: 'merah', label: 'Bintang Merah', symbol: '🔴', mult: 5, ringCls: 'from-rose-500 to-red-700' },
  { id: 'biru', label: 'Bintang Biru', symbol: '🔵', mult: 5, ringCls: 'from-sky-500 to-blue-700' },
  { id: 'hijau', label: 'Bintang Hijau', symbol: '🟢', mult: 5, ringCls: 'from-emerald-500 to-teal-700' },
  { id: 'emas', label: 'Bintang Emas', symbol: '🟡', mult: 5, ringCls: 'from-amber-400 to-yellow-600' },
  { id: 'komet', label: 'Orbit Komet', symbol: '☄️', mult: 10, ringCls: 'from-cyan-400 to-indigo-600' },
  { id: 'bulan', label: 'Sabit Galaksi', symbol: '🌙', mult: 15, ringCls: 'from-violet-500 to-purple-700' },
  { id: 'planet', label: 'Cincin Saturnus', symbol: '🪐', mult: 25, ringCls: 'from-fuchsia-500 to-pink-700' },
  { id: 'superstar', label: 'Supernova', symbol: '🌟', mult: 45, ringCls: 'from-yellow-300 to-orange-500' },
];

export const GreedyStarGame: React.FC<GameProps> = ({
  balance,
  onBalanceChange,
  onScoreChange,
  onGameStart,
  onGameOver,
  restartSignal,
}) => {
  const [chip, setChip] = useState(50);
  const [bets, setBets] = useState<Record<string, number>>({});
  const [lastBets, setLastBets] = useState<Record<string, number>>({});
  const [isSpinning, setIsSpinning] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const [winnerIdx, setWinnerIdx] = useState<number | null>(null);
  const [starBoost, setStarBoost] = useState(1);
  const [countdown, setCountdown] = useState(12);
  const [history, setHistory] = useState<StarZone[]>([STAR_ZONES[7], STAR_ZONES[1], STAR_ZONES[4], STAR_ZONES[0]]);
  const [statusMsg, setStatusMsg] = useState('Pasang taruhan di zona bintang sebelum putaran orbit dimulai!');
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

  // Gentle round countdown display while idle
  useEffect(() => {
    if (isSpinning) return;
    const iv = window.setInterval(() => {
      setCountdown((c) => (c <= 1 ? 12 : c - 1));
    }, 1000);
    return () => window.clearInterval(iv);
  }, [isSpinning]);

  useEffect(() => {
    if (restartSignal > 0) {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      setIsSpinning(false);
      setBets({});
      setWinnerIdx(null);
      setStarBoost(1);
      setCountdown(12);
      setStatusMsg('Orbit Greedy Star direset. Pilih zona bintang!');
    }
  }, [restartSignal]);

  const totalBet = Object.values(bets).reduce((a, b) => a + b, 0);

  const addBet = (id: string) => {
    if (isSpinning) return;
    if (balanceRef.current - totalBet < chip) {
      soundEngine.playHit();
      setStatusMsg('Saldo koin tidak mencukupi!');
      return;
    }
    soundEngine.playClick();
    setBets((prev) => ({ ...prev, [id]: (prev[id] || 0) + chip }));
  };

  const spinOrbit = () => {
    if (isSpinning || totalBet <= 0) return;
    if (balanceRef.current < totalBet) {
      soundEngine.playHit();
      setStatusMsg('Saldo koin tidak cukup!');
      return;
    }

    const snap = { ...bets };
    setLastBets(snap);
    const nb = balanceRef.current - totalBet;
    balanceRef.current = nb;
    onBalanceChange(nb, -totalBet, 'Greedy Star Taruhan Orbit');
    onGameStart();

    setIsSpinning(true);
    setWinnerIdx(null);
    const boost = Math.random() < 0.18 ? (Math.random() < 0.5 ? 2 : 3) : 1;
    setStarBoost(boost);
    setStatusMsg(boost > 1 ? `STAR BOOST ×${boost} AKTIF! Orbit berputar...` : 'Undian bintang berputar...');

    const weights = [24, 24, 24, 24, 14, 10, 6, 3];
    const sumW = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * sumW;
    let targetIdx = 0;
    for (let i = 0; i < weights.length; i++) {
      r -= weights[i];
      if (r <= 0) {
        targetIdx = i;
        break;
      }
    }

    const totalSteps = 24 + ((targetIdx - activeIdx + 8) % 8);
    let step = 0;

    const tick = () => {
      step += 1;
      setActiveIdx((prev) => (prev + 1) % 8);
      soundEngine.playSpinTick();

      if (step < totalSteps) {
        const delay = step > totalSteps - 6 ? 115 + (step - (totalSteps - 6)) * 45 : 60;
        timerRef.current = window.setTimeout(tick, delay);
      } else {
        setIsSpinning(false);
        setCountdown(12);
        setWinnerIdx(targetIdx);
        const winZone = STAR_ZONES[targetIdx];
        setHistory((prev) => [winZone, ...prev.slice(0, 7)]);

        const stakeOnWin = snap[winZone.id] || 0;
        const payout = stakeOnWin * winZone.mult * boost;

        if (payout > 0) {
          const wb = balanceRef.current + payout;
          balanceRef.current = wb;
          onBalanceChange(wb, payout, `Greedy Star Menang ${winZone.label}`);
          const ns = sessionScore + payout;
          setSessionScore(ns);
          onScoreChange(ns);
          if (winZone.mult >= 25 || boost > 1) soundEngine.playJackpot();
          else soundEngine.playWin();
          setStatusMsg(`Bintang berhenti di ${winZone.symbol} ${winZone.label}! Hadiah +${payout.toLocaleString('id-ID')} koin!`);
          onGameOver(ns, payout);
        } else {
          soundEngine.playPop();
          setStatusMsg(`Hasil orbit: ${winZone.symbol} ${winZone.label} (${winZone.mult}x). Pasang lagi!`);
          onGameOver(sessionScore, 0);
        }
      }
    };

    timerRef.current = window.setTimeout(tick, 60);
  };

  return (
    <div className="w-full max-w-2xl rounded-2xl border-2 border-purple-400/45 bg-gradient-to-b from-[#1E1145] via-[#130A2E] to-[#080517] p-4 sm:p-5 shadow-2xl space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-purple-300/20">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-300 to-purple-600 flex items-center justify-center shadow">
            <Star className="w-5 h-5 text-slate-950 fill-current" />
          </div>
          <div>
            <h3 className="text-base font-extrabold text-purple-200 tracking-tight">GREEDY STAR</h3>
            <p className="text-[11px] text-purple-100/75">Undian Orbit Bintang Galaksi · Star Boost hingga ×3</p>
          </div>
        </div>
        <div className="flex items-center gap-2 tabular-nums">
          <span className="px-2 py-0.5 rounded-lg bg-purple-950/90 border border-purple-400/35 text-purple-200 text-xs font-bold">
            Timer: {isSpinning ? 'SPIN' : `${countdown}s`}
          </span>
          {starBoost > 1 && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-400 text-slate-950 text-xs font-black">
              <Sparkles className="w-3 h-3" /> ×{starBoost}
            </span>
          )}
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/45 border border-amber-300/35 text-amber-300 text-xs font-bold">
            <Coins className="w-3.5 h-3.5" /> {balance.toLocaleString('id-ID')}
          </span>
        </div>
      </div>

      {/* History Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <span className="text-[10px] text-purple-200/75 shrink-0">Hasil Orbit:</span>
        {history.map((h, i) => (
          <span
            key={`${h.id}-${i}`}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-black/35 border border-white/10 text-xs shrink-0"
          >
            <span>{h.symbol}</span>
            <span className="text-[10px] font-bold text-amber-300 tabular-nums">{h.mult}x</span>
          </span>
        ))}
      </div>

      {/* 8 Star Target Zones */}
      <div className="grid grid-cols-4 gap-2">
        {STAR_ZONES.map((z, idx) => {
          const isActive = isSpinning && activeIdx === idx;
          const isWin = !isSpinning && winnerIdx === idx;
          const bAmt = bets[z.id] || 0;
          return (
            <button
              key={z.id}
              type="button"
              disabled={isSpinning}
              onClick={() => addBet(z.id)}
              className={`rounded-xl p-2.5 border-2 flex flex-col items-center justify-center gap-1 transition-all cursor-pointer select-none ${
                isWin
                  ? 'border-amber-300 bg-amber-400/25 ring-2 ring-amber-300 scale-[1.03]'
                  : isActive
                    ? 'border-white bg-white/20 scale-[1.02]'
                    : bAmt > 0
                      ? 'border-amber-400/75 bg-black/45'
                      : 'border-white/15 bg-black/30 hover:bg-black/45'
              }`}
            >
              <div className={`w-10 h-10 rounded-full bg-gradient-to-br ${z.ringCls} flex items-center justify-center text-xl shadow`}>
                {z.symbol}
              </div>
              <span className="text-[11px] font-bold text-white truncate max-w-full">{z.label}</span>
              <span className="text-[10px] font-black text-amber-300 tabular-nums">{z.mult}x</span>
              {bAmt > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black tabular-nums">
                  {bAmt}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="rounded-xl bg-black/40 border border-purple-300/20 px-3 py-2 text-center text-xs text-purple-100">
        {statusMsg}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {[10, 50, 100, 500].map((c) => (
            <button
              key={c}
              type="button"
              disabled={isSpinning}
              onClick={() => {
                soundEngine.playClick();
                setChip(c);
              }}
              className={`w-9 h-9 rounded-full text-[11px] font-black tabular-nums border-2 cursor-pointer ${
                chip === c ? 'bg-amber-400 text-slate-950 border-white scale-105' : 'bg-black/45 text-purple-200 border-purple-400/40'
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 ml-auto">
          <button
            type="button"
            disabled={isSpinning || Object.keys(lastBets).length === 0}
            onClick={() => {
              const s = Object.values(lastBets).reduce((a, b) => a + b, 0);
              if (s > 0 && balanceRef.current >= s) {
                soundEngine.playClick();
                setBets({ ...lastBets });
              }
            }}
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-40 text-xs font-semibold text-white cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Ulangi
          </button>
          <button
            type="button"
            disabled={isSpinning || totalBet === 0}
            onClick={() => {
              soundEngine.playClick();
              setBets({});
            }}
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-40 text-xs font-semibold text-rose-200 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" /> Hapus
          </button>
          <button
            type="button"
            disabled={isSpinning || totalBet === 0}
            onClick={spinOrbit}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-purple-400 via-fuchsia-400 to-amber-400 hover:brightness-110 disabled:opacity-45 text-slate-950 font-black text-xs shadow-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            {isSpinning ? 'Mengundi...' : `Putar Bintang (${totalBet.toLocaleString('id-ID')})`}
          </button>
        </div>
      </div>
    </div>
  );
};
