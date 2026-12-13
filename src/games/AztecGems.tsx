import React, { useState, useEffect, useRef } from 'react';
import { Coins, Sparkles, Play } from 'lucide-react';
import { GameProps } from '../types/console';
import { soundEngine } from '../utils/sound';

const GEMS = [
  { id: 'wild', label: 'Totem Emas (Wild)', emoji: '🗿', weight: 7, payLine: 5 },
  { id: 'red', label: 'Rubi Aztec', emoji: '♦️', weight: 12, payLine: 4 },
  { id: 'purple', label: 'Kecubung', emoji: '🟣', weight: 14, payLine: 3 },
  { id: 'blue', label: 'Safir Biru', emoji: '🔷', weight: 16, payLine: 2.5 },
  { id: 'green', label: 'Giok Hutan', emoji: '💚', weight: 18, payLine: 1.8 },
  { id: 'amber', label: 'Kuning Maya', emoji: '🔶', weight: 20, payLine: 1.4 },
  { id: 'teal', label: 'Turquoise', emoji: '🔹', weight: 22, payLine: 1.0 },
];

const MULT_WHEEL = [1, 2, 3, 5, 10, 15];
const BETS = [15, 30, 75, 150];

// 5 paylines on 3x3 (row*3 + col)
const PAYLINES = [
  [0, 1, 2], // top
  [3, 4, 5], // middle
  [6, 7, 8], // bottom
  [0, 4, 8], // diag down
  [6, 4, 2], // diag up
];

const pickGem = () => {
  const total = GEMS.reduce((a, b) => a + b.weight, 0);
  let r = Math.random() * total;
  for (const g of GEMS) {
    r -= g.weight;
    if (r <= 0) return g.id;
  }
  return 'teal';
};

const pickMult = () => {
  const weights = [30, 28, 20, 12, 7, 3];
  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i];
    if (r <= 0) return MULT_WHEEL[i];
  }
  return 2;
};

export const AztecGems: React.FC<GameProps> = ({
  balance,
  onBalanceChange,
  onScoreChange,
  onGameStart,
  onGameOver,
  restartSignal,
}) => {
  const [grid, setGrid] = useState<string[]>(() => Array.from({ length: 9 }, pickGem));
  const [activeMult, setActiveMult] = useState<number>(2);
  const [winningIndices, setWinningIndices] = useState<Set<number>>(new Set());
  const [bet, setBet] = useState(30);
  const [isSpinning, setIsSpinning] = useState(false);
  const [lastWin, setLastWin] = useState(0);
  const [statusMsg, setStatusMsg] = useState('Cocokkan 3 permata di 5 garis menang + Roda Pengali ke-4 (1x–15x)!');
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
      setIsSpinning(false);
      setWinningIndices(new Set());
      setLastWin(0);
      setStatusMsg('Kuil Aztec direset. Tekan Putar!');
    }
  }, [restartSignal]);

  const spin = () => {
    if (isSpinning) return;
    if (balanceRef.current < bet) {
      soundEngine.playHit();
      setStatusMsg('Saldo koin tidak cukup!');
      return;
    }

    const nb = balanceRef.current - bet;
    balanceRef.current = nb;
    onBalanceChange(nb, -bet, 'Aztec Gems Putaran');
    onGameStart();

    setIsSpinning(true);
    setWinningIndices(new Set());
    setLastWin(0);
    soundEngine.playSpinTick();
    setStatusMsg('Gulungan batu Aztec & Roda Pengali ke-4 berputar...');

    let ticks = 0;
    const animate = () => {
      ticks += 1;
      setGrid(Array.from({ length: 9 }, pickGem));
      setActiveMult(MULT_WHEEL[ticks % MULT_WHEEL.length]);
      if (ticks < 10) {
        soundEngine.playSpinTick();
        timerRef.current = window.setTimeout(animate, 75);
      } else {
        const finalGrid = Array.from({ length: 9 }, pickGem);
        const finalMult = pickMult();
        setGrid(finalGrid);
        setActiveMult(finalMult);

        let baseTotal = 0;
        const winSet = new Set<number>();

        PAYLINES.forEach((line) => {
          const syms = line.map((idx) => finalGrid[idx]);
          const nonWild = syms.filter((s) => s !== 'wild');
          let matchedGemId: string | null = null;
          if (nonWild.length === 0) {
            matchedGemId = 'wild';
          } else if (nonWild.every((s) => s === nonWild[0])) {
            matchedGemId = nonWild[0];
          }
          if (matchedGemId) {
            const meta = GEMS.find((g) => g.id === matchedGemId);
            if (meta) {
              baseTotal += Math.round((bet / 5) * meta.payLine);
              line.forEach((idx) => winSet.add(idx));
            }
          }
        });

        setWinningIndices(winSet);
        setIsSpinning(false);

        if (baseTotal > 0) {
          const totalPayout = baseTotal * finalMult;
          const updatedBal = balanceRef.current + totalPayout;
          balanceRef.current = updatedBal;
          onBalanceChange(updatedBal, totalPayout, `Aztec Gems Menang (${finalMult}x)`);
          const ns = sessionScore + totalPayout;
          setSessionScore(ns);
          onScoreChange(ns);
          setLastWin(totalPayout);
          if (finalMult >= 10 || totalPayout >= bet * 10) soundEngine.playJackpot();
          else soundEngine.playWin();
          setStatusMsg(`HARTA AZTEC! ${baseTotal} × Pengali ${finalMult}x = +${totalPayout.toLocaleString('id-ID')} koin!`);
          onGameOver(ns, totalPayout);
        } else {
          soundEngine.playPop();
          setStatusMsg(`Pengali berhenti di ×${finalMult}. Putar lagi untuk 3 permata sejajar!`);
        }
      }
    };

    timerRef.current = window.setTimeout(animate, 75);
  };

  return (
    <div className="w-full max-w-xl rounded-2xl border border-emerald-400/35 bg-gradient-to-b from-[#0E3622] via-[#092417] to-[#05160E] p-4 sm:p-5 shadow-2xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-amber-300/20">
        <div>
          <h3 className="text-base font-extrabold text-amber-300 tracking-tight">AZTEC GEMS</h3>
          <p className="text-[11px] text-emerald-100/80">3×3 Kuil Zamrud · 5 Garis Menang + Gulungan Pengali Ke-4</p>
        </div>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/40 border border-amber-300/30 text-amber-300 text-xs font-bold tabular-nums">
          <Coins className="w-3.5 h-3.5" /> {balance.toLocaleString('id-ID')}
        </span>
      </div>

      {/* 3x3 Grid + 4th Multiplier Wheel */}
      <div className="grid grid-cols-12 gap-3 items-stretch">
        <div className="col-span-8 rounded-xl border-2 border-amber-400/45 bg-[#061D12] p-2.5 grid grid-cols-3 gap-2">
          {grid.map((gemId, idx) => {
            const def = GEMS.find((g) => g.id === gemId);
            const isWin = winningIndices.has(idx);
            return (
              <div
                key={idx}
                className={`aspect-square rounded-lg border flex flex-col items-center justify-center transition-all select-none ${
                  isWin
                    ? 'border-amber-300 bg-amber-400/30 scale-105 shadow-lg'
                    : gemId === 'wild'
                      ? 'border-amber-400/60 bg-amber-500/20'
                      : 'border-emerald-300/20 bg-emerald-950/70'
                }`}
              >
                <span className="text-2xl sm:text-3xl leading-none">{def?.emoji}</span>
                {gemId === 'wild' && <span className="text-[9px] font-black text-amber-300 mt-0.5">WILD</span>}
              </div>
            );
          })}
        </div>

        {/* 4th Multiplier Reel */}
        <div className="col-span-4 rounded-xl border-2 border-amber-400/50 bg-gradient-to-b from-amber-900/40 via-[#1B1206] to-amber-950/60 p-2 flex flex-col items-center justify-between">
          <span className="text-[10px] font-bold text-amber-300 text-center">RODA PENGALI</span>
          <div className="w-full space-y-1 my-1">
            {MULT_WHEEL.map((m) => (
              <div
                key={m}
                className={`py-1 rounded text-center text-xs font-black tabular-nums border ${
                  activeMult === m
                    ? 'bg-gradient-to-r from-amber-300 to-yellow-500 text-slate-950 border-white shadow-md scale-105'
                    : 'bg-black/40 text-amber-200/50 border-amber-400/15'
                }`}
              >
                ×{m}
              </div>
            ))}
          </div>
          <span className="text-[10px] text-emerald-200/80">Aktif: ×{activeMult}</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-black/35 border border-emerald-300/20 px-3 py-2 text-xs">
        <span className="text-emerald-100 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          {statusMsg}
        </span>
        {lastWin > 0 && <span className="font-black text-amber-300 tabular-nums">+{lastWin.toLocaleString('id-ID')}</span>}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {BETS.map((b) => (
            <button
              key={b}
              type="button"
              disabled={isSpinning}
              onClick={() => {
                soundEngine.playClick();
                setBet(b);
              }}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold tabular-nums border cursor-pointer disabled:opacity-50 ${
                bet === b ? 'bg-amber-400 text-slate-950 border-white' : 'bg-black/30 text-amber-200 border-amber-400/25'
              }`}
            >
              {b}
            </button>
          ))}
        </div>

        <button
          type="button"
          disabled={isSpinning}
          onClick={spin}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-emerald-400 hover:brightness-110 disabled:opacity-50 text-slate-950 font-extrabold text-xs shadow-lg cursor-pointer whitespace-nowrap shrink-0 ml-auto"
        >
          <Play className="w-4 h-4 fill-current" />
          {isSpinning ? 'Memutar...' : `Putar (${bet})`}
        </button>
      </div>
    </div>
  );
};
