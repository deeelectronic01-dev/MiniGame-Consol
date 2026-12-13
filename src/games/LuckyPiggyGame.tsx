import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Wifi, FileText, Volume2, LogOut, Minus, Plus, Info, X } from 'lucide-react';
import { GameProps } from '../types/console';
import { soundEngine } from '../utils/sound';

type PiggySym = 'BANK' | 'DIAMOND' | 'PEARL' | 'GOLD' | 'CASH';

const BET_STEPS = [12, 36, 60, 120, 240];

const PIGGY_SYMS: { id: PiggySym; w: number; m3: number; m4: number; m5: number }[] = [
  { id: 'BANK', w: 9, m3: 3, m4: 7, m5: 18 },
  { id: 'DIAMOND', w: 13, m3: 2, m4: 4.5, m5: 10 },
  { id: 'PEARL', w: 16, m3: 1.5, m4: 3.5, m5: 7.5 },
  { id: 'GOLD', w: 20, m3: 1.1, m4: 2.5, m5: 5.5 },
  { id: 'CASH', w: 24, m3: 0.8, m4: 1.8, m5: 4 },
];

const PIGGY_IMG: Record<PiggySym, string> = {
  BANK: '/assets/game_parts/lp_sym_bank.png',
  DIAMOND: '/assets/game_parts/lp_sym_diamond.png',
  PEARL: '/assets/game_parts/lp_sym_pearl.png',
  GOLD: '/assets/game_parts/lp_sym_gold.png',
  CASH: '/assets/game_parts/lp_sym_cash.png',
};

const PIGGY_LINES: number[][] = [
  [1, 1, 1, 1, 1],
  [0, 0, 0, 0, 0],
  [2, 2, 2, 2, 2],
  [0, 1, 2, 1, 0],
  [2, 1, 0, 1, 2],
  [0, 0, 1, 2, 2],
  [2, 2, 1, 0, 0],
];

const INITIAL_PIGGY: PiggySym[][] = [
  ['BANK', 'BANK', 'BANK'],
  ['DIAMOND', 'DIAMOND', 'DIAMOND'],
  ['PEARL', 'PEARL', 'PEARL'],
  ['GOLD', 'GOLD', 'GOLD'],
  ['CASH', 'CASH', 'CASH'],
];

const pickPiggySym = (): PiggySym => {
  const total = PIGGY_SYMS.reduce((s, x) => s + x.w, 0);
  let r = Math.random() * total;
  for (const s of PIGGY_SYMS) {
    r -= s.w;
    if (r <= 0) return s.id;
  }
  return 'CASH';
};

export const LuckyPiggyGame: React.FC<GameProps> = ({
  onScoreChange,
  onGameOver,
  onGameStart,
  balance,
  onBalanceChange,
  restartSignal,
}) => {
  const [betIdx, setBetIdx] = useState(1);
  const [grid, setGrid] = useState<PiggySym[][]>(INITIAL_PIGGY);
  const [spinning, setSpinning] = useState(false);
  const [fast, setFast] = useState(false);
  const [autoSpin, setAutoSpin] = useState(false);
  const [statusText, setStatusText] = useState('GOOD LUCK');
  const [litCells, setLitCells] = useState<Set<string>>(new Set());
  const [showInfo, setShowInfo] = useState(false);

  const balanceRef = useRef(balance);
  const spinningRef = useRef(false);
  const autoRef = useRef(false);
  const holdTimerRef = useRef<number | null>(null);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    balanceRef.current = balance;
  }, [balance]);

  useEffect(() => {
    autoRef.current = autoSpin;
  }, [autoSpin]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
    if (holdTimerRef.current) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  useEffect(() => {
    if (restartSignal > 0) {
      clearTimers();
      spinningRef.current = false;
      setSpinning(false);
      setAutoSpin(false);
      setLitCells(new Set());
      setStatusText('GOOD LUCK');
      setGrid(INITIAL_PIGGY);
    }
  }, [restartSignal, clearTimers]);

  const bet = BET_STEPS[betIdx];

  const handleSpin = useCallback(() => {
    if (spinningRef.current) return;
    if (balanceRef.current < bet) {
      setStatusText('SALDO TIDAK CUKUP');
      setAutoSpin(false);
      return;
    }

    onGameStart();
    soundEngine.playSpinTick();
    const afterBet = balanceRef.current - bet;
    balanceRef.current = afterBet;
    onBalanceChange(afterBet, -bet, 'Taruhan Lucky Piggy');

    spinningRef.current = true;
    setSpinning(true);
    setLitCells(new Set());
    setStatusText('MEMUTAR REEL...');

    const t1 = window.setTimeout(() => {
      const next = Array.from({ length: 5 }, () => Array.from({ length: 3 }, () => pickPiggySym()));
      setGrid(next);
      spinningRef.current = false;
      setSpinning(false);

      let totalWin = 0;
      const lit = new Set<string>();

      for (const line of PIGGY_LINES) {
        const first = next[0][line[0]];
        let count = 0;
        const coords: string[] = [];
        for (let c = 0; c < 5; c++) {
          const cur = next[c][line[c]];
          if (cur === first || cur === 'BANK') {
            count++;
            coords.push(`${c}-${line[c]}`);
          } else {
            break;
          }
        }
        if (count >= 3) {
          const def = PIGGY_SYMS.find((s) => s.id === first)!;
          const mult = count === 3 ? def.m3 : count === 4 ? def.m4 : def.m5;
          totalWin += Math.round(bet * mult);
          coords.forEach((k) => lit.add(k));
        }
      }

      setLitCells(lit);
      if (totalWin > 0) {
        const nextBal = balanceRef.current + totalWin;
        balanceRef.current = nextBal;
        onBalanceChange(nextBal, totalWin, 'Kemenangan Lucky Piggy');
        onScoreChange(totalWin);
        onGameOver(totalWin, totalWin);
        soundEngine.playWin();
        setStatusText(`MENANG +${totalWin.toLocaleString('id-ID')} KOIN!`);
      } else {
        onGameOver(0, 0);
        setStatusText('GOOD LUCK');
      }

      if (autoRef.current && balanceRef.current >= bet) {
        const t2 = window.setTimeout(() => {
          if (autoRef.current) handleSpin();
        }, fast ? 300 : 620);
        timersRef.current.push(t2);
      }
    }, fast ? 320 : 680);
    timersRef.current.push(t1);
  }, [bet, fast, onBalanceChange, onGameOver, onGameStart, onScoreChange]);

  const onSpinPointerDown = () => {
    if (autoSpin) {
      setAutoSpin(false);
      return;
    }
    holdTimerRef.current = window.setTimeout(() => {
      setAutoSpin(true);
      autoRef.current = true;
      if (!spinningRef.current) handleSpin();
    }, 550);
  };

  const onSpinPointerUp = () => {
    if (holdTimerRef.current) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };

  return (
    <div className="relative w-full max-w-[420px] mx-auto rounded-2xl overflow-hidden border-2 border-fuchsia-500/60 bg-gradient-to-b from-[#4c0d7a] via-[#34095c] to-[#d97706] text-white shadow-2xl select-none">
      {/* Top Bar */}
      <div className="flex items-center justify-between px-3 py-2 bg-[#2b064c] border-b border-fuchsia-400/30">
        <div className="flex items-center gap-1.5 bg-[#3f0928] border border-amber-400 rounded-full pl-2 pr-1 py-0.5">
          <span className="w-4 h-4 rounded-full bg-amber-400 text-slate-950 font-black text-[9px] flex items-center justify-center">
            D
          </span>
          <span className="text-xs font-bold tabular-nums text-amber-200 px-1">
            {balance.toLocaleString('id-ID')}
          </span>
          <span className="w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center">
            <Plus className="w-3.5 h-3.5 stroke-[3]" />
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Wifi className="w-4 h-4 text-amber-400" />
          <button
            type="button"
            onClick={() => setShowInfo((v) => !v)}
            className="w-7 h-7 rounded-full bg-[#4c1026] border border-amber-400 flex items-center justify-center cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-amber-300" />
          </button>
          <span className="w-7 h-7 rounded-full bg-[#4c1026] border border-amber-400 flex items-center justify-center">
            <Volume2 className="w-3.5 h-3.5 text-amber-300" />
          </span>
          <span className="w-7 h-7 rounded-full bg-[#4c1026] border border-amber-400 flex items-center justify-center">
            <LogOut className="w-3.5 h-3.5 text-amber-300" />
          </span>
        </div>
      </div>

      {/* Neon Magenta Framed 5x3 Teal Reels with Real Cropped Symbols */}
      <div className="p-2.5 bg-[#2d044e]">
        <div className="rounded-2xl p-1.5 bg-gradient-to-b from-fuchsia-500 via-purple-600 to-fuchsia-600 shadow-[0_0_24px_rgba(217,70,239,0.55)]">
          <div className="rounded-xl bg-[#044c69] p-1 grid grid-cols-5 gap-1">
            {grid.map((col, cIdx) => (
              <div key={cIdx} className="flex flex-col gap-1">
                {col.map((sym, rIdx) => {
                  const lit = litCells.has(`${cIdx}-${rIdx}`);
                  return (
                    <div
                      key={`${cIdx}-${rIdx}`}
                      className={`h-16 sm:h-18 rounded-md overflow-hidden bg-[#04526e] border border-cyan-400/30 transition-all ${
                        spinning ? 'opacity-55 animate-pulse' : 'opacity-100'
                      } ${lit ? 'ring-2 ring-amber-300 shadow-[0_0_14px_rgba(251,191,36,0.9)] scale-[1.04] z-10' : ''}`}
                    >
                      <img src={PIGGY_IMG[sym]} alt={sym} className="w-full h-full object-cover" draggable={false} />
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Gold Footer */}
      <div className="bg-gradient-to-b from-amber-300 via-amber-500 to-amber-700 px-2.5 pt-1.5 pb-2.5 border-t-2 border-amber-200">
        <div className="flex items-center justify-between gap-2 mb-2">
          <button
            type="button"
            onClick={() => setShowInfo((v) => !v)}
            className="w-9 h-8 rounded-lg bg-gradient-to-b from-amber-200 to-amber-600 border border-amber-900 flex items-center justify-center text-amber-950 font-serif font-black shadow cursor-pointer"
          >
            <Info className="w-4 h-4" />
          </button>

          <div className="flex-1 py-1 rounded-b-xl bg-[#3d0a4d] border border-amber-300/60 text-center shadow-inner">
            <span className="text-xs font-black tracking-wider text-white">{statusText}</span>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setFast((f) => !f);
            }}
            className={`px-2.5 py-0.5 rounded-lg border text-center leading-tight shadow cursor-pointer ${
              fast
                ? 'bg-emerald-500 border-white text-slate-950'
                : 'bg-gradient-to-b from-amber-200 to-amber-600 border-amber-900 text-amber-950'
            }`}
          >
            <div className="text-[11px] font-black">{fast ? 'x2' : 'x1'}</div>
            <div className="text-[8px] font-extrabold">FAST</div>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="flex items-center bg-[#3b1b0a] border-2 border-amber-300 rounded-lg overflow-hidden">
            <button
              type="button"
              disabled={spinning || betIdx === 0}
              onClick={() => setBetIdx((i) => Math.max(0, i - 1))}
              className="w-8 h-10 bg-amber-400 text-amber-950 flex items-center justify-center font-black disabled:opacity-40 cursor-pointer"
            >
              <Minus className="w-4 h-4 stroke-[3]" />
            </button>
            <div className="px-2.5 text-center min-w-[78px]">
              <div className="text-[7px] font-bold text-amber-300 leading-none">TOTAL TARUHAN</div>
              <div className="text-xs font-black text-white tabular-nums">{bet.toLocaleString('id-ID')}</div>
            </div>
            <button
              type="button"
              disabled={spinning || betIdx === BET_STEPS.length - 1}
              onClick={() => setBetIdx((i) => Math.min(BET_STEPS.length - 1, i + 1))}
              className="w-8 h-10 bg-amber-400 text-amber-950 flex items-center justify-center font-black disabled:opacity-40 cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
            </button>
          </div>

          <button
            type="button"
            disabled={spinning}
            onClick={() => {
              soundEngine.playClick();
              setBetIdx(BET_STEPS.length - 1);
            }}
            className="px-2.5 h-10 rounded-lg bg-gradient-to-b from-amber-200 to-amber-500 border border-amber-900 text-amber-950 font-black leading-none text-[10px] shadow cursor-pointer disabled:opacity-50"
          >
            <div>MAX</div>
            <div>• BET</div>
          </button>

          <button
            type="button"
            onPointerDown={onSpinPointerDown}
            onPointerUp={onSpinPointerUp}
            onPointerLeave={onSpinPointerUp}
            onClick={() => {
              if (!autoSpin) handleSpin();
            }}
            className={`flex-1 h-10 rounded-lg border-2 shadow-lg flex flex-col items-center justify-center leading-none cursor-pointer active:scale-95 ${
              autoSpin
                ? 'bg-gradient-to-b from-emerald-500 to-emerald-700 border-emerald-200 text-white'
                : 'bg-gradient-to-b from-[#d6b29a] to-[#8f6853] border-amber-100 text-white'
            }`}
          >
            <span className="text-sm font-black tracking-wide">{autoSpin ? 'STOP AUTO' : 'SPIN'}</span>
            <span className="text-[7px] font-bold opacity-90">TAHAN UNTUK AUTO</span>
          </button>
        </div>
      </div>

      {showInfo && (
        <div className="absolute inset-0 z-30 bg-black/85 p-4 flex items-center justify-center">
          <div className="rounded-xl border border-amber-400 bg-[#34095c] p-4 space-y-2 text-xs">
            <div className="flex justify-between items-center">
              <strong className="text-amber-300">Lucky Piggy · Bank Kekayaan 5×3</strong>
              <button type="button" onClick={() => setShowInfo(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-slate-200">
              Cocokkan simbol BANK, Berlian Pink, Mutiara, Emas Batangan, atau Uang Kertas. Simbol BANK adalah WILD. Tahan
              tombol SPIN untuk mengaktifkan Auto Spin!
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
