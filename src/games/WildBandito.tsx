import React, { useState, useEffect, useRef } from 'react';
import { Coins, Sparkles, Play } from 'lucide-react';
import { GameProps } from '../types/console';
import { soundEngine } from '../utils/sound';

interface BanditoTile {
  uid: number;
  symId: string;
  isGoldFrame: boolean;
  isWild: boolean;
  winning?: boolean;
}

const SYMBOLS = [
  { id: 'skull', label: 'Bandito', emoji: '💀', weight: 8, pay3: 1.7 },
  { id: 'guitar', label: 'Gitar', emoji: '🎸', weight: 10, pay3: 1.3 },
  { id: 'maracas', label: 'Marakas', emoji: '🪇', weight: 12, pay3: 1.0 },
  { id: 'hat', label: 'Sombrero', emoji: '👒', weight: 14, pay3: 0.75 },
  { id: 'chili', label: 'Cabai', emoji: '🌶️', weight: 16, pay3: 0.55 },
  { id: 'cocktail', label: 'Minuman', emoji: '🍹', weight: 18, pay3: 0.45 },
  { id: 'scatter', label: 'Scatter', emoji: '🌟', weight: 4, pay3: 0 },
];

const COLS = 5;
const ROWS = 4;
const MULTS = [1, 2, 3, 5, 8];
const BETS = [20, 50, 100, 250];
let wbUid = 1;

const spawnBandito = (colIdx: number): BanditoTile => {
  const totalW = SYMBOLS.reduce((a, b) => a + b.weight, 0);
  let r = Math.random() * totalW;
  let chosen = SYMBOLS[4];
  for (const s of SYMBOLS) {
    r -= s.weight;
    if (r <= 0) {
      chosen = s;
      break;
    }
  }
  const canGold = colIdx >= 1 && colIdx <= 3 && chosen.id !== 'scatter';
  return {
    uid: wbUid++,
    symId: chosen.id,
    isGoldFrame: canGold && Math.random() < 0.24,
    isWild: false,
  };
};

const makeGrid = (): BanditoTile[][] =>
  Array.from({ length: COLS }, (_, c) => Array.from({ length: ROWS }, () => spawnBandito(c)));

export const WildBandito: React.FC<GameProps> = ({
  balance,
  onBalanceChange,
  onScoreChange,
  onGameStart,
  onGameOver,
  restartSignal,
}) => {
  const [grid, setGrid] = useState<BanditoTile[][]>(makeGrid);
  const [bet, setBet] = useState(50);
  const [isSpinning, setIsSpinning] = useState(false);
  const [multIdx, setMultIdx] = useState(0);
  const [freeSpins, setFreeSpins] = useState(0);
  const [lastWin, setLastWin] = useState(0);
  const [statusMsg, setStatusMsg] = useState('Simbol Bingkai Emas di gulungan tengah berubah menjadi Pistol Wild saat menang!');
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
      setMultIdx(0);
      setFreeSpins(0);
      setLastWin(0);
      setGrid(makeGrid());
      setStatusMsg('Panggung Mariachi direset. Tekan Putar!');
    }
  }, [restartSignal]);

  const sleep = (ms: number) => new Promise((res) => window.setTimeout(res, ms));

  const evaluateWays = (board: BanditoTile[][]) => {
    const winSet = new Set<string>();
    let baseWin = 0;

    for (const def of SYMBOLS) {
      if (def.id === 'scatter') continue;
      let matchReels = 0;
      let ways = 1;
      const coords: string[] = [];

      for (let c = 0; c < COLS; c++) {
        const hits: string[] = [];
        for (let r = 0; r < ROWS; r++) {
          const tile = board[c][r];
          if (tile.symId === def.id || tile.isWild) hits.push(`${c}:${r}`);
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
        coords.forEach((k) => winSet.add(k));
      }
    }

    return { winSet, baseWin };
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
      onBalanceChange(nb, -bet, 'Wild Bandito Putaran');
    } else {
      setFreeSpins((f) => Math.max(0, f - 1));
    }

    onGameStart();
    setIsSpinning(true);
    setMultIdx(0);
    setLastWin(0);
    soundEngine.playSpinTick();

    let current = makeGrid();
    setGrid(current);
    await sleep(340);
    if (!mountedRef.current) return;

    const scatters = current.flat().filter((t) => t.symId === 'scatter').length;
    if (scatters >= 3) {
      setFreeSpins((f) => f + 8);
      soundEngine.playJackpot();
      setStatusMsg('3+ SCATTER MARIACHI! +8 Putaran Gratis aktif!');
    }

    let totalWin = 0;
    let stage = 0;

    while (stage < 6) {
      const { winSet, baseWin } = evaluateWays(current);
      if (winSet.size === 0) break;

      const mult = MULTS[Math.min(stage, MULTS.length - 1)];
      setMultIdx(Math.min(stage, MULTS.length - 1));
      const stepWin = baseWin * mult;
      totalWin += stepWin;

      setGrid(
        current.map((col, c) =>
          col.map((t, r) => ({ ...t, winning: winSet.has(`${c}:${r}`) }))
        )
      );
      soundEngine.playPop();
      setStatusMsg(`Bandito Tumble ×${mult} (+${stepWin.toLocaleString('id-ID')})!`);
      await sleep(410);
      if (!mountedRef.current) return;

      current = current.map((col, c) => {
        const kept: BanditoTile[] = [];
        for (let r = 0; r < ROWS; r++) {
          const t = col[r];
          const isWin = winSet.has(`${c}:${r}`);
          if (isWin && t.isGoldFrame && !t.isWild) {
            kept.push({ uid: wbUid++, symId: 'wild', isGoldFrame: false, isWild: true });
          } else if (!isWin) {
            kept.push({ ...t, winning: false });
          }
        }
        const fresh = Array.from({ length: ROWS - kept.length }, () => spawnBandito(c));
        return [...fresh, ...kept];
      });
      setGrid(current);
      stage += 1;
      await sleep(280);
      if (!mountedRef.current) return;
    }

    if (totalWin > 0) {
      const nb = balanceRef.current + totalWin;
      balanceRef.current = nb;
      onBalanceChange(nb, totalWin, 'Wild Bandito Menang');
      const ns = sessionScore + totalWin;
      setSessionScore(ns);
      onScoreChange(ns);
      setLastWin(totalWin);
      if (totalWin >= bet * 10) soundEngine.playJackpot();
      else soundEngine.playWin();
      setStatusMsg(`OLE! Wild Bandito menang +${totalWin.toLocaleString('id-ID')} koin!`);
      onGameOver(ns, totalWin);
    } else {
      setStatusMsg('Belum ada Ways cocok. Tekan Putar lagi!');
    }

    setIsSpinning(false);
  };

  return (
    <div className="w-full max-w-2xl rounded-2xl border border-purple-400/35 bg-gradient-to-b from-[#33144D] via-[#220D35] to-[#13071F] p-3.5 sm:p-5 shadow-2xl space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-amber-300/20">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-fuchsia-500 to-amber-400 flex items-center justify-center text-xl shadow-lg">
            💀
          </div>
          <div>
            <h3 className="text-base font-extrabold text-amber-300 tracking-tight">WILD BANDITO</h3>
            <p className="text-[11px] text-purple-200/80">5×4 Mariachi Fiesta · Bingkai Emas → Wild · Pengali hingga 8x</p>
          </div>
        </div>

        <div className="flex items-center gap-2 tabular-nums">
          {freeSpins > 0 && (
            <span className="px-2.5 py-1 rounded-lg bg-fuchsia-500/25 border border-fuchsia-300 text-fuchsia-100 text-xs font-extrabold">
              Free Spin: {freeSpins}
            </span>
          )}
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/40 border border-amber-300/30 text-amber-300 text-xs font-bold">
            <Coins className="w-3.5 h-3.5" /> {balance.toLocaleString('id-ID')}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-5 gap-1.5">
        {MULTS.map((m, i) => (
          <div
            key={m}
            className={`py-1 rounded-lg text-center text-xs font-black tabular-nums border ${
              multIdx === i
                ? 'bg-gradient-to-r from-amber-400 to-fuchsia-400 text-slate-950 border-white shadow-md'
                : 'bg-black/30 text-purple-200/65 border-purple-300/20'
            }`}
          >
            ×{m}
          </div>
        ))}
      </div>

      <div className="rounded-xl border-2 border-amber-400/45 bg-[#190829] p-2.5 shadow-inner">
        <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
          {Array.from({ length: ROWS }).map((_, rIdx) =>
            Array.from({ length: COLS }).map((__, cIdx) => {
              const tile = grid[cIdx][rIdx];
              const def = SYMBOLS.find((s) => s.id === tile.symId);
              return (
                <div
                  key={`${cIdx}-${rIdx}-${tile.uid}`}
                  className={`aspect-[4/4.2] rounded-lg border-2 flex flex-col items-center justify-center transition-all select-none ${
                    tile.winning
                      ? 'border-amber-300 bg-fuchsia-500/35 scale-105 shadow-lg'
                      : tile.isWild
                        ? 'border-amber-300 bg-gradient-to-b from-amber-300 to-orange-500 text-slate-950'
                        : tile.isGoldFrame
                          ? 'border-amber-400 bg-gradient-to-b from-amber-400/25 to-purple-900/60'
                          : 'border-purple-300/15 bg-gradient-to-b from-[#2E1447] to-[#1D0B2E]'
                  }`}
                >
                  {tile.isWild ? (
                    <>
                      <span className="text-lg sm:text-xl leading-none">🔫</span>
                      <span className="text-[9px] font-black text-slate-950">WILD</span>
                    </>
                  ) : (
                    <span className="text-xl sm:text-2xl leading-none">{def?.emoji}</span>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-black/35 border border-purple-300/20 px-3 py-2 text-xs">
        <span className="text-purple-100 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          {statusMsg}
        </span>
        {lastWin > 0 && <span className="font-black text-emerald-300 tabular-nums">+{lastWin.toLocaleString('id-ID')}</span>}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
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
                bet === b ? 'bg-amber-400 text-slate-950 border-white' : 'bg-black/30 text-purple-200 border-purple-300/25'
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
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-fuchsia-500 hover:brightness-110 disabled:opacity-50 text-slate-950 font-extrabold text-xs shadow-lg cursor-pointer whitespace-nowrap shrink-0 ml-auto"
        >
          <Play className="w-4 h-4 fill-current" />
          {isSpinning ? 'Memutar...' : freeSpins > 0 ? `Free Spin (${freeSpins})` : `Putar (${bet})`}
        </button>
      </div>
    </div>
  );
};
