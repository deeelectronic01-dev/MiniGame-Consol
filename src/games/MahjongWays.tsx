import React, { useState, useEffect, useRef } from 'react';
import { Coins, Sparkles, Play, Flame } from 'lucide-react';
import { GameProps } from '../types/console';
import { soundEngine } from '../utils/sound';
import { MahjongTileGraphic } from './mahjongTileSvg';

interface MahjongTile {
  uid: number;
  symId: string;
  isGold: boolean;
  isWild: boolean;
  winning?: boolean;
  justTransformed?: boolean;
}

interface TileDef {
  id: string;
  name: string;
  weight: number;
  pay3: number;
}

const TILES: TileDef[] = [
  { id: 'fa', name: 'Naga Hijau', weight: 8, pay3: 1.5 },
  { id: 'zhong', name: 'Naga Merah', weight: 10, pay3: 1.1 },
  { id: 'bai', name: 'Bingkai Biru', weight: 12, pay3: 0.85 },
  { id: 'wan8', name: '8 Karakter', weight: 15, pay3: 0.65 },
  { id: 'tiao5', name: '5 Bambu', weight: 17, pay3: 0.5 },
  { id: 'tong3', name: '3 Lingkar', weight: 18, pay3: 0.4 },
  { id: 'tiao2', name: '2 Bambu', weight: 18, pay3: 0.35 },
  { id: 'hu', name: 'Scatter', weight: 4, pay3: 0 },
];

const COLS = 5;
const ROWS = 4;
const BASE_MULTS = [1, 2, 3, 5];
const FREE_MULTS = [2, 4, 6, 10];
const BETS = [20, 50, 100, 250];

let mUid = 1;

const spawnTile = (colIdx: number): MahjongTile => {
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
  return {
    uid: mUid++,
    symId: chosen.id,
    isGold: canGold && Math.random() < 0.24,
    isWild: false,
  };
};

const makeBoard = (): MahjongTile[][] =>
  Array.from({ length: COLS }, (_, c) => Array.from({ length: ROWS }, () => spawnTile(c)));

export const MahjongWays: React.FC<GameProps> = ({
  balance,
  onBalanceChange,
  onScoreChange,
  onGameStart,
  onGameOver,
  restartSignal,
}) => {
  const [board, setBoard] = useState<MahjongTile[][]>(makeBoard);
  const [bet, setBet] = useState(50);
  const [isSpinning, setIsSpinning] = useState(false);
  const [multStage, setMultStage] = useState(0);
  const [freeSpins, setFreeSpins] = useState(0);
  const [lastWin, setLastWin] = useState(0);
  const [cascadeBanner, setCascadeBanner] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState('Susun 3+ ubin berurutan dari gulungan kiri! Ubin Emas berubah jadi Wild 百搭.');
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
      setBoard(makeBoard());
      setStatusMsg('Meja Mahjong Ways direset. Tekan Putar!');
    }
  }, [restartSignal]);

  const sleep = (ms: number) => new Promise((res) => window.setTimeout(res, ms));

  const evaluateWays = (grid: MahjongTile[][]) => {
    const winningPos = new Set<string>();
    let baseWin = 0;

    for (const def of TILES) {
      if (def.id === 'hu') continue;
      let matchReels = 0;
      let ways = 1;
      const matchedCoords: string[] = [];

      for (let c = 0; c < COLS; c++) {
        const hits: string[] = [];
        for (let r = 0; r < ROWS; r++) {
          const tile = grid[c][r];
          if (tile.symId === def.id || tile.isWild) {
            hits.push(`${c}:${r}`);
          }
        }
        if (hits.length > 0) {
          matchReels += 1;
          ways *= hits.length;
          matchedCoords.push(...hits);
        } else {
          break;
        }
      }

      if (matchReels >= 3) {
        const reelFactor = matchReels === 3 ? 1 : matchReels === 4 ? 2.4 : 5.5;
        baseWin += Math.round(bet * def.pay3 * reelFactor * Math.min(ways, 8));
        matchedCoords.forEach((k) => winningPos.add(k));
      }
    }

    return { winningPos, baseWin };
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
      onBalanceChange(nb, -bet, 'Mahjong Ways Putaran');
    } else {
      setFreeSpins((f) => Math.max(0, f - 1));
    }

    onGameStart();
    setIsSpinning(true);
    setMultStage(0);
    setLastWin(0);
    setCascadeBanner(null);
    soundEngine.playSpinTick();

    let current = makeBoard();
    setBoard(current);
    await sleep(340);
    if (!mountedRef.current) return;

    const scatterCount = current.flat().filter((t) => t.symId === 'hu').length;
    if (scatterCount >= 3) {
      setFreeSpins((f) => f + 8);
      soundEngine.playJackpot();
      setCascadeBanner('3+ SCATTER 胡 · +8 PUTARAN GRATIS!');
      setStatusMsg('3+ SCATTER 胡! +8 Putaran Gratis dengan Pengali hingga 10x!');
    }

    const multBar = isFree ? FREE_MULTS : BASE_MULTS;
    let totalSpinWin = 0;
    let stage = 0;

    while (stage < 6) {
      const { winningPos, baseWin } = evaluateWays(current);
      if (winningPos.size === 0) break;

      const activeMult = multBar[Math.min(stage, multBar.length - 1)];
      setMultStage(Math.min(stage, multBar.length - 1));
      const cascadeWin = baseWin * activeMult;
      totalSpinWin += cascadeWin;

      setBoard(
        current.map((col, c) =>
          col.map((t, r) => ({ ...t, winning: winningPos.has(`${c}:${r}`), justTransformed: false }))
        )
      );
      setCascadeBanner(`WAYS MENANG ×${activeMult} · +${cascadeWin.toLocaleString('id-ID')}`);
      soundEngine.playPop();
      setStatusMsg(`Kombinasi cocok! Pengali ×${activeMult} (+${cascadeWin.toLocaleString('id-ID')} koin) · Ubin emas berubah Wild!`);
      await sleep(450);
      if (!mountedRef.current) return;

      current = current.map((col, c) => {
        const nextCol: MahjongTile[] = [];
        for (let r = 0; r < ROWS; r++) {
          const tile = col[r];
          const isWin = winningPos.has(`${c}:${r}`);
          if (isWin && tile.isGold && !tile.isWild) {
            nextCol.push({
              uid: mUid++,
              symId: 'wild',
              isGold: false,
              isWild: true,
              justTransformed: true,
            });
          } else if (!isWin) {
            nextCol.push({ ...tile, winning: false, justTransformed: false });
          }
        }
        const missing = ROWS - nextCol.length;
        const fresh = Array.from({ length: missing }, () => spawnTile(c));
        return [...fresh, ...nextCol];
      });
      setBoard(current);
      stage += 1;
      await sleep(320);
      if (!mountedRef.current) return;
    }

    setCascadeBanner(null);

    if (totalSpinWin > 0) {
      const nb = balanceRef.current + totalSpinWin;
      balanceRef.current = nb;
      onBalanceChange(nb, totalSpinWin, 'Mahjong Ways Menang');
      const ns = sessionScore + totalSpinWin;
      setSessionScore(ns);
      onScoreChange(ns);
      setLastWin(totalSpinWin);
      if (totalSpinWin >= bet * 10) soundEngine.playJackpot();
      else soundEngine.playWin();
      setStatusMsg(`Kemenangan Mahjong Ways: +${totalSpinWin.toLocaleString('id-ID')} koin!`);
      onGameOver(ns, totalSpinWin);
    } else {
      setStatusMsg('Belum ada Ways kiri-ke-kanan. Tekan Putar lagi!');
    }

    setIsSpinning(false);
  };

  const activeLadder = freeSpins > 0 ? FREE_MULTS : BASE_MULTS;

  return (
    <div className="w-full max-w-2xl rounded-2xl border-2 border-amber-400/50 bg-gradient-to-b from-[#0C3E31] via-[#072920] to-[#041813] shadow-2xl overflow-hidden">
      {/* Ornate Jade Pagoda Header */}
      <div className="relative bg-gradient-to-r from-[#064E3B] via-[#0F513E] to-[#064E3B] px-4 py-3 border-b-2 border-amber-400/45 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-11 rounded-lg bg-gradient-to-b from-[#FFFDF5] to-[#E6DEC5] border-b-[4px] border-r-[2px] border-emerald-800 shadow-lg flex items-center justify-center shrink-0">
            <span className="text-lg font-black text-emerald-700 font-serif">發</span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base sm:text-lg font-black text-transparent bg-clip-text bg-gradient-to-b from-amber-200 to-amber-500 tracking-tight">
                MAHJONG WAYS
              </h3>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-950/90 border border-amber-400/35 text-amber-300">
                1.024 WAYS
              </span>
            </div>
            <p className="text-[11px] text-emerald-100/80">Ubin Giok 3D · Bingkai Emas → Wild 百搭 · Runtuhan Beruntun</p>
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
        {/* Illuminated Multiplier Bar */}
        <div className="rounded-xl bg-[#041F18] border border-amber-400/35 p-1.5 shadow-inner">
          <div className="grid grid-cols-4 gap-1.5">
            {activeLadder.map((m, idx) => {
              const active = multStage === idx;
              return (
                <div
                  key={m}
                  className={`py-1.5 rounded-lg text-center text-xs sm:text-sm font-black tabular-nums border transition-all ${
                    active
                      ? 'bg-gradient-to-b from-amber-200 via-amber-400 to-amber-600 text-slate-950 border-white shadow-[0_0_16px_rgba(251,191,36,0.5)] scale-[1.03]'
                      : 'bg-emerald-950/80 text-amber-200/55 border-amber-400/20'
                  }`}
                >
                  ×{m}
                </div>
              );
            })}
          </div>
        </div>

        {/* 5x4 3D Mahjong Tile Board */}
        <div className="relative rounded-2xl border-[3px] border-amber-500/60 bg-gradient-to-b from-[#08382B] to-[#041C16] p-2.5 sm:p-3 shadow-[inset_0_4px_20px_rgba(0,0,0,0.65)]">
          {/* Corner Pagoda Gold Brackets */}
          <div className="grid grid-cols-5 gap-1.5 sm:gap-2.5">
            {Array.from({ length: ROWS }).map((_, rIdx) =>
              Array.from({ length: COLS }).map((__, cIdx) => {
                const tile = board[cIdx][rIdx];
                const isCenterGoldZone = cIdx >= 1 && cIdx <= 3;

                return (
                  <div
                    key={`${cIdx}-${rIdx}-${tile.uid}`}
                    style={{ animationDelay: `${cIdx * 35}ms` }}
                    className={`relative aspect-[4/4.6] rounded-xl flex items-center justify-center select-none transition-transform duration-200 animate-tumble-drop ${
                      tile.winning
                        ? 'animate-tumble-pop ring-2 ring-amber-300 shadow-[0_0_18px_rgba(251,191,36,0.75)] bg-gradient-to-b from-[#FFFDF0] to-[#FEF08A] border-b-[5px] border-r-[2px] border-amber-600 z-10'
                        : tile.isWild
                          ? `${tile.justTransformed ? 'animate-wild-transform' : ''} bg-gradient-to-b from-[#DC2626] via-[#B91C1C] to-[#7F1D1D] border-t border-l border-amber-300/70 border-b-[5px] border-r-[2px] border-amber-500 shadow-[0_5px_12px_rgba(0,0,0,0.5)]`
                          : tile.isGold
                            ? 'bg-gradient-to-br from-[#FEF9C3] via-[#FACC15] to-[#D97706] border-t border-l border-white/80 border-b-[5px] border-r-[2px] border-[#92400E] shadow-[0_5px_10px_rgba(0,0,0,0.45)]'
                            : `bg-gradient-to-b from-[#FFFDF7] via-[#FBF5E4] to-[#E6DCC0] border-t border-l border-white border-b-[5px] border-r-[2px] ${
                                isCenterGoldZone ? 'border-[#0F766E]' : 'border-[#065F46]'
                              } shadow-[0_5px_10px_rgba(0,0,0,0.4)]`
                    }`}
                  >
                    {/* Inner carved face groove */}
                    <div
                      className={`w-[86%] h-[86%] rounded-lg flex items-center justify-center ${
                        tile.isWild
                          ? 'border border-amber-300/60 bg-black/15'
                          : tile.isGold
                            ? 'border border-amber-700/35 bg-amber-100/20'
                            : 'border border-[#D6C79F]/70'
                      }`}
                    >
                      <MahjongTileGraphic symId={tile.symId} isWild={tile.isWild} />
                    </div>

                    {/* Gold tile badge dot */}
                    {tile.isGold && !tile.isWild && (
                      <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-amber-600 border border-white/80 shadow" />
                    )}
                  </div>
                );
              })
            )}
          </div>

          {cascadeBanner && (
            <div className="mt-2.5 text-center">
              <span className="inline-block px-3.5 py-1 rounded-full bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-300 text-slate-950 text-xs font-black tracking-wide shadow-lg border border-white">
                {cascadeBanner}
              </span>
            </div>
          )}
        </div>

        {/* Status & Total Win Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-black/40 border border-emerald-300/25 px-3 py-2 text-xs">
          <span className="text-emerald-100 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            {statusMsg}
          </span>
          {lastWin > 0 && (
            <span className="px-2.5 py-0.5 rounded-lg bg-amber-400/20 border border-amber-300/50 font-black text-amber-300 tabular-nums shrink-0">
              Total Menang +{lastWin.toLocaleString('id-ID')}
            </span>
          )}
        </div>

        {/* Bet & Spin Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-emerald-200/80 mr-1">Taruhan:</span>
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
            className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-300 via-amber-400 to-emerald-400 hover:brightness-110 disabled:opacity-50 text-slate-950 font-black text-xs shadow-lg border border-white/60 cursor-pointer whitespace-nowrap shrink-0 ml-auto"
          >
            <Play className="w-4 h-4 fill-current" />
            {isSpinning ? 'Mengocok Ubin...' : freeSpins > 0 ? `Free Spin (${freeSpins})` : `Putar (${bet})`}
          </button>
        </div>
      </div>
    </div>
  );
};
