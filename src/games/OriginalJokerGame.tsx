import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ArrowLeft, Volume2, Trophy, HelpCircle, History, Minus, Plus, RotateCw, Zap, X } from 'lucide-react';
import { GameProps } from '../types/console';
import { soundEngine } from '../utils/sound';

type JokerSym = 'K' | 'Q' | 'J' | 'BAR3' | 'BAR2' | 'BAR1' | 'SPADE';
type BonusSlot = 'RESPIN' | '2X' | '3X' | '5X' | '10X';

const BET_STEPS = [10, 30, 50, 100, 300];

const REEL_SYMS: { id: JokerSym; w: number }[] = [
  { id: 'K', w: 9 },
  { id: 'Q', w: 12 },
  { id: 'J', w: 14 },
  { id: 'BAR3', w: 13 },
  { id: 'BAR2', w: 15 },
  { id: 'BAR1', w: 18 },
  { id: 'SPADE', w: 19 },
];

const BONUS_SLOTS: { id: BonusSlot; w: number }[] = [
  { id: 'RESPIN', w: 22 },
  { id: '2X', w: 38 },
  { id: '3X', w: 22 },
  { id: '5X', w: 12 },
  { id: '10X', w: 6 },
];

const pickSym = (): JokerSym => {
  const sum = REEL_SYMS.reduce((s, x) => s + x.w, 0);
  let r = Math.random() * sum;
  for (const s of REEL_SYMS) {
    r -= s.w;
    if (r <= 0) return s.id;
  }
  return 'BAR1';
};

const pickBonus = (): BonusSlot => {
  const sum = BONUS_SLOTS.reduce((s, x) => s + x.w, 0);
  let r = Math.random() * sum;
  for (const s of BONUS_SLOTS) {
    r -= s.w;
    if (r <= 0) return s.id;
  }
  return '2X';
};

const JokerSymbolFace: React.FC<{ sym: JokerSym }> = ({ sym }) => {
  switch (sym) {
    case 'K':
      return <img src="/assets/game_parts/oj_sym_k.png" alt="K" className="w-full h-full object-contain" draggable={false} />;
    case 'BAR3':
      return <img src="/assets/game_parts/oj_sym_bar3.png" alt="3-BAR" className="w-full h-full object-contain" draggable={false} />;
    case 'Q':
      return <img src="/assets/game_parts/oj_sym_qqq.png" alt="Q" className="w-20 h-14 object-contain" draggable={false} />;
    case 'J':
      return <img src="/assets/game_parts/oj_sym_jjj.png" alt="J" className="w-20 h-14 object-contain" draggable={false} />;
    case 'BAR2':
      return <img src="/assets/game_parts/oj_sym_bar2.png" alt="2-BAR" className="w-20 h-14 object-contain" draggable={false} />;
    case 'BAR1':
      return <img src="/assets/game_parts/oj_sym_bar1.png" alt="1-BAR" className="w-20 h-14 object-contain" draggable={false} />;
    case 'SPADE':
      return <img src="/assets/game_parts/oj_sym_spades.png" alt="Spade" className="w-16 h-14 object-contain" draggable={false} />;
  }
};

export const OriginalJokerGame: React.FC<GameProps> = ({
  onScoreChange,
  onGameOver,
  onGameStart,
  balance,
  onBalanceChange,
  restartSignal,
}) => {
  const [betIdx, setBetIdx] = useState(2);
  const [reels, setReels] = useState<[JokerSym, JokerSym, JokerSym]>(['K', 'K', 'BAR3']);
  const [bonusReel, setBonusReel] = useState<BonusSlot>('RESPIN');
  const [spinning, setSpinning] = useState(false);
  const [turbo, setTurbo] = useState(false);
  const [autoSpin, setAutoSpin] = useState(false);
  const [winAmount, setWinAmount] = useState(0);
  const [statusNote, setStatusNote] = useState('Menang');
  const [showHelp, setShowHelp] = useState(false);

  const balanceRef = useRef(balance);
  const spinningRef = useRef(false);
  const autoRef = useRef(false);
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
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  useEffect(() => {
    if (restartSignal > 0) {
      clearTimers();
      spinningRef.current = false;
      setSpinning(false);
      setAutoSpin(false);
      setWinAmount(0);
      setStatusNote('Menang');
      setReels(['K', 'K', 'BAR3']);
      setBonusReel('RESPIN');
    }
  }, [restartSignal, clearTimers]);

  const bet = BET_STEPS[betIdx];

  const evalJokerLine = (line: [JokerSym, JokerSym, JokerSym]): number => {
    const [a, b, c] = line;
    if (a === b && b === c) {
      if (a === 'K') return 50;
      if (a === 'Q') return 25;
      if (a === 'J') return 15;
      if (a === 'BAR3') return 8;
      if (a === 'BAR2') return 6;
      if (a === 'BAR1') return 4;
      if (a === 'SPADE') return 2;
    }
    const isJQK = (s: JokerSym) => s === 'J' || s === 'Q' || s === 'K';
    const isBAR = (s: JokerSym) => s === 'BAR1' || s === 'BAR2' || s === 'BAR3';
    if (isJQK(a) && isJQK(b) && isJQK(c)) return 5;
    if (isBAR(a) && isBAR(b) && isBAR(c)) return 1;
    return 0;
  };

  const runSpin = useCallback(
    (isFreeRespin = false) => {
      if (spinningRef.current) return;
      if (!isFreeRespin && balanceRef.current < bet) {
        setStatusNote('Saldo Kurang');
        setAutoSpin(false);
        return;
      }

      if (!isFreeRespin) {
        onGameStart();
        const afterBet = balanceRef.current - bet;
        balanceRef.current = afterBet;
        onBalanceChange(afterBet, -bet, 'Taruhan Original Joker');
      }

      soundEngine.playSpinTick();
      spinningRef.current = true;
      setSpinning(true);
      if (!isFreeRespin) setWinAmount(0);
      setStatusNote(isFreeRespin ? 'RESPIN!' : 'Menang');

      const t1 = window.setTimeout(() => {
        const nextReels: [JokerSym, JokerSym, JokerSym] = [pickSym(), pickSym(), pickSym()];
        const nextBonus = pickBonus();
        setReels(nextReels);
        setBonusReel(nextBonus);
        spinningRef.current = false;
        setSpinning(false);

        const baseMult = evalJokerLine(nextReels);
        const bonusMult =
          nextBonus === '10X' ? 10 : nextBonus === '5X' ? 5 : nextBonus === '3X' ? 3 : nextBonus === '2X' ? 2 : 1;

        const win = baseMult > 0 ? bet * baseMult * bonusMult : 0;

        if (win > 0) {
          const nextBal = balanceRef.current + win;
          balanceRef.current = nextBal;
          onBalanceChange(nextBal, win, `Menang Original Joker (${bonusMult}x)`);
          setWinAmount((w) => w + win);
          onScoreChange(win);
          onGameOver(win, win);
          soundEngine.playWin();
          setStatusNote(`MENANG ${bonusMult > 1 ? `${bonusMult}X` : ''}`);
        } else {
          onGameOver(0, 0);
        }

        if (nextBonus === 'RESPIN' && !isFreeRespin) {
          const tRespin = window.setTimeout(() => runSpin(true), turbo ? 260 : 520);
          timersRef.current.push(tRespin);
          return;
        }

        if (autoRef.current && balanceRef.current >= bet) {
          const tAuto = window.setTimeout(() => {
            if (autoRef.current) runSpin(false);
          }, turbo ? 320 : 650);
          timersRef.current.push(tAuto);
        }
      }, turbo ? 330 : 700);
      timersRef.current.push(t1);
    },
    [bet, onBalanceChange, onGameOver, onGameStart, onScoreChange, turbo]
  );

  return (
    <div className="relative w-full max-w-[420px] mx-auto rounded-2xl overflow-hidden border-2 border-amber-400 bg-gradient-to-b from-[#660b1c] via-[#4a0623] to-[#230315] text-white shadow-2xl select-none">
      {/* Top Action Bar */}
      <div className="flex items-center justify-between px-3 py-1.5 bg-black/40">
        <div className="flex items-center gap-1.5">
          <span className="w-7 h-7 rounded-full bg-red-800 border border-amber-400 flex items-center justify-center">
            <ArrowLeft className="w-3.5 h-3.5 text-amber-200" />
          </span>
          <span className="w-7 h-7 rounded-full bg-red-800 border border-amber-400 flex items-center justify-center">
            <Volume2 className="w-3.5 h-3.5 text-amber-200" />
          </span>
          <span className="text-[10px] font-bold text-emerald-400">264MS</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-7 h-7 rounded-full bg-red-800 border border-amber-400 flex items-center justify-center">
            <Trophy className="w-3.5 h-3.5 text-amber-300" />
          </span>
          <button
            type="button"
            onClick={() => setShowHelp((v) => !v)}
            className="w-7 h-7 rounded-full bg-red-800 border border-amber-400 flex items-center justify-center cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5 text-amber-200" />
          </button>
          <span className="w-7 h-7 rounded-full bg-red-800 border border-amber-400 flex items-center justify-center">
            <History className="w-3.5 h-3.5 text-amber-200" />
          </span>
        </div>
      </div>

      {/* Real JOKER Crown + Gold Paytable Panel straight from reference image */}
      <img
        src="/assets/game_parts/oj_paytable.jpg"
        alt="Original Joker Paytable"
        className="w-full h-auto block"
        draggable={false}
      />

      {/* Classic 3-Reel Cylinder + Right BONUS REEL */}
      <div className="mx-2 mt-1.5 rounded-xl border-[3px] border-amber-400 bg-[#3a0a1e] p-1.5 shadow-xl">
        <div className="grid grid-cols-12 gap-1.5 items-center">
          <div className="col-span-9 relative rounded-lg border-2 border-amber-300 bg-gradient-to-b from-slate-200 via-white to-slate-200 p-1 shadow-inner">
            <div className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-0.5 bg-red-600/85 z-10" />
            <div className="grid grid-cols-3 divide-x-2 divide-amber-500/70">
              {reels.map((sym, idx) => (
                <div
                  key={idx}
                  className={`h-24 flex items-center justify-center p-1 transition-all ${
                    spinning ? 'opacity-50 blur-[1px]' : 'opacity-100'
                  }`}
                >
                  <JokerSymbolFace sym={sym} />
                </div>
              ))}
            </div>
          </div>

          <div className="col-span-3 flex flex-col items-center">
            <span className="text-[8px] font-black text-amber-200 mb-0.5">BONUS REEL</span>
            <div className="w-full h-24 rounded-lg border-2 border-amber-300 bg-gradient-to-b from-purple-800 via-fuchsia-900 to-purple-950 flex items-center justify-center overflow-hidden shadow-inner">
              {spinning ? (
                <span className="text-lg font-black text-amber-300 animate-pulse">...</span>
              ) : bonusReel === 'RESPIN' ? (
                <img
                  src="/assets/game_parts/oj_bonus_respin.png"
                  alt="RESPIN"
                  className="w-full h-full object-cover"
                  draggable={false}
                />
              ) : (
                <span className="text-2xl font-black text-amber-300 drop-shadow">{bonusReel}</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Win Counter */}
      <div className="mx-10 mt-2 py-1 rounded-lg bg-[#3b071c] border-2 border-amber-400 text-center">
        <span className="text-xs font-bold text-amber-200 mr-2">{statusNote}</span>
        <span className="text-sm font-black tabular-nums text-white">{winAmount.toLocaleString('id-ID')}</span>
      </div>

      {/* Bottom Deck */}
      <div className="px-3 pt-2 pb-3 space-y-2">
        <div className="flex items-center justify-center gap-2">
          <button
            type="button"
            disabled={spinning || betIdx === 0}
            onClick={() => setBetIdx((i) => Math.max(0, i - 1))}
            className="w-7 h-7 rounded bg-red-700 border border-amber-300 flex items-center justify-center disabled:opacity-40 cursor-pointer"
          >
            <Minus className="w-4 h-4" />
          </button>
          <span className="px-5 py-0.5 rounded bg-black/60 border border-amber-400 text-xs font-black text-amber-300 tabular-nums">
            {bet}
          </span>
          <button
            type="button"
            disabled={spinning || betIdx === BET_STEPS.length - 1}
            onClick={() => setBetIdx((i) => Math.min(BET_STEPS.length - 1, i + 1))}
            className="w-7 h-7 rounded bg-red-700 border border-amber-300 flex items-center justify-center disabled:opacity-40 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 bg-black/55 border border-amber-400 rounded-full px-2.5 py-1">
            <span className="w-4 h-4 rounded-full bg-amber-400 text-slate-950 font-black text-[9px] flex items-center justify-center">
              S
            </span>
            <span className="text-xs font-bold tabular-nums text-amber-200">
              {balance.toLocaleString('id-ID')}
            </span>
          </div>

          <button
            type="button"
            disabled={spinning}
            onClick={() => runSpin(false)}
            className="w-14 h-14 rounded-full bg-gradient-to-b from-emerald-400 to-emerald-700 border-[3px] border-amber-300 shadow-lg flex items-center justify-center active:scale-95 disabled:opacity-55 cursor-pointer"
          >
            <RotateCw className={`w-7 h-7 text-amber-100 stroke-[2.8] ${spinning ? 'animate-spin' : ''}`} />
          </button>

          <div className="flex flex-col gap-1">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setTurbo((t) => !t);
              }}
              className={`px-3 py-1 rounded-md border text-[10px] font-black flex items-center gap-1 cursor-pointer ${
                turbo ? 'bg-amber-400 border-white text-slate-950' : 'bg-[#6b3b10] border-amber-300 text-amber-100'
              }`}
            >
              <Zap className="w-3 h-3 fill-current" /> Turbo
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                const next = !autoSpin;
                setAutoSpin(next);
                autoRef.current = next;
                if (next && !spinningRef.current) runSpin(false);
              }}
              className={`px-3 py-1 rounded-md border text-[10px] font-black flex items-center gap-1 cursor-pointer ${
                autoSpin ? 'bg-emerald-500 border-white text-slate-950' : 'bg-[#6b3b10] border-amber-300 text-amber-100'
              }`}
            >
              <RotateCw className="w-3 h-3" /> Auto
            </button>
          </div>
        </div>
      </div>

      {showHelp && (
        <div className="absolute inset-0 z-30 bg-black/85 p-4 flex items-center justify-center">
          <div className="rounded-xl border border-amber-400 bg-[#2b0536] p-4 space-y-2 text-xs">
            <div className="flex justify-between items-center">
              <strong className="text-amber-300">Original Joker · 3 Reel + Bonus Reel</strong>
              <button type="button" onClick={() => setShowHelp(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-slate-200">
              Sejajarkan 3 simbol di garis tengah merah (KKK x50, QQQ x25, JJJ x15, BAR). Bonus Reel kanan memicu 2x–10x
              atau RESPIN gratis otomatis!
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
