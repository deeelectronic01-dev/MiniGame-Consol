import React, { useState, useEffect, useRef } from 'react';
import { Coins, Sparkles, Heart, Play } from 'lucide-react';
import { GameProps } from '../types/console';
import { soundEngine } from '../utils/sound';

interface PrincessCell {
  uid: number;
  symId: string;
  multVal?: number;
  winning?: boolean;
}

const SYMBOLS = [
  { id: 'sun', emoji: '🌞', weight: 6, basePay: 3.6 },
  { id: 'heart', emoji: '💖', weight: 8, basePay: 2.3 },
  { id: 'moon', emoji: '🌙', weight: 10, basePay: 1.7 },
  { id: 'star', emoji: '⭐', weight: 12, basePay: 1.3 },
  { id: 'ruby', emoji: '❤️', weight: 16, basePay: 0.9 },
  { id: 'sapphire', emoji: '💙', weight: 17, basePay: 0.7 },
  { id: 'emerald', emoji: '💚', weight: 18, basePay: 0.55 },
  { id: 'yellowgem', emoji: '💛', weight: 18, basePay: 0.45 },
  { id: 'scatter', emoji: '👸', weight: 4, basePay: 0 },
];

const MULT_POOL = [2, 3, 4, 5, 8, 12, 20, 50, 100];
const BETS = [20, 50, 100, 250];
const ROWS = 5;
const COLS = 6;

let pUid = 1;

const pickPrincessCell = (allowMult: boolean): PrincessCell => {
  if (allowMult && Math.random() < 0.06) {
    const m = MULT_POOL[Math.floor(Math.random() * (Math.random() < 0.72 ? 5 : MULT_POOL.length))];
    return { uid: pUid++, symId: 'wingheart', multVal: m };
  }
  const totalW = SYMBOLS.reduce((a, b) => a + b.weight, 0);
  let r = Math.random() * totalW;
  for (const s of SYMBOLS) {
    r -= s.weight;
    if (r <= 0) return { uid: pUid++, symId: s.id };
  }
  return { uid: pUid++, symId: 'heart' };
};

const makeGrid = (): PrincessCell[][] =>
  Array.from({ length: COLS }, () => Array.from({ length: ROWS }, () => pickPrincessCell(false)));

export const StarlightPrincess: React.FC<GameProps> = ({
  balance,
  onBalanceChange,
  onScoreChange,
  onGameStart,
  onGameOver,
  restartSignal,
}) => {
  const [grid, setGrid] = useState<PrincessCell[][]>(makeGrid);
  const [bet, setBet] = useState(50);
  const [isSpinning, setIsSpinning] = useState(false);
  const [freeSpins, setFreeSpins] = useState(0);
  const [globalMult, setGlobalMult] = useState(0);
  const [lastWin, setLastWin] = useState(0);
  const [statusMsg, setStatusMsg] = useState('Kumpulkan 8+ permata langit & Sayap Hati Pengali sang Putri!');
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
      setGlobalMult(0);
      setLastWin(0);
      setGrid(makeGrid());
      setStatusMsg('Istana Langit direset. Tekan Putar untuk memulai sihir!');
    }
  }, [restartSignal]);

  const sleep = (ms: number) => new Promise((res) => window.setTimeout(res, ms));

  const spin = async () => {
    if (isSpinning) return;
    const isFree = freeSpins > 0;
    if (!isFree && balanceRef.current < bet) {
      soundEngine.playHit();
      setStatusMsg('Koin tidak cukup!');
      return;
    }

    if (!isFree) {
      const nb = balanceRef.current - bet;
      balanceRef.current = nb;
      onBalanceChange(nb, -bet, 'Princes (Starlight Princess) Putaran');
      setGlobalMult(0);
    } else {
      setFreeSpins((f) => Math.max(0, f - 1));
    }

    onGameStart();
    setIsSpinning(true);
    setLastWin(0);
    soundEngine.playSpinTick();
    setStatusMsg(isFree ? `STARLIGHT FREE SPIN! Akumulasi pengali: ${Math.max(1, globalMult)}x` : 'Tongkat bintang putri berputar...');

    let currentGrid: PrincessCell[][] = Array.from({ length: COLS }, () =>
      Array.from({ length: ROWS }, () => pickPrincessCell(true))
    );
    setGrid(currentGrid);
    await sleep(340);
    if (!mountedRef.current) return;

    let baseWin = 0;
    let orbSum = 0;
    let step = 0;

    while (step < 8) {
      const counts: Record<string, number> = {};
      let scatters = 0;
      for (let c = 0; c < COLS; c++) {
        for (let r = 0; r < ROWS; r++) {
          const cell = currentGrid[c][r];
          if (cell.symId === 'scatter') scatters += 1;
          else if (cell.symId !== 'wingheart') counts[cell.symId] = (counts[cell.symId] || 0) + 1;
        }
      }
      const winSet = new Set(Object.keys(counts).filter((id) => counts[id] >= 8));

      if (step === 0 && scatters >= 4) {
        setFreeSpins((f) => f + 8);
        soundEngine.playJackpot();
        setStatusMsg('4+ PUTRI SCATTER! +8 Starlight Free Spins aktif!');
      }

      if (winSet.size === 0) break;

      step += 1;
      let stepPay = 0;
      winSet.forEach((id) => {
        const meta = SYMBOLS.find((s) => s.id === id);
        if (meta) {
          stepPay += Math.round(bet * meta.basePay * (1 + (counts[id] - 8) * 0.25));
        }
      });
      baseWin += stepPay;

      setGrid(
        currentGrid.map((col) =>
          col.map((cell) => ({ ...cell, winning: winSet.has(cell.symId) }))
        )
      );
      soundEngine.playPop();
      setStatusMsg(`Tumble Langit #${step} (+${stepPay.toLocaleString('id-ID')})...`);
      await sleep(400);
      if (!mountedRef.current) return;

      currentGrid = currentGrid.map((col) => {
        const keep = col.filter((cell) => !winSet.has(cell.symId));
        const add = Array.from({ length: ROWS - keep.length }, () => pickPrincessCell(true));
        return [...add, ...keep];
      });
      setGrid(currentGrid);
      await sleep(270);
      if (!mountedRef.current) return;
    }

    for (let c = 0; c < COLS; c++) {
      for (let r = 0; r < ROWS; r++) {
        const cell = currentGrid[c][r];
        if (cell.symId === 'wingheart' && cell.multVal) orbSum += cell.multVal;
      }
    }

    if (baseWin > 0) {
      let mult = 1;
      if (isFree) {
        const nextG = globalMult + orbSum;
        setGlobalMult(nextG);
        mult = Math.max(1, nextG);
      } else {
        mult = Math.max(1, orbSum);
      }
      const payout = baseWin * mult;
      const nb = balanceRef.current + payout;
      balanceRef.current = nb;
      onBalanceChange(nb, payout, `Starlight Princess Menang (${mult}x)`);
      const ns = sessionScore + payout;
      setSessionScore(ns);
      onScoreChange(ns);
      setLastWin(payout);
      if (mult >= 10 || payout >= bet * 15) soundEngine.playJackpot();
      else soundEngine.playWin();
      setStatusMsg(`SIHIR PUTRI ${mult}X! Menang +${payout.toLocaleString('id-ID')} koin!`);
      onGameOver(ns, payout);
    } else {
      setStatusMsg('Belum ada kombinasi 8+ permata. Tekan Putar!');
    }

    setIsSpinning(false);
  };

  return (
    <div className="w-full max-w-2xl rounded-2xl border border-pink-400/35 bg-gradient-to-b from-[#3B1B54] via-[#281340] to-[#170A29] p-3.5 sm:p-5 shadow-2xl space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-pink-300/20">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-pink-400 to-violet-500 flex items-center justify-center text-xl shadow-lg">
            👸
          </div>
          <div>
            <h3 className="text-base font-extrabold text-pink-200 tracking-tight">PRINCES (STARLIGHT)</h3>
            <p className="text-[11px] text-purple-200/80">6×5 Istana Awan · Sayap Hati Pengali hingga 100x</p>
          </div>
        </div>
        <div className="flex items-center gap-2 tabular-nums">
          {freeSpins > 0 && (
            <span className="px-2.5 py-1 rounded-lg bg-pink-500/25 border border-pink-300 text-pink-100 text-xs font-extrabold">
              Free Spin: {freeSpins} {globalMult > 0 ? `(${globalMult}x)` : ''}
            </span>
          )}
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/40 border border-amber-300/30 text-amber-300 text-xs font-bold">
            <Coins className="w-3.5 h-3.5" /> {balance.toLocaleString('id-ID')}
          </span>
        </div>
      </div>

      <div className="rounded-xl border-2 border-pink-300/40 bg-[#1B0D33]/90 p-2 sm:p-3 shadow-inner">
        <div className="grid grid-cols-6 gap-1.5 sm:gap-2">
          {Array.from({ length: ROWS }).map((_, rIdx) =>
            Array.from({ length: COLS }).map((__, cIdx) => {
              const cell = grid[cIdx][rIdx];
              const isWing = cell.symId === 'wingheart';
              const meta = SYMBOLS.find((s) => s.id === cell.symId);
              return (
                <div
                  key={`${cIdx}-${rIdx}-${cell.uid}`}
                  className={`aspect-square rounded-lg border flex flex-col items-center justify-center transition-all duration-200 select-none ${
                    cell.winning
                      ? 'border-amber-300 bg-pink-500/35 scale-105 shadow-lg shadow-pink-400/30'
                      : isWing
                        ? 'border-pink-300 bg-gradient-to-br from-pink-500/45 to-amber-500/45 shadow-md'
                        : 'border-pink-200/15 bg-gradient-to-b from-[#331B54]/80 to-[#22103A]/90'
                  }`}
                >
                  {isWing ? (
                    <>
                      <Heart className="w-4 h-4 text-pink-200 fill-pink-400" />
                      <span className="text-[11px] font-black text-amber-200 tabular-nums">{cell.multVal}x</span>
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
                bet === b
                  ? 'bg-pink-400 text-slate-950 border-white'
                  : 'bg-black/30 text-pink-200 border-pink-300/25'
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
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-pink-400 via-fuchsia-400 to-amber-300 hover:brightness-110 disabled:opacity-50 text-slate-950 font-extrabold text-xs shadow-lg cursor-pointer whitespace-nowrap shrink-0 ml-auto"
        >
          <Play className="w-4 h-4 fill-current" />
          {isSpinning ? 'Menyulap...' : freeSpins > 0 ? `Free Spin (${freeSpins})` : `Putar (${bet})`}
        </button>
      </div>
    </div>
  );
};
