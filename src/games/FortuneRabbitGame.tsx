import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Plus, Minus, Menu, Zap, RotateCw, X } from 'lucide-react';
import { GameProps } from '../types/console';
import { soundEngine } from '../utils/sound';

type RabbitSym = 'WILD' | 'INGOT' | 'BAG' | 'COIN' | 'ROCKET' | 'CARROT';

const COL_ROWS = [3, 4, 3];
const BET_OPTIONS = [10, 30, 50, 100, 250];

const SYM_TABLE: { id: RabbitSym; w: number; mult3: number }[] = [
  { id: 'WILD', w: 7, mult3: 15 },
  { id: 'INGOT', w: 10, mult3: 8 },
  { id: 'BAG', w: 13, mult3: 5 },
  { id: 'COIN', w: 18, mult3: 3 },
  { id: 'ROCKET', w: 22, mult3: 2 },
  { id: 'CARROT', w: 26, mult3: 1.5 },
];

const RABBIT_IMG: Record<RabbitSym, string> = {
  CARROT: '/assets/game_parts/fr_sym_carrot.png',
  COIN: '/assets/game_parts/fr_sym_coin.png',
  INGOT: '/assets/game_parts/fr_sym_ingot.png',
  WILD: '/assets/game_parts/fr_sym_wild.png',
  ROCKET: '/assets/game_parts/fr_sym_rocket.png',
  BAG: '/assets/game_parts/fr_sym_bag.png',
};

const INITIAL_RABBIT: RabbitSym[][] = [
  ['ROCKET', 'WILD', 'COIN'],
  ['CARROT', 'COIN', 'INGOT', 'WILD'],
  ['CARROT', 'COIN', 'BAG'],
];

const RABBIT_LINES: [number, number, number][] = [
  [1, 1, 1],
  [0, 0, 0],
  [2, 3, 2],
  [0, 1, 0],
  [2, 2, 2],
  [0, 2, 0],
  [2, 1, 2],
  [1, 0, 1],
  [1, 3, 1],
  [0, 1, 2],
];

const pickRabbitSym = (): RabbitSym => {
  const sum = SYM_TABLE.reduce((s, x) => s + x.w, 0);
  let r = Math.random() * sum;
  for (const s of SYM_TABLE) {
    r -= s.w;
    if (r <= 0) return s.id;
  }
  return 'CARROT';
};

export const FortuneRabbitGame: React.FC<GameProps> = ({
  onScoreChange,
  onGameOver,
  onGameStart,
  balance,
  onBalanceChange,
  restartSignal,
}) => {
  const [betIdx, setBetIdx] = useState(1);
  const [board, setBoard] = useState<RabbitSym[][]>(INITIAL_RABBIT);
  const [spinning, setSpinning] = useState(false);
  const [fastMode, setFastMode] = useState(false);
  const [autoSpin, setAutoSpin] = useState(false);
  const [litCells, setLitCells] = useState<Set<string>>(new Set());
  const [statusMsg, setStatusMsg] = useState('Good luck');
  const [showInfo, setShowInfo] = useState(false);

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
      setLitCells(new Set());
      setStatusMsg('Good luck');
      setBoard(INITIAL_RABBIT);
    }
  }, [restartSignal, clearTimers]);

  const bet = BET_OPTIONS[betIdx];

  const handleSpin = useCallback(() => {
    if (spinningRef.current) return;
    if (balanceRef.current < bet) {
      setStatusMsg('Saldo koin tidak cukup!');
      setAutoSpin(false);
      return;
    }

    onGameStart();
    soundEngine.playSpinTick();
    const afterBet = balanceRef.current - bet;
    balanceRef.current = afterBet;
    onBalanceChange(afterBet, -bet, 'Taruhan Fortune Rabbit');

    spinningRef.current = true;
    setSpinning(true);
    setLitCells(new Set());
    setStatusMsg('Memutar...');

    const t1 = window.setTimeout(() => {
      const fortuneMode = Math.random() < 0.12;
      const next = fortuneMode
        ? COL_ROWS.map((rows) =>
            Array.from({ length: rows }, () =>
              Math.random() < 0.5 ? 'COIN' : Math.random() < 0.5 ? 'WILD' : 'INGOT'
            )
          )
        : COL_ROWS.map((rows) => Array.from({ length: rows }, () => pickRabbitSym()));

      setBoard(next);
      spinningRef.current = false;
      setSpinning(false);

      let totalWin = 0;
      const lit = new Set<string>();

      RABBIT_LINES.forEach(([r0, r1, r2]) => {
        const lineSyms: RabbitSym[] = [next[0][r0], next[1][r1], next[2][r2]];
        const nonWild = lineSyms.find((s) => s !== 'WILD');
        const target = nonWild ?? 'WILD';
        if (lineSyms.every((s) => s === target || s === 'WILD')) {
          const def = SYM_TABLE.find((x) => x.id === target)!;
          totalWin += Math.round(bet * def.mult3 * (fortuneMode ? 1.5 : 1));
          lit.add(`0-${r0}`);
          lit.add(`1-${r1}`);
          lit.add(`2-${r2}`);
        }
      });

      let coinsCount = 0;
      next.forEach((col, c) =>
        col.forEach((s, r) => {
          if (s === 'COIN') coinsCount++;
          if (fortuneMode && (s === 'COIN' || s === 'WILD')) lit.add(`${c}-${r}`);
        })
      );
      if (coinsCount >= 5) totalWin += bet * 2;

      setLitCells(lit);
      if (totalWin > 0) {
        const nextBal = balanceRef.current + totalWin;
        balanceRef.current = nextBal;
        onBalanceChange(nextBal, totalWin, 'Kemenangan Fortune Rabbit');
        onScoreChange(totalWin);
        onGameOver(totalWin, totalWin);
        soundEngine.playWin();
        setStatusMsg(
          fortuneMode
            ? `FORTUNE RABBIT! +${totalWin.toLocaleString('id-ID')}`
            : `MENANG +${totalWin.toLocaleString('id-ID')} Koin!`
        );
      } else {
        onGameOver(0, 0);
        setStatusMsg('Good luck');
      }

      if (autoRef.current && balanceRef.current >= bet) {
        const t2 = window.setTimeout(() => {
          if (autoRef.current) handleSpin();
        }, fastMode ? 320 : 620);
        timersRef.current.push(t2);
      }
    }, fastMode ? 330 : 680);
    timersRef.current.push(t1);
  }, [bet, fastMode, onBalanceChange, onGameOver, onGameStart, onScoreChange]);

  return (
    <div className="relative w-full max-w-[420px] mx-auto rounded-2xl overflow-hidden border-2 border-amber-400/60 bg-[#2a154d] text-white shadow-2xl select-none">
      {/* Real Fortune Rabbit Header Art + Overlaid Live Balance & Controls */}
      <div className="relative w-full">
        <img
          src="/assets/game_parts/fr_header_rabbit.jpg"
          alt="Fortune Rabbit"
          className="w-full h-auto block"
          draggable={false}
        />
        {/* Live Coin Balance over maroon header plaque */}
        <div className="absolute top-1.5 left-1/2 -translate-x-1/2 flex items-center gap-1.5 bg-[#4d0918] border border-amber-400 rounded px-2.5 py-0.5 shadow">
          <span className="w-3.5 h-3.5 rounded-full bg-amber-400 text-slate-950 font-black text-[8px] flex items-center justify-center">
            ★
          </span>
          <span className="text-[11px] font-black tabular-nums text-white">{balance.toLocaleString('id-ID')}</span>
          <span className="text-emerald-400 font-black text-xs leading-none">+</span>
        </div>
        <button
          type="button"
          onClick={() => setShowInfo((v) => !v)}
          className="absolute top-1.5 right-2 w-7 h-7 rounded bg-amber-400 text-slate-950 flex items-center justify-center shadow cursor-pointer"
        >
          <Menu className="w-4 h-4" />
        </button>
      </div>

      {/* 3-4-3 Pagoda Reels with Neon Violet Payline Strips */}
      <div className="relative px-2 -mt-3 pb-1 flex items-stretch gap-1 bg-gradient-to-b from-[#2f2373] to-[#63143c]">
        <div className="w-5 rounded-lg bg-purple-950/90 border border-fuchsia-400/70 flex flex-col items-center justify-around py-2 text-[9px] font-bold text-fuchsia-200">
          {['2', '3', '1', '6', '7', '4', '5', '10', '8', '9'].map((n) => (
            <span key={`l-${n}`}>{n}</span>
          ))}
        </div>

        <div className="flex-1 grid grid-cols-3 gap-1 items-center">
          {board.map((col, cIdx) => (
            <div
              key={cIdx}
              className="flex flex-col gap-1 p-1 rounded-lg bg-[#19285e] border-2 border-amber-400 shadow-inner"
            >
              {col.map((sym, rIdx) => {
                const lit = litCells.has(`${cIdx}-${rIdx}`);
                return (
                  <div
                    key={`${cIdx}-${rIdx}`}
                    className={`h-16 sm:h-18 rounded-md overflow-hidden bg-[#18275c] transition-all ${
                      spinning ? 'opacity-55 animate-pulse' : 'opacity-100'
                    } ${lit ? 'ring-2 ring-amber-300 shadow-[0_0_14px_rgba(251,191,36,0.9)] scale-[1.04]' : ''}`}
                  >
                    <img src={RABBIT_IMG[sym]} alt={sym} className="w-full h-full object-contain" draggable={false} />
                  </div>
                );
              })}
            </div>
          ))}
        </div>

        <div className="w-5 rounded-lg bg-purple-950/90 border border-fuchsia-400/70 flex flex-col items-center justify-around py-2 text-[9px] font-bold text-fuchsia-200">
          {['2', '4', '1', '6', '8', '3', '5', '10', '7', '9'].map((n) => (
            <span key={`r-${n}`}>{n}</span>
          ))}
        </div>
      </div>

      {/* Bottom Red-Gold Control Deck matching screenshot */}
      <div className="bg-gradient-to-b from-[#9e1435] to-[#6c0920] border-t-2 border-amber-400 px-3 py-2 space-y-1.5">
        <div className="mx-12 py-0.5 rounded bg-purple-900/70 border border-fuchsia-400/50 text-center">
          <span className="text-[11px] font-bold text-amber-200">{statusMsg}</span>
        </div>

        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              const next = !autoSpin;
              setAutoSpin(next);
              autoRef.current = next;
              if (next && !spinningRef.current) handleSpin();
            }}
            className={`w-11 h-11 rounded-full border-[3px] flex items-center justify-center cursor-pointer ${
              autoSpin ? 'bg-emerald-400 border-white text-slate-950' : 'bg-emerald-600 border-amber-200 text-white'
            }`}
          >
            <RotateCw className={`w-5 h-5 ${autoSpin ? 'animate-spin' : ''}`} />
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={spinning || betIdx === 0}
              onClick={() => setBetIdx((i) => Math.max(0, i - 1))}
              className="w-7 h-7 rounded bg-amber-400 text-slate-950 flex items-center justify-center font-black disabled:opacity-40 cursor-pointer"
            >
              <Minus className="w-4 h-4 stroke-[3]" />
            </button>

            <div className="px-3 py-0.5 rounded bg-black border border-amber-400/70 text-center min-w-[70px]">
              <div className="text-[8px] font-bold text-amber-300 leading-none">BET</div>
              <div className="text-xs font-black text-white tabular-nums">{bet}</div>
            </div>

            <button
              type="button"
              disabled={spinning || betIdx === BET_OPTIONS.length - 1}
              onClick={() => setBetIdx((i) => Math.min(BET_OPTIONS.length - 1, i + 1))}
              className="w-7 h-7 rounded bg-amber-400 text-slate-950 flex items-center justify-center font-black disabled:opacity-40 cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setFastMode((f) => !f);
              }}
              className={`px-2 py-1 rounded border text-[10px] font-black flex flex-col items-center leading-none cursor-pointer ${
                fastMode ? 'bg-amber-300 border-white text-slate-950' : 'bg-amber-500 border-amber-200 text-slate-950'
              }`}
            >
              <Zap className="w-3 h-3 fill-current" />
              <span>{fastMode ? '2.0x' : '1.0x'}</span>
            </button>
          </div>

          <button
            type="button"
            disabled={spinning}
            onClick={handleSpin}
            className="w-14 h-14 rounded-full bg-gradient-to-b from-emerald-400 to-emerald-700 border-[3px] border-amber-200 shadow-lg flex items-center justify-center text-xs font-black text-white active:scale-95 disabled:opacity-55 cursor-pointer"
          >
            SPIN
          </button>
        </div>
      </div>

      {showInfo && (
        <div className="absolute inset-0 z-30 bg-black/85 p-4 flex items-center justify-center">
          <div className="rounded-xl border border-amber-400 bg-[#4a183b] p-4 space-y-2 text-xs">
            <div className="flex justify-between items-center">
              <strong className="text-amber-300">Fortune Rabbit · 10 Paylines</strong>
              <button type="button" onClick={() => setShowInfo(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-amber-100/90">
              Susun 3 simbol pada 10 garis pembayaran grid 3-4-3. Kelinci WILD menggantikan semua simbol. Kumpulkan 5+ Koin
              untuk bonus instan!
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
