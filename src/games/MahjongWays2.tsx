import React, { useState, useEffect, useRef } from 'react';
import { Coins, Sparkles, Play, Flame } from 'lucide-react';
import { GameProps } from '../types/console';
import { soundEngine } from '../utils/sound';
import { MahjongTileGraphic } from './mahjongTileSvg';

interface M2Tile {
  uid: number;
  symId: string;
  isGold: boolean;
  isWild: boolean;
  winning?: boolean;
  justTransformed?: boolean;
}

const TILES = [
  { id: 'fa', name: 'Naga Hijau', weight: 8, pay3: 1.7 },
  { id: 'zhong', name: 'Naga Merah', weight: 10, pay3: 1.2 },
  { id: 'bai', name: 'Bingkai Biru', weight: 12, pay3: 0.9 },
  { id: 'wan8', name: '8 Karakter', weight: 15, pay3: 0.7 },
  { id: 'tiao5', name: '5 Bambu', weight: 16, pay3: 0.55 },
  { id: 'tong5', name: '5 Lingkar', weight: 17, pay3: 0.45 },
  { id: 'tiao3', name: '3 Bambu', weight: 18, pay3: 0.35 },
  { id: 'hu', name: 'Scatter', weight: 4, pay3: 0 },
];

const REEL_HEIGHTS = [4, 5, 5, 5, 4];
const BASE_MULTS = [1, 2, 4, 6, 10];
const FREE_MULTS = [2, 4, 6, 8, 10];
const BETS = [20, 50, 100, 250];

let m2Uid = 1;

const spawnTile2 = (colIdx: number, forceGoldCenter = false): M2Tile => {
  const totalW = TILES.reduce((a, b) => a + b.weight, 0);
  let r = Math.random() * totalW;
  let chosen = TILES[4];
  for (const t of TILES) {
    r -= t.weight;
    if (r <= 0) {
      chosen = t;
      break;
    }
  }
  const canGold = colIdx >= 1 && colIdx <= 3 && chosen.id !== 'hu';
  const goldChance = forceGoldCenter && colIdx === 2 ? 0.8 : colIdx === 2 ? 0.32 : 0.24;
  return {
    uid: m2Uid++,
    symId: chosen.id,
    isGold: canGold && Math.random() < goldChance,
    isWild: false,
  };
};

const makeStaggeredBoard = (freeMode = false): M2Tile[][] =>
  REEL_HEIGHTS.map((h, c) => Array.from({ length: h }, () => spawnTile2(c, freeMode)));

export const MahjongWays2: React.FC<GameProps> = ({
  balance,
  onBalanceChange,
  onScoreChange,
  onGameStart,
  onGameOver,
  restartSignal,
}) => {
  const [board, setBoard] = useState<M2Tile[][]>(() => makeStaggeredBoard(false));
  const [bet, setBet] = useState(50);
  const [isSpinning, setIsSpinning] = useState(false);
  const [multStage, setMultStage] = useState(0);
  const [freeSpins, setFreeSpins] = useState(0);
  const [lastWin, setLastWin] = useState(0);
  const [cascadeBanner, setCascadeBanner] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState('Formasi 4-5-5-5-4 hingga 2.000 Ways! Gulungan tengah penuh Ubin Emas saat Free Spin.');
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
      setMultStage(0);
      setFreeSpins(0);
      setLastWin(0);
      setCascadeBanner(null);
      setBoard(makeStaggeredBoard(false));
      setStatusMsg('Meja Mahjong Ways 2 direset.');
    }
  }, [restartSignal]);

  const sleep = (ms: number) => new Promise((res) => window.setTimeout(res, ms));

  const evaluateWays2 = (grid: M2Tile[][]) => {
    const winSet = new Set<string>();
    let baseWin = 0;

    for (const def of TILES) {
      if (def.id === 'hu') continue;
      let matchReels = 0;
      let ways = 1;
      const coords: string[] = [];

      for (let c = 0; c < REEL_HEIGHTS.length; c++) {
        const hits: string[] = [];
        for (let r = 0; r < REEL_HEIGHTS[c]; r++) {
          const tile = grid[c][r];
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
        const factor = matchReels === 3 ? 1 : matchReels === 4 ? 2.5 : 6;
        baseWin += Math.round(bet * def.pay3 * factor * Math.min(ways, 10));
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
      setStatusMsg('Koin tidak cukup!');
      return;
    }

    if (!isFree) {
      const nb = balanceRef.current - bet;
      balanceRef.current = nb;
      onBalanceChange(nb, -bet, 'Mahjong Ways 2 Putaran');
    } else {
      setFreeSpins((f) => Math.max(0, f - 1));
    }

    onGameStart();
    setIsSpinning(true);
    setMultStage(0);
    setLastWin(0);
    setCascadeBanner(null);
    soundEngine.playSpinTick();

    let current = makeStaggeredBoard(isFree);
    setBoard(current);
    await sleep(340);
    if (!mountedRef.current) return;

    const scatters = current.flat().filter((t) => t.symId === 'hu').length;
    if (scatters >= 3) {
      setFreeSpins((f) => f + 10);
      soundEngine.playJackpot();
      setCascadeBanner('3+ SCATTER 胡 · +10 FREE SPIN GULUNGAN 3 EMAS!');
      setStatusMsg('3+ SCATTER 胡! +10 Free Spin Pengali hingga 10x!');
    }

    const ladder = isFree ? FREE_MULTS : BASE_MULTS;
    let totalWin = 0;
    let stage = 0;

    while (stage < 7) {
      const { winSet, baseWin } = evaluateWays2(current);
      if (winSet.size === 0) break;

      const activeMult = ladder[Math.min(stage, ladder.length - 1)];
      setMultStage(Math.min(stage, ladder.length - 1));
      const stepWin = baseWin * activeMult;
      totalWin += stepWin;

      setBoard(
        current.map((col, c) =>
          col.map((t, r) => ({ ...t, winning: winSet.has(`${c}:${r}`), justTransformed: false }))
        )
      );
      setCascadeBanner(`TUMBLE ×${activeMult} · +${stepWin.toLocaleString('id-ID')}`);
      soundEngine.playPop();
      setStatusMsg(`Tumble Ways 2 ×${activeMult} (+${stepWin.toLocaleString('id-ID')})!`);
      await sleep(430);
      if (!mountedRef.current) return;

      current = current.map((col, c) => {
        const kept: M2Tile[] = [];
        for (let r = 0; r < REEL_HEIGHTS[c]; r++) {
          const t = col[r];
          const isWin = winSet.has(`${c}:${r}`);
          if (isWin && t.isGold && !t.isWild) {
            kept.push({ uid: m2Uid++, symId: 'wild', isGold: false, isWild: true, justTransformed: true });
          } else if (!isWin) {
            kept.push({ ...t, winning: false, justTransformed: false });
          }
        }
        const add = Array.from({ length: REEL_HEIGHTS[c] - kept.length }, () => spawnTile2(c, isFree));
        return [...add, ...kept];
      });
      setBoard(current);
      stage += 1;
      await sleep(300);
      if (!mountedRef.current) return;
    }

    setCascadeBanner(null);

    if (totalWin > 0) {
      const nb = balanceRef.current + totalWin;
      balanceRef.current = nb;
      onBalanceChange(nb, totalWin, 'Mahjong Ways 2 Menang');
      const ns = sessionScore + totalWin;
      setSessionScore(ns);
      onScoreChange(ns);
      setLastWin(totalWin);
      if (totalWin >= bet * 10) soundEngine.playJackpot();
      else soundEngine.playWin();
      setStatusMsg(`Kemenangan Mahjong Ways 2: +${totalWin.toLocaleString('id-ID')} koin!`);
      onGameOver(ns, totalWin);
    } else {
      setStatusMsg('Belum ada 3+ gulungan berurutan. Putar lagi!');
    }

    setIsSpinning(false);
  };

  const ladder = freeSpins > 0 ? FREE_MULTS : BASE_MULTS;

  return (
    <div className="w-full max-w-2xl rounded-2xl border-2 border-amber-400/55 bg-gradient-to-b from-[#4C111B] via-[#2C0B12] to-[#160509] shadow-2xl overflow-hidden">
      {/* Imperial Crimson-Gold Pagoda Header */}
      <div className="bg-gradient-to-r from-[#681421] via-[#881D2B] to-[#681421] px-4 py-3 border-b-2 border-amber-400/45 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-11 rounded-lg bg-gradient-to-br from-[#FEF08A] via-[#FACC15] to-[#D97706] border-b-[4px] border-r-[2px] border-amber-900 shadow-lg flex items-center justify-center shrink-0">
            <span className="text-lg font-black text-red-700 font-serif">中</span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base sm:text-lg font-black text-transparent bg-clip-text bg-gradient-to-b from-amber-200 to-amber-500 tracking-tight">
                MAHJONG WAYS 2
              </h3>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-rose-950/90 border border-amber-400/40 text-amber-300">
                2.000 WAYS
              </span>
            </div>
            <p className="text-[11px] text-amber-100/80">Formasi 4-5-5-5-4 · Gulungan 3 Emas · Pengali hingga 10x</p>
          </div>
        </div>
        <div className="flex items-center gap-2 tabular-nums">
          {freeSpins > 0 && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 text-xs font-black shadow">
              <Flame className="w-3.5 h-3.5" /> Free Spin: {freeSpins}
            </span>
          )}
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/45 border border-amber-400/40 text-amber-300 text-xs font-bold">
            <Coins className="w-3.5 h-3.5" /> {balance.toLocaleString('id-ID')}
          </span>
        </div>
      </div>

      <div className="p-3.5 sm:p-4 space-y-3">
        {/* 5-Stage Multiplier Ladder: 1x 2x 4x 6x 10x */}
        <div className="rounded-xl bg-[#1A060B] border border-amber-400/35 p-1.5 shadow-inner">
          <div className="grid grid-cols-5 gap-1.5">
            {ladder.map((m, i) => {
              const active = multStage === i;
              return (
                <div
                  key={m}
                  className={`py-1.5 rounded-lg text-center text-xs sm:text-sm font-black tabular-nums border transition-all ${
                    active
                      ? 'bg-gradient-to-b from-amber-200 via-amber-400 to-rose-500 text-slate-950 border-white shadow-[0_0_16px_rgba(251,191,36,0.5)] scale-[1.03]'
                      : 'bg-rose-950/60 text-amber-200/60 border-amber-400/20'
                  }`}
                >
                  ×{m}
                </div>
              );
            })}
          </div>
        </div>

        {/* Staggered 4-5-5-5-4 3D Reels */}
        <div className="rounded-2xl border-[3px] border-amber-500/60 bg-gradient-to-b from-[#2B0911] to-[#160408] p-2.5 sm:p-3 shadow-[inset_0_4px_20px_rgba(0,0,0,0.7)]">
          <div className="grid grid-cols-5 gap-1.5 sm:gap-2 items-center">
            {board.map((col, cIdx) => {
              const isGoldCenterCol = cIdx === 2 && freeSpins > 0;
              return (
                <div
                  key={cIdx}
                  className={`flex flex-col gap-1.5 rounded-xl p-0.5 ${
                    isGoldCenterCol ? 'bg-amber-400/15 ring-1 ring-amber-400/50' : ''
                  }`}
                >
                  {col.map((tile) => (
                    <div
                      key={tile.uid}
                      style={{ animationDelay: `${cIdx * 35}ms` }}
                      className={`h-11 sm:h-12 rounded-xl flex items-center justify-center select-none transition-transform duration-200 animate-tumble-drop relative ${
                        tile.winning
                          ? 'animate-tumble-pop ring-2 ring-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.75)] bg-gradient-to-b from-[#FFFDF0] to-[#FEF08A] border-b-[5px] border-r-[2px] border-amber-600 z-10'
                          : tile.isWild
                            ? `${tile.justTransformed ? 'animate-wild-transform' : ''} bg-gradient-to-b from-[#DC2626] via-[#B91C1C] to-[#7F1D1D] border-t border-l border-amber-300/70 border-b-[5px] border-r-[2px] border-amber-500 shadow-[0_5px_12px_rgba(0,0,0,0.5)]`
                            : tile.isGold
                              ? 'bg-gradient-to-br from-[#FEF9C3] via-[#FACC15] to-[#D97706] border-t border-l border-white/80 border-b-[5px] border-r-[2px] border-[#92400E] shadow-[0_5px_10px_rgba(0,0,0,0.45)]'
                              : 'bg-gradient-to-b from-[#FFFDF7] via-[#FBF5E4] to-[#E6DCC0] border-t border-l border-white border-b-[5px] border-r-[2px] border-[#7F1D1D] shadow-[0_5px_10px_rgba(0,0,0,0.4)]'
                      }`}
                    >
                      <div
                        className={`w-[88%] h-[86%] rounded-lg flex items-center justify-center ${
                          tile.isWild
                            ? 'border border-amber-300/60 bg-black/15'
                            : tile.isGold
                              ? 'border border-amber-700/35 bg-amber-100/20'
                              : 'border border-[#D6C79F]/70'
                        }`}
                      >
                        <MahjongTileGraphic symId={tile.symId} isWild={tile.isWild} compact />
                      </div>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>

          {cascadeBanner && (
            <div className="mt-2.5 text-center">
              <span className="inline-block px-3.5 py-1 rounded-full bg-gradient-to-r from-amber-300 via-yellow-400 to-rose-400 text-slate-950 text-xs font-black tracking-wide shadow-lg border border-white">
                {cascadeBanner}
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-black/40 border border-amber-300/25 px-3 py-2 text-xs">
          <span className="text-amber-100 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            {statusMsg}
          </span>
          {lastWin > 0 && (
            <span className="px-2.5 py-0.5 rounded-lg bg-emerald-500/20 border border-emerald-400/50 font-black text-emerald-300 tabular-nums shrink-0">
              Total Menang +{lastWin.toLocaleString('id-ID')}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-amber-200/80 mr-1">Taruhan:</span>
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
                  bet === b ? 'bg-amber-400 text-slate-950 border-white shadow' : 'bg-black/35 text-amber-200 border-amber-400/30'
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
            className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-300 via-amber-400 to-rose-500 hover:brightness-110 disabled:opacity-50 text-slate-950 font-black text-xs shadow-lg border border-white/60 cursor-pointer whitespace-nowrap shrink-0 ml-auto"
          >
            <Play className="w-4 h-4 fill-current" />
            {isSpinning ? 'Memutar...' : freeSpins > 0 ? `Free Spin (${freeSpins})` : `Putar (${bet})`}
          </button>
        </div>
      </div>
    </div>
  );
};
