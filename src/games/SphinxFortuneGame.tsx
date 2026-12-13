import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Menu, Trophy, Wifi, Plus, Minus, Zap, RotateCw, Play, X } from 'lucide-react';
import { GameProps } from '../types/console';
import { soundEngine } from '../utils/sound';

type SphinxSym =
  | 'HORUS'
  | 'BASTET'
  | 'SCARAB'
  | 'GOLD_SPADE'
  | 'GREEN_SPADE'
  | 'CYAN_RUNE'
  | 'SUN_WHEEL'
  | 'FREE_SPINS'
  | 'BONUS';

const COL_HEIGHTS = [3, 4, 4, 4, 3];
const BET_STEPS = [10, 30, 50, 100, 250];

const SPHINX_WEIGHTS: { id: SphinxSym; w: number; pay3: number; pay4: number; pay5: number }[] = [
  { id: 'HORUS', w: 9, pay3: 2.5, pay4: 6, pay5: 14 },
  { id: 'BASTET', w: 9, pay3: 2.2, pay4: 5, pay5: 12 },
  { id: 'SCARAB', w: 11, pay3: 1.8, pay4: 4, pay5: 9 },
  { id: 'GOLD_SPADE', w: 14, pay3: 1.2, pay4: 2.8, pay5: 6 },
  { id: 'GREEN_SPADE', w: 15, pay3: 1.0, pay4: 2.2, pay5: 5 },
  { id: 'CYAN_RUNE', w: 15, pay3: 0.9, pay4: 2.0, pay5: 4.5 },
  { id: 'SUN_WHEEL', w: 15, pay3: 0.8, pay4: 1.8, pay5: 4 },
  { id: 'FREE_SPINS', w: 6, pay3: 0, pay4: 0, pay5: 0 },
  { id: 'BONUS', w: 6, pay3: 0, pay4: 0, pay5: 0 },
];

const SPHINX_IMG: Record<SphinxSym, string> = {
  HORUS: '/assets/game_parts/sp_sym_horus.png',
  BASTET: '/assets/game_parts/sp_sym_bastet.png',
  SCARAB: '/assets/game_parts/sp_sym_scarab.png',
  GOLD_SPADE: '/assets/game_parts/sp_sym_gold.png',
  GREEN_SPADE: '/assets/game_parts/sp_sym_green.png',
  CYAN_RUNE: '/assets/game_parts/sp_sym_cyan.png',
  SUN_WHEEL: '/assets/game_parts/sp_sym_sun.png',
  FREE_SPINS: '/assets/game_parts/sp_sym_freespins.png',
  BONUS: '/assets/game_parts/sp_sym_bonus.png',
};

const INITIAL_SPHINX: SphinxSym[][] = [
  ['SCARAB', 'HORUS', 'GOLD_SPADE'],
  ['HORUS', 'BASTET', 'GREEN_SPADE', 'GREEN_SPADE'],
  ['GOLD_SPADE', 'GREEN_SPADE', 'GREEN_SPADE', 'SUN_WHEEL'],
  ['CYAN_RUNE', 'FREE_SPINS', 'SCARAB', 'GOLD_SPADE'],
  ['HORUS', 'GOLD_SPADE', 'BONUS'],
];

const pickSphinxSym = (): SphinxSym => {
  const total = SPHINX_WEIGHTS.reduce((s, x) => s + x.w, 0);
  let r = Math.random() * total;
  for (const item of SPHINX_WEIGHTS) {
    r -= item.w;
    if (r <= 0) return item.id;
  }
  return 'GOLD_SPADE';
};

export const SphinxFortuneGame: React.FC<GameProps> = ({
  onScoreChange,
  onGameOver,
  onGameStart,
  balance,
  onBalanceChange,
  restartSignal,
}) => {
  const [betIdx, setBetIdx] = useState(1);
  const [board, setBoard] = useState<SphinxSym[][]>(INITIAL_SPHINX);
  const [spinning, setSpinning] = useState(false);
  const [turbo, setTurbo] = useState(false);
  const [autoSpin, setAutoSpin] = useState(false);
  const [freeSpinsLeft, setFreeSpinsLeft] = useState(0);
  const [statusText, setStatusText] = useState('Good luck');
  const [litCells, setLitCells] = useState<Set<string>>(new Set());
  const [showInfo, setShowInfo] = useState(false);

  const balanceRef = useRef(balance);
  const freeSpinsRef = useRef(freeSpinsLeft);
  const spinningRef = useRef(false);
  const autoRef = useRef(false);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    balanceRef.current = balance;
  }, [balance]);

  useEffect(() => {
    freeSpinsRef.current = freeSpinsLeft;
  }, [freeSpinsLeft]);

  useEffect(() => {
    autoRef.current = autoSpin;
  }, [autoSpin]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  useEffect(() => {
    if (restartSignal > 0) {
      clearTimers();
      spinningRef.current = false;
      setSpinning(false);
      setAutoSpin(false);
      setFreeSpinsLeft(0);
      freeSpinsRef.current = 0;
      setLitCells(new Set());
      setStatusText('Good luck');
      setBoard(INITIAL_SPHINX);
    }
  }, [restartSignal, clearTimers]);

  const bet = BET_STEPS[betIdx];

  const evaluate576 = useCallback(
    (grid: SphinxSym[][], curBet: number) => {
      let totalWin = 0;
      const lit = new Set<string>();
      const regularSyms: SphinxSym[] = [
        'HORUS',
        'BASTET',
        'SCARAB',
        'GOLD_SPADE',
        'GREEN_SPADE',
        'CYAN_RUNE',
        'SUN_WHEEL',
      ];

      for (const sym of regularSyms) {
        let ways = 1;
        let streak = 0;
        const coords: string[] = [];

        for (let c = 0; c < 5; c++) {
          const matches = grid[c].map((s, r) => (s === sym ? r : -1)).filter((r) => r >= 0);
          if (matches.length === 0) break;
          streak++;
          ways *= matches.length;
          matches.forEach((r) => coords.push(`${c}-${r}`));
        }

        if (streak >= 3) {
          const def = SPHINX_WEIGHTS.find((w) => w.id === sym)!;
          const mult = streak === 3 ? def.pay3 : streak === 4 ? def.pay4 : def.pay5;
          totalWin += Math.round((curBet * mult * Math.min(ways, 8)) / 2);
          coords.forEach((k) => lit.add(k));
        }
      }

      let fsCount = 0;
      let bonusCount = 0;
      grid.forEach((col, c) =>
        col.forEach((s, r) => {
          if (s === 'FREE_SPINS') {
            fsCount++;
            lit.add(`${c}-${r}`);
          }
          if (s === 'BONUS') {
            bonusCount++;
            lit.add(`${c}-${r}`);
          }
        })
      );

      let extraMsg = '';
      if (fsCount >= 3) {
        const added = fsCount === 3 ? 5 : 8;
        freeSpinsRef.current += added;
        setFreeSpinsLeft(freeSpinsRef.current);
        extraMsg = `FREE SPINS +${added}!`;
      }
      if (bonusCount >= 2) {
        const bonusWin = curBet * bonusCount * 3;
        totalWin += bonusWin;
        extraMsg = `BONUS PIRAMIDA +${bonusWin}!`;
      }

      setLitCells(lit);
      if (totalWin > 0) {
        const nextBal = balanceRef.current + totalWin;
        balanceRef.current = nextBal;
        onBalanceChange(nextBal, totalWin, 'Kemenangan Sphinx 576 Ways');
        onScoreChange(totalWin);
        onGameOver(totalWin, totalWin);
        soundEngine.playWin();
        setStatusText(extraMsg ? `${extraMsg} +${totalWin}` : `MENANG +${totalWin.toLocaleString('id-ID')} Koin!`);
      } else {
        onGameOver(0, 0);
        setStatusText(extraMsg || (freeSpinsRef.current > 0 ? `Free Spins: ${freeSpinsRef.current}` : 'Good luck'));
      }
    },
    [onBalanceChange, onGameOver, onScoreChange]
  );

  const handleSpin = useCallback(() => {
    if (spinningRef.current) return;
    const isFree = freeSpinsRef.current > 0;
    if (!isFree && balanceRef.current < bet) {
      setStatusText('Saldo koin tidak cukup!');
      setAutoSpin(false);
      return;
    }

    onGameStart();
    soundEngine.playSpinTick();

    if (isFree) {
      freeSpinsRef.current -= 1;
      setFreeSpinsLeft(freeSpinsRef.current);
    } else {
      const nextBal = balanceRef.current - bet;
      balanceRef.current = nextBal;
      onBalanceChange(nextBal, -bet, 'Taruhan Sphinx 576 Ways');
    }

    spinningRef.current = true;
    setSpinning(true);
    setLitCells(new Set());
    setStatusText(isFree ? `FREE SPIN (${freeSpinsRef.current} tersisa)...` : 'Good luck');

    const t1 = window.setTimeout(() => {
      const nextBoard = COL_HEIGHTS.map((h) => Array.from({ length: h }, () => pickSphinxSym()));
      setBoard(nextBoard);
      spinningRef.current = false;
      setSpinning(false);
      evaluate576(nextBoard, bet);

      if ((autoRef.current || freeSpinsRef.current > 0) && (freeSpinsRef.current > 0 || balanceRef.current >= bet)) {
        const t2 = window.setTimeout(() => {
          if (autoRef.current || freeSpinsRef.current > 0) handleSpin();
        }, turbo ? 320 : 620);
        timersRef.current.push(t2);
      }
    }, turbo ? 340 : 700);
    timersRef.current.push(t1);
  }, [bet, evaluate576, onBalanceChange, onGameStart, turbo]);

  return (
    <div className="relative w-full max-w-[420px] mx-auto rounded-2xl overflow-hidden border-2 border-amber-600/60 bg-[#2c1a12] text-white shadow-2xl select-none">
      {/* Real Egyptian Temple Backdrop */}
      <img
        src="/assets/game_parts/sp_bg.jpg"
        alt=""
        className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-80"
        draggable={false}
      />

      {/* Top HUD */}
      <div className="relative z-10 flex items-center justify-between px-3 py-2 bg-black/25">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowInfo((v) => !v)}
            className="w-8 h-8 rounded-full bg-[#3b1c0e] border border-amber-400 flex items-center justify-center cursor-pointer"
          >
            <Menu className="w-4 h-4 text-amber-200" />
          </button>
          <span className="w-8 h-8 rounded-full bg-[#3b1c0e] border border-amber-400 flex items-center justify-center">
            <Trophy className="w-4 h-4 text-amber-400" />
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-orange-200">
            <Wifi className="w-3.5 h-3.5 text-orange-400" /> 293ms
          </span>
        </div>

        <div className="flex items-center gap-1.5 bg-[#2a150a]/95 border border-amber-500 rounded-full pl-2 pr-1 py-0.5">
          <span className="w-4 h-4 rounded-full bg-amber-400 text-[9px] font-black text-slate-950 flex items-center justify-center">
            D
          </span>
          <span className="text-xs font-bold tabular-nums text-amber-100 px-1">
            {balance.toLocaleString('id-ID')}
          </span>
          <span className="w-5 h-5 rounded-full bg-amber-300 text-slate-950 flex items-center justify-center">
            <Plus className="w-3.5 h-3.5 stroke-[3]" />
          </span>
        </div>
      </div>

      {/* 576 WAYS Badge */}
      <div className="relative z-10 flex items-center justify-between px-2.5 pt-1">
        <img src="/assets/game_parts/sp_576.png" alt="576 WAYS" className="w-16 h-10 object-contain" draggable={false} />
        {freeSpinsLeft > 0 && (
          <div className="px-2.5 py-1 rounded-full bg-indigo-700 border border-amber-300 text-[10px] font-black text-amber-200">
            FREE SPINS: {freeSpinsLeft}
          </div>
        )}
      </div>

      {/* Staggered 3-4-4-4-3 Egyptian Reel Board */}
      <div className="relative z-10 px-2 pt-0.5 pb-2">
        <div className="grid grid-cols-5 gap-1 items-center">
          {board.map((col, cIdx) => (
            <div
              key={cIdx}
              className="flex flex-col gap-0.5 p-0.5 rounded-sm bg-[#3a1610]/95 border-2 border-amber-500 shadow-lg"
            >
              {col.map((sym, rIdx) => {
                const lit = litCells.has(`${cIdx}-${rIdx}`);
                return (
                  <div
                    key={`${cIdx}-${rIdx}`}
                    className={`h-14 sm:h-15 overflow-hidden rounded-sm transition-all ${
                      spinning ? 'opacity-55 animate-pulse' : 'opacity-100'
                    } ${lit ? 'ring-2 ring-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.9)] scale-[1.03] z-10' : ''}`}
                  >
                    <img src={SPHINX_IMG[sym]} alt={sym} className="w-full h-full object-cover" draggable={false} />
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Good luck bar */}
      <div className="relative z-10 mx-4 mb-2 py-1.5 rounded-md bg-black/55 border border-amber-400/20 text-center">
        <p className="text-xs font-bold text-amber-100">{statusText}</p>
      </div>

      {/* Bottom Controls */}
      <div className="relative z-10 flex items-center justify-between px-4 pb-3 pt-1">
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            setTurbo((t) => !t);
          }}
          className={`w-10 h-10 rounded-full border-2 flex items-center justify-center cursor-pointer ${
            turbo ? 'bg-amber-400 border-white text-slate-950' : 'bg-[#3b1a14] border-amber-400 text-amber-200'
          }`}
        >
          <Zap className="w-5 h-5 fill-current" />
        </button>

        <div className="flex items-center gap-2 bg-[#341611] border-2 border-amber-500/90 rounded-full px-2.5 py-1 shadow-lg">
          <button
            type="button"
            disabled={spinning || betIdx === 0}
            onClick={() => setBetIdx((i) => Math.max(0, i - 1))}
            className="w-7 h-7 rounded-full flex items-center justify-center text-amber-100 disabled:opacity-40 cursor-pointer"
          >
            <Minus className="w-4 h-4" />
          </button>

          <div className="relative flex flex-col items-center">
            <button
              type="button"
              disabled={spinning}
              onClick={handleSpin}
              className="w-14 h-14 rounded-full bg-gradient-to-b from-emerald-400 to-emerald-700 border-[3px] border-amber-300 shadow-[0_0_16px_rgba(16,185,129,0.7)] flex items-center justify-center active:scale-95 cursor-pointer"
            >
              <RotateCw className={`w-7 h-7 text-amber-100 stroke-[3] ${spinning ? 'animate-spin' : ''}`} />
            </button>
            <span className="-mt-2 px-2.5 py-0.5 rounded-full bg-[#4a1e14] border border-amber-300 text-[10px] font-black text-amber-200 tabular-nums">
              {bet}
            </span>
          </div>

          <button
            type="button"
            disabled={spinning || betIdx === BET_STEPS.length - 1}
            onClick={() => setBetIdx((i) => Math.min(BET_STEPS.length - 1, i + 1))}
            className="w-7 h-7 rounded-full flex items-center justify-center text-amber-100 disabled:opacity-40 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            const next = !autoSpin;
            setAutoSpin(next);
            autoRef.current = next;
            if (next && !spinningRef.current) handleSpin();
          }}
          className={`w-10 h-10 rounded-full border-2 flex items-center justify-center cursor-pointer ${
            autoSpin ? 'bg-emerald-500 border-white text-slate-950' : 'bg-[#3b1a14] border-amber-400 text-amber-200'
          }`}
        >
          <Play className="w-4 h-4 fill-current" />
        </button>
      </div>

      {showInfo && (
        <div className="absolute inset-0 z-30 bg-black/85 p-4 flex items-center justify-center">
          <div className="rounded-xl border border-amber-500 bg-[#2c1a12] p-4 space-y-2 text-xs">
            <div className="flex justify-between items-center">
              <strong className="text-amber-300">Sphinx Fortune · 576 Ways</strong>
              <button type="button" onClick={() => setShowInfo(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-amber-100/90">
              Pola gulungan 3-4-4-4-3 dengan 576 Ways dari kiri ke kanan. Kumpulkan 3 FREE SPINS atau 2+ BONUS Piramida!
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
