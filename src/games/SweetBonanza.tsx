import React, { useState, useEffect, useRef } from 'react';
import { Coins, Sparkles, Bomb, Play } from 'lucide-react';
import { GameProps } from '../types/console';
import { soundEngine } from '../utils/sound';

interface CandyCell {
  uid: number;
  symId: string;
  multVal?: number;
  winning?: boolean;
}

const CANDIES = [
  { id: 'heartcandy', emoji: '❤️', weight: 6, basePay: 3.4 },
  { id: 'purplecandy', emoji: '🟣', weight: 8, basePay: 2.2 },
  { id: 'greencandy', emoji: '🟢', weight: 10, basePay: 1.6 },
  { id: 'bluecandy', emoji: '🔷', weight: 12, basePay: 1.2 },
  { id: 'apple', emoji: '🍎', weight: 15, basePay: 0.9 },
  { id: 'plum', emoji: '🍑', weight: 16, basePay: 0.7 },
  { id: 'watermelon', emoji: '🍉', weight: 17, basePay: 0.55 },
  { id: 'grapes', emoji: '🍇', weight: 18, basePay: 0.45 },
  { id: 'banana', emoji: '🍌', weight: 19, basePay: 0.35 },
  { id: 'lollipop', emoji: '🍭', weight: 4, basePay: 0 },
];

const BOMB_POOL = [2, 3, 5, 8, 10, 15, 25, 50, 100];
const BETS = [20, 50, 100, 250];
const ROWS = 5;
const COLS = 6;

let sbUid = 1;

const spawnCandy = (allowBomb: boolean): CandyCell => {
  if (allowBomb && Math.random() < 0.06) {
    const m = BOMB_POOL[Math.floor(Math.random() * (Math.random() < 0.72 ? 5 : BOMB_POOL.length))];
    return { uid: sbUid++, symId: 'bomb', multVal: m };
  }
  const totalW = CANDIES.reduce((a, b) => a + b.weight, 0);
  let r = Math.random() * totalW;
  for (const c of CANDIES) {
    r -= c.weight;
    if (r <= 0) return { uid: sbUid++, symId: c.id };
  }
  return { uid: sbUid++, symId: 'watermelon' };
};

const makeGrid = (): CandyCell[][] =>
  Array.from({ length: COLS }, () => Array.from({ length: ROWS }, () => spawnCandy(false)));

export const SweetBonanza: React.FC<GameProps> = ({
  balance,
  onBalanceChange,
  onScoreChange,
  onGameStart,
  onGameOver,
  restartSignal,
}) => {
  const [grid, setGrid] = useState<CandyCell[][]>(makeGrid);
  const [bet, setBet] = useState(50);
  const [isSpinning, setIsSpinning] = useState(false);
  const [freeSpins, setFreeSpins] = useState(0);
  const [lastWin, setLastWin] = useState(0);
  const [statusMsg, setStatusMsg] = useState('Cocokkan 8+ permen/buah & ledakkan Bom Gula Pelangi hingga 100x!');
  const [sessionScore, setSessionScore] = useState(0);

  const balanceRef = useRef(balance);
  const mountedRef = useRef(true);

  useEffect(() => {
    balanceRef.current = balance;
  }, [balance]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (restartSignal > 0) {
      setIsSpinning(false);
      setFreeSpins(0);
      setLastWin(0);
      setGrid(makeGrid());
      setStatusMsg('Negeri Permen direset. Tekan Putar!');
    }
  }, [restartSignal]);

  const sleep = (ms: number) => new Promise((res) => window.setTimeout(res, ms));

  const spin = async () => {
    if (isSpinning) return;
    const isFree = freeSpins > 0;
    if (!isFree && balanceRef.current < bet) {
      soundEngine.playHit();
      setStatusMsg('Saldo koin tidak cukup!');
      return;
    }

    if (!isFree) {
      const nb = balanceRef.current - bet;
      balanceRef.current = nb;
      onBalanceChange(nb, -bet, 'Sweet Bonanza Putaran');
    } else {
      setFreeSpins((f) => Math.max(0, f - 1));
    }

    onGameStart();
    setIsSpinning(true);
    setLastWin(0);
    soundEngine.playSpinTick();

    let current = Array.from({ length: COLS }, () =>
      Array.from({ length: ROWS }, () => spawnCandy(isFree || Math.random() < 0.45))
    );
    setGrid(current);
    await sleep(340);
    if (!mountedRef.current) return;

    let baseWin = 0;
    let step = 0;

    while (step < 8) {
      const counts: Record<string, number> = {};
      let lollipops = 0;
      for (let c = 0; c < COLS; c++) {
        for (let r = 0; r < ROWS; r++) {
          const cell = current[c][r];
          if (cell.symId === 'lollipop') lollipops += 1;
          else if (cell.symId !== 'bomb') counts[cell.symId] = (counts[cell.symId] || 0) + 1;
        }
      }

      if (step === 0 && lollipops >= 4) {
        setFreeSpins((f) => f + 10);
        soundEngine.playJackpot();
        setStatusMsg('4+ LOLLIPOP SCATTER! +10 Sweet Free Spins dengan Bom Gula aktif!');
      }

      const winSet = new Set(Object.keys(counts).filter((id) => counts[id] >= 8));
      if (winSet.size === 0) break;

      step += 1;
      let stepPay = 0;
      winSet.forEach((id) => {
        const meta = CANDIES.find((c) => c.id === id);
        if (meta) {
          stepPay += Math.round(bet * meta.basePay * (1 + (counts[id] - 8) * 0.24));
        }
      });
      baseWin += stepPay;

      setGrid(
        current.map((col) =>
          col.map((cell) => ({ ...cell, winning: winSet.has(cell.symId) }))
        )
      );
      soundEngine.playPop();
      setStatusMsg(`Tumble Manis #${step} (+${stepPay.toLocaleString('id-ID')})...`);
      await sleep(400);
      if (!mountedRef.current) return;

      current = current.map((col) => {
        const keep = col.filter((cell) => !winSet.has(cell.symId));
        const add = Array.from({ length: ROWS - keep.length }, () => spawnCandy(isFree || Math.random() < 0.5));
        return [...add, ...keep];
      });
      setGrid(current);
      await sleep(270);
      if (!mountedRef.current) return;
    }

    let bombTotal = 0;
    current.flat().forEach((cell) => {
      if (cell.symId === 'bomb' && cell.multVal) bombTotal += cell.multVal;
    });

    if (baseWin > 0) {
      const mult = Math.max(1, bombTotal);
      const payout = baseWin * mult;
      const nb = balanceRef.current + payout;
      balanceRef.current = nb;
      onBalanceChange(nb, payout, `Sweet Bonanza Menang (${mult}x)`);
      const ns = sessionScore + payout;
      setSessionScore(ns);
      onScoreChange(ns);
      setLastWin(payout);
      if (mult >= 10 || payout >= bet * 15) soundEngine.playJackpot();
      else soundEngine.playWin();
      setStatusMsg(
        mult > 1
          ? `BOM GULA ${mult}X! Menang manis +${payout.toLocaleString('id-ID')} koin!`
          : `Sweet Win! +${payout.toLocaleString('id-ID')} koin!`
      );
      onGameOver(ns, payout);
    } else {
      setStatusMsg('Belum ada 8+ buah atau permen cocok. Putar lagi!');
    }

    setIsSpinning(false);
  };

  return (
    <div className="w-full max-w-2xl rounded-2xl border border-pink-300/35 bg-gradient-to-b from-[#4C1D4B] via-[#34143B] to-[#1D0B24] p-3.5 sm:p-5 shadow-2xl space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-pink-300/20">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-pink-400 to-sky-400 flex items-center justify-center text-xl shadow-lg">
            🍭
          </div>
          <div>
            <h3 className="text-base font-extrabold text-pink-200 tracking-tight">SWEET BONANZA</h3>
            <p className="text-[11px] text-pink-100/80">6×5 Candyland Tumble · Bom Gula Pelangi hingga 100x</p>
          </div>
        </div>
        <div className="flex items-center gap-2 tabular-nums">
          {freeSpins > 0 && (
            <span className="px-2.5 py-1 rounded-lg bg-pink-500/25 border border-pink-300 text-pink-100 text-xs font-extrabold">
              Free Spin: {freeSpins}
            </span>
          )}
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/40 border border-amber-300/30 text-amber-300 text-xs font-bold">
            <Coins className="w-3.5 h-3.5" /> {balance.toLocaleString('id-ID')}
          </span>
        </div>
      </div>

      <div className="rounded-xl border-2 border-pink-300/40 bg-[#27102E]/95 p-2 sm:p-3 shadow-inner">
        <div className="grid grid-cols-6 gap-1.5 sm:gap-2">
          {Array.from({ length: ROWS }).map((_, rIdx) =>
            Array.from({ length: COLS }).map((__, cIdx) => {
              const cell = grid[cIdx][rIdx];
              const isBomb = cell.symId === 'bomb';
              const meta = CANDIES.find((c) => c.id === cell.symId);
              return (
                <div
                  key={`${cIdx}-${rIdx}-${cell.uid}`}
                  className={`aspect-square rounded-lg border flex flex-col items-center justify-center transition-all select-none ${
                    cell.winning
                      ? 'border-amber-300 bg-pink-400/35 scale-105 shadow-lg'
                      : isBomb
                        ? 'border-amber-300 bg-gradient-to-br from-fuchsia-500/50 via-amber-400/40 to-cyan-500/40'
                        : 'border-pink-200/15 bg-gradient-to-b from-[#451E52]/80 to-[#2F133A]/90'
                  }`}
                >
                  {isBomb ? (
                    <>
                      <Bomb className="w-4 h-4 text-amber-200" />
                      <span className="text-[11px] font-black text-white tabular-nums">{cell.multVal}x</span>
                    </>
                  ) : (
                    <span className="text-xl sm:text-2xl leading-none">{meta?.emoji}</span>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-black/35 border border-pink-300/20 px-3 py-2 text-xs">
        <span className="text-pink-100 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          {statusMsg}
        </span>
        {lastWin > 0 && <span className="font-black text-emerald-300 tabular-nums">+{lastWin.toLocaleString('id-ID')}</span>}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-pink-200/75 mr-1">Taruhan:</span>
          {BETS.map((b) => (
            <button
              key={b}
              type="button"
              disabled={isSpinning || freeSpins > 0}
              onClick={() => {
                soundEngine.playClick();
                setBet(b);
              }}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold tabular-nums border cursor-pointer disabled:opacity-50 ${
                bet === b ? 'bg-pink-400 text-slate-950 border-white' : 'bg-black/30 text-pink-200 border-pink-300/25'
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
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-pink-400 via-rose-400 to-amber-300 hover:brightness-110 disabled:opacity-50 text-slate-950 font-extrabold text-xs shadow-lg cursor-pointer whitespace-nowrap shrink-0 ml-auto"
        >
          <Play className="w-4 h-4 fill-current" />
          {isSpinning ? 'Mengocok Permen...' : freeSpins > 0 ? `Free Spin (${freeSpins})` : `Putar (${bet})`}
        </button>
      </div>
    </div>
  );
};
