import React, { useState, useEffect, useRef } from 'react';
import { Coins, Sparkles, Play } from 'lucide-react';
import { GameProps } from '../types/console';
import { soundEngine } from '../utils/sound';

interface NekoTile {
  uid: number;
  symId: string;
  winning?: boolean;
}

const SYMBOLS = [
  { id: 'neko', label: 'Kucing Emas', emoji: '🐱', weight: 8, pay3: 1.8 },
  { id: 'drum', label: 'Taiko', emoji: '🥁', weight: 10, pay3: 1.3 },
  { id: 'lantern', label: 'Lampion', emoji: '🏮', weight: 12, pay3: 1.0 },
  { id: 'fan', label: 'Kipas', emoji: '🪭', weight: 14, pay3: 0.75 },
  { id: 'sushi', label: 'Sushi', emoji: '🍣', weight: 16, pay3: 0.6 },
  { id: 'rice', label: 'Onigiri', emoji: '🍙', weight: 18, pay3: 0.45 },
  { id: 'wild', label: 'Wild', emoji: '⛩️', weight: 5, pay3: 0 },
  { id: 'scatter', label: 'Scatter', emoji: '🪙', weight: 4, pay3: 0 },
];

const COLS = 5;
const ROWS = 4;
const BETS = [20, 50, 100, 250];
let nekoUid = 1;

const spawnNeko = (): NekoTile => {
  const totalW = SYMBOLS.reduce((a, b) => a + b.weight, 0);
  let r = Math.random() * totalW;
  for (const s of SYMBOLS) {
    r -= s.weight;
    if (r <= 0) return { uid: nekoUid++, symId: s.id };
  }
  return { uid: nekoUid++, symId: 'sushi' };
};

const makeGrid = (): NekoTile[][] =>
  Array.from({ length: COLS }, () => Array.from({ length: ROWS }, () => spawnNeko()));

export const LuckyNeko: React.FC<GameProps> = ({
  balance,
  onBalanceChange,
  onScoreChange,
  onGameStart,
  onGameOver,
  restartSignal,
}) => {
  const [grid, setGrid] = useState<NekoTile[][]>(makeGrid);
  const [bet, setBet] = useState(50);
  const [isSpinning, setIsSpinning] = useState(false);
  const [catMult, setCatMult] = useState(1);
  const [freeSpins, setFreeSpins] = useState(0);
  const [lastWin, setLastWin] = useState(0);
  const [statusMsg, setStatusMsg] = useState('Setiap simbol Kucing Emas 🐱 yang muncul menambah +2x pengali putaran!');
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
      setCatMult(1);
      setFreeSpins(0);
      setLastWin(0);
      setGrid(makeGrid());
      setStatusMsg('Kuil Lucky Neko direset. Tekan Putar!');
    }
  }, [restartSignal]);

  const sleep = (ms: number) => new Promise((res) => window.setTimeout(res, ms));

  const evaluateWays = (board: NekoTile[][]) => {
    const winPos = new Set<string>();
    let baseWin = 0;

    for (const def of SYMBOLS) {
      if (def.id === 'wild' || def.id === 'scatter') continue;
      let matchReels = 0;
      let ways = 1;
      const coords: string[] = [];

      for (let c = 0; c < COLS; c++) {
        const hits: string[] = [];
        for (let r = 0; r < ROWS; r++) {
          const cell = board[c][r];
          if (cell.symId === def.id || cell.symId === 'wild') {
            hits.push(`${c}:${r}`);
          }
        }
        if (hits.length > 0) {
          matchReels += 1;
          ways *= hits.length;
          coords.push(...hits);
        } else {
          break;
        }
      }

      if (matchReels >= 3) {
        const factor = matchReels === 3 ? 1 : matchReels === 4 ? 2.4 : 5;
        baseWin += Math.round(bet * def.pay3 * factor * Math.min(ways, 8));
        coords.forEach((k) => winPos.add(k));
      }
    }

    return { winPos, baseWin };
  };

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
      onBalanceChange(nb, -bet, 'Lucky Neko Putaran');
      setCatMult(1);
    } else {
      setFreeSpins((f) => Math.max(0, f - 1));
    }

    onGameStart();
    setIsSpinning(true);
    setLastWin(0);
    soundEngine.playSpinTick();

    let current = makeGrid();
    setGrid(current);
    await sleep(340);
    if (!mountedRef.current) return;

    const initialCats = current.flat().filter((t) => t.symId === 'neko').length;
    let activeCatMult = (isFree ? catMult : 1) + initialCats * 2;
    if (initialCats === 0 && !isFree) activeCatMult = 1;
    setCatMult(activeCatMult);

    const scatters = current.flat().filter((t) => t.symId === 'scatter').length;
    if (scatters >= 3) {
      setFreeSpins((f) => f + 8);
      soundEngine.playJackpot();
      setStatusMsg('3+ KOIN SCATTER! +8 Free Spins Kuil Neko!');
    }

    let totalWin = 0;
    let step = 0;

    while (step < 6) {
      const { winPos, baseWin } = evaluateWays(current);
      if (winPos.size === 0) break;

      const stepWin = baseWin * activeCatMult;
      totalWin += stepWin;

      setGrid(
        current.map((col, c) =>
          col.map((t, r) => ({ ...t, winning: winPos.has(`${c}:${r}`) }))
        )
      );
      soundEngine.playPop();
      setStatusMsg(`Menang Neko ×${activeCatMult} (+${stepWin.toLocaleString('id-ID')})!`);
      await sleep(400);
      if (!mountedRef.current) return;

      let newCats = 0;
      current = current.map((col, c) => {
        const kept = col.filter((_, r) => !winPos.has(`${c}:${r}`)).map((t) => ({ ...t, winning: false }));
        const fresh = Array.from({ length: ROWS - kept.length }, () => {
          const nt = spawnNeko();
          if (nt.symId === 'neko') newCats += 1;
          return nt;
        });
        return [...fresh, ...kept];
      });
      if (newCats > 0) {
        activeCatMult += newCats * 2;
        setCatMult(activeCatMult);
      }
      setGrid(current);
      step += 1;
      await sleep(280);
      if (!mountedRef.current) return;
    }

    if (totalWin > 0) {
      const nb = balanceRef.current + totalWin;
      balanceRef.current = nb;
      onBalanceChange(nb, totalWin, `Lucky Neko Menang (${activeCatMult}x)`);
      const ns = sessionScore + totalWin;
      setSessionScore(ns);
      onScoreChange(ns);
      setLastWin(totalWin);
      if (totalWin >= bet * 10) soundEngine.playJackpot();
      else soundEngine.playWin();
      setStatusMsg(`Kucing Keberuntungan ×${activeCatMult}! +${totalWin.toLocaleString('id-ID')} koin!`);
      onGameOver(ns, totalWin);
    } else {
      setStatusMsg(`Pengali Kucing mencapai ×${activeCatMult}, belum ada kombinasi 3+ gulungan.`);
    }

    setIsSpinning(false);
  };

  return (
    <div className="w-full max-w-2xl rounded-2xl border border-amber-400/35 bg-gradient-to-b from-[#4B1418] via-[#320C11] to-[#1D070A] p-3.5 sm:p-5 shadow-2xl space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-amber-300/20">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-300 to-red-500 flex items-center justify-center text-xl shadow-lg">
            🐱
          </div>
          <div>
            <h3 className="text-base font-extrabold text-amber-300 tracking-tight">LUCKY NEKO</h3>
            <p className="text-[11px] text-amber-100/75">Kuil Maneki-Neko · Setiap Kucing Emas +2x Pengali</p>
          </div>
        </div>

        <div className="flex items-center gap-2 tabular-nums">
          <span className="px-2.5 py-1 rounded-lg bg-rose-500/25 border border-amber-300/40 text-amber-200 text-xs font-extrabold">
            Pengali Kucing: ×{catMult}
          </span>
          {freeSpins > 0 && (
            <span className="px-2.5 py-1 rounded-lg bg-amber-400/20 border border-amber-300 text-amber-200 text-xs font-bold">
              FS: {freeSpins}
            </span>
          )}
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/40 border border-amber-400/30 text-amber-300 text-xs font-bold">
            <Coins className="w-3.5 h-3.5" /> {balance.toLocaleString('id-ID')}
          </span>
        </div>
      </div>

      <div className="rounded-xl border-2 border-amber-400/45 bg-[#22090D] p-2.5 shadow-inner">
        <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
          {Array.from({ length: ROWS }).map((_, rIdx) =>
            Array.from({ length: COLS }).map((__, cIdx) => {
              const tile = grid[cIdx][rIdx];
              const def = SYMBOLS.find((s) => s.id === tile.symId);
              return (
                <div
                  key={`${cIdx}-${rIdx}-${tile.uid}`}
                  className={`aspect-[4/4.2] rounded-lg border flex flex-col items-center justify-center transition-all select-none ${
                    tile.winning
                      ? 'border-amber-300 bg-amber-400/30 scale-105 shadow-lg'
                      : tile.symId === 'neko'
                        ? 'border-amber-400/60 bg-gradient-to-b from-amber-500/25 to-red-900/40'
                        : 'border-amber-200/15 bg-gradient-to-b from-[#3B1319] to-[#270B0F]'
                  }`}
                >
                  <span className="text-xl sm:text-2xl leading-none">{def?.emoji}</span>
                  {tile.symId === 'neko' && <span className="text-[9px] font-black text-amber-300">+2x</span>}
                  {tile.symId === 'wild' && <span className="text-[9px] font-black text-emerald-300">WILD</span>}
                </div>
              );
            })
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-black/35 border border-amber-300/20 px-3 py-2 text-xs">
        <span className="text-amber-100 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          {statusMsg}
        </span>
        {lastWin > 0 && <span className="font-black text-emerald-300 tabular-nums">+{lastWin.toLocaleString('id-ID')}</span>}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-amber-200/75 mr-1">Taruhan:</span>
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
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-red-500 hover:brightness-110 disabled:opacity-50 text-slate-950 font-extrabold text-xs shadow-lg cursor-pointer whitespace-nowrap shrink-0 ml-auto"
        >
          <Play className="w-4 h-4 fill-current" />
          {isSpinning ? 'Memutar...' : freeSpins > 0 ? `Free Spin (${freeSpins})` : `Putar (${bet})`}
        </button>
      </div>
    </div>
  );
};
