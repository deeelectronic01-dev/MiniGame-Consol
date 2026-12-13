import React, { useState, useEffect, useRef } from 'react';
import { Coins, Sparkles, Bomb, Gift, ShieldAlert, TrendingUp } from 'lucide-react';
import { GameProps } from '../types/console';
import { soundEngine } from '../utils/sound';

interface ChestCell {
  id: number;
  revealed: boolean;
  isZonk: boolean;
  stepMultiplier: number;
  rewardLabel: string;
}

type RiskLevel = 'santai' | 'standar' | 'ekstrem';

const RISK_CONFIG: Record<RiskLevel, { label: string; bombs: number; curve: number[] }> = {
  santai: {
    label: 'Santai (1 Zonk)',
    bombs: 1,
    curve: [1.18, 1.42, 1.72, 2.15, 2.75, 3.6, 4.9, 7.2],
  },
  standar: {
    label: 'Standar (2 Zonk)',
    bombs: 2,
    curve: [1.32, 1.82, 2.55, 3.65, 5.4, 8.2, 13.5],
  },
  ekstrem: {
    label: 'Ekstrem (3 Zonk)',
    bombs: 3,
    curve: [1.55, 2.45, 4.1, 7.2, 13.5, 28.0],
  },
};

const BET_CHIPS = [20, 50, 100, 250, 500];

const buildEmptyGrid = (): ChestCell[] =>
  Array.from({ length: 9 }, (_, i) => ({
    id: i,
    revealed: false,
    isZonk: false,
    stepMultiplier: 1,
    rewardLabel: '',
  }));

export const GreedyBox: React.FC<GameProps> = ({
  balance,
  onBalanceChange,
  onScoreChange,
  onGameStart,
  onGameOver,
  restartSignal,
}) => {
  const [bet, setBet] = useState(50);
  const [risk, setRisk] = useState<RiskLevel>('standar');
  const [phase, setPhase] = useState<'idle' | 'playing' | 'won' | 'busted'>('idle');
  const [cells, setCells] = useState<ChestCell[]>(buildEmptyGrid);
  const [openedSafeCount, setOpenedSafeCount] = useState(0);
  const [currentMultiplier, setCurrentMultiplier] = useState(1);
  const [sessionScore, setSessionScore] = useState(0);
  const [statusMsg, setStatusMsg] = useState('Pilih nominal taruhan dan level Zonk lalu mulai buka peti!');
  const [history, setHistory] = useState<{ mult: string; profit: number; win: boolean }[]>([]);
  const [bombPositions, setBombPositions] = useState<number[]>([]);

  const balanceRef = useRef(balance);
  useEffect(() => {
    balanceRef.current = balance;
  }, [balance]);

  useEffect(() => {
    if (restartSignal > 0) {
      setPhase('idle');
      setCells(buildEmptyGrid());
      setOpenedSafeCount(0);
      setCurrentMultiplier(1);
      setBombPositions([]);
      setStatusMsg('Arena direset. Pilih taruhan untuk ronde baru!');
    }
  }, [restartSignal]);

  const startRound = () => {
    if (phase === 'playing') return;
    if (balanceRef.current < bet) {
      soundEngine.playHit();
      setStatusMsg('Koin tidak cukup! Gunakan Rewarded Ad atau turunkan taruhan.');
      return;
    }

    const nextBal = balanceRef.current - bet;
    balanceRef.current = nextBal;
    onBalanceChange(nextBal, -bet, `Greedy Box Taruhan (${risk})`);
    onGameStart();
    soundEngine.playClick();

    const bombCount = RISK_CONFIG[risk].bombs;
    const indices = [0, 1, 2, 3, 4, 5, 6, 7, 8];
    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }
    const chosenBombs = indices.slice(0, bombCount);

    setBombPositions(chosenBombs);
    setCells(buildEmptyGrid());
    setOpenedSafeCount(0);
    setCurrentMultiplier(1);
    setPhase('playing');
    setStatusMsg('Buka peti emas satu per satu! Hindari Zonk dan ambil hadiah kapan saja.');
  };

  const revealAllRemaining = (updated: ChestCell[], bombs: number[]) =>
    updated.map((c) => {
      if (c.revealed) return c;
      const isBomb = bombs.includes(c.id);
      return {
        ...c,
        revealed: true,
        isZonk: isBomb,
        rewardLabel: isBomb ? 'ZONK' : 'AMAN',
      };
    });

  const handleOpenChest = (index: number) => {
    if (phase !== 'playing') return;
    if (cells[index].revealed) return;

    const isBomb = bombPositions.includes(index);
    if (isBomb) {
      soundEngine.playGameOver();
      const updated = cells.map((c, idx) =>
        idx === index ? { ...c, revealed: true, isZonk: true, rewardLabel: 'ZONK!' } : c
      );
      setCells(revealAllRemaining(updated, bombPositions));
      setPhase('busted');
      setCurrentMultiplier(0);
      setStatusMsg('Boom! Peti berisi Zonk. Taruhan hangus — coba lagi!');
      setHistory((prev) => [{ mult: '0x', profit: -bet, win: false }, ...prev.slice(0, 7)]);
      onGameOver(sessionScore, 0);
      return;
    }

    const nextSafe = openedSafeCount + 1;
    const curve = RISK_CONFIG[risk].curve;
    const nextMult = curve[Math.min(nextSafe - 1, curve.length - 1)];

    soundEngine.playPop();
    const updated = cells.map((c, idx) =>
      idx === index
        ? {
            ...c,
            revealed: true,
            isZonk: false,
            stepMultiplier: nextMult,
            rewardLabel: `${nextMult.toFixed(2)}x`,
          }
        : c
    );

    setOpenedSafeCount(nextSafe);
    setCurrentMultiplier(nextMult);

    const maxSafe = 9 - RISK_CONFIG[risk].bombs;
    if (nextSafe >= maxSafe) {
      const payout = Math.round(bet * nextMult);
      const nextBal = balanceRef.current + payout;
      balanceRef.current = nextBal;
      onBalanceChange(nextBal, payout, `Greedy Box Sapu Bersih ${nextMult}x`);
      const nextScore = sessionScore + payout;
      setSessionScore(nextScore);
      onScoreChange(nextScore);
      setCells(revealAllRemaining(updated, bombPositions));
      setPhase('won');
      soundEngine.playJackpot();
      setStatusMsg(`JACKPOT SAPU BERSIH! Semua peti aman terbuka (+${payout.toLocaleString('id-ID')} koin)!`);
      setHistory((prev) => [{ mult: `${nextMult}x`, profit: payout - bet, win: true }, ...prev.slice(0, 7)]);
      onGameOver(nextScore, payout);
    } else {
      setCells(updated);
      setStatusMsg(`Aman! Pengali saat ini ${nextMult.toFixed(2)}x (${Math.round(bet * nextMult).toLocaleString('id-ID')} koin). Lanjut atau Ambil?`);
    }
  };

  const handleCashOut = () => {
    if (phase !== 'playing' || openedSafeCount === 0) return;
    const payout = Math.round(bet * currentMultiplier);
    const nextBal = balanceRef.current + payout;
    balanceRef.current = nextBal;
    onBalanceChange(nextBal, payout, `Greedy Box Cash Out ${currentMultiplier.toFixed(2)}x`);
    const nextScore = sessionScore + payout;
    setSessionScore(nextScore);
    onScoreChange(nextScore);
    setCells(revealAllRemaining(cells, bombPositions));
    setPhase('won');
    soundEngine.playWin();
    setStatusMsg(`Berhasil Cash Out ${currentMultiplier.toFixed(2)}x! +${payout.toLocaleString('id-ID')} koin masuk saldo.`);
    setHistory((prev) => [{ mult: `${currentMultiplier.toFixed(2)}x`, profit: payout - bet, win: true }, ...prev.slice(0, 7)]);
    onGameOver(nextScore, payout);
  };

  const nextCurve = RISK_CONFIG[risk].curve;
  const upcomingMult =
    phase === 'playing'
      ? nextCurve[Math.min(openedSafeCount, nextCurve.length - 1)]
      : nextCurve[0];
  const potentialPayout = Math.round(bet * currentMultiplier);

  return (
    <div className="w-full max-w-xl rounded-2xl border border-amber-400/25 bg-gradient-to-b from-[#2A1B3D] via-[#1B132B] to-[#120D1F] p-4 sm:p-5 shadow-2xl space-y-4">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-amber-400/15">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-600 flex items-center justify-center shadow-lg shadow-amber-500/25">
            <Gift className="w-5 h-5 text-slate-950" />
          </div>
          <div>
            <h3 className="text-base font-extrabold text-amber-300 tracking-tight">GREEDY BOX</h3>
            <p className="text-[11px] text-purple-200/75">Peti Kejutan Bertingkat · Cash Out Kapan Saja</p>
          </div>
        </div>

        <div className="flex items-center gap-2 tabular-nums">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/35 border border-amber-400/30 text-amber-300 text-xs font-bold">
            <Coins className="w-3.5 h-3.5" /> {balance.toLocaleString('id-ID')}
          </span>
        </div>
      </div>

      {/* Live Multiplier Strip */}
      <div className="grid grid-cols-3 gap-2 rounded-xl bg-black/30 border border-white/10 p-2.5 text-center tabular-nums">
        <div>
          <p className="text-[10px] text-purple-200/70">Pengali Aktif</p>
          <p className="text-base font-black text-amber-300">{currentMultiplier.toFixed(2)}x</p>
        </div>
        <div>
          <p className="text-[10px] text-purple-200/70">Langkah Berikutnya</p>
          <p className="text-base font-black text-emerald-300">{upcomingMult.toFixed(2)}x</p>
        </div>
        <div>
          <p className="text-[10px] text-purple-200/70">Potensi Hadiah</p>
          <p className="text-base font-black text-cyan-300">
            {phase === 'playing' ? potentialPayout.toLocaleString('id-ID') : bet.toLocaleString('id-ID')}
          </p>
        </div>
      </div>

      {/* 3x3 Mystery Chests Grid */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        {cells.map((cell) => {
          const isRevealed = cell.revealed;
          const isZonk = cell.isZonk;
          const isPickedSafe = isRevealed && !isZonk && cell.stepMultiplier > 1;
          return (
            <button
              key={cell.id}
              type="button"
              disabled={phase !== 'playing' || isRevealed}
              onClick={() => handleOpenChest(cell.id)}
              className={`relative aspect-[4/3] rounded-xl border-2 flex flex-col items-center justify-center transition-all duration-200 select-none ${
                !isRevealed
                  ? phase === 'playing'
                    ? 'border-amber-400/50 bg-gradient-to-b from-[#452869] to-[#2B1745] hover:scale-[1.03] hover:border-amber-300 shadow-lg shadow-purple-950/60 cursor-pointer'
                    : 'border-purple-400/20 bg-[#27183B]/70 opacity-85 cursor-not-allowed'
                  : isZonk
                    ? 'border-rose-500/70 bg-gradient-to-b from-rose-950/90 to-rose-900/60'
                    : isPickedSafe
                      ? 'border-emerald-400 bg-gradient-to-b from-emerald-900/80 to-teal-950/90 shadow-lg shadow-emerald-500/20'
                      : 'border-white/10 bg-slate-900/50 opacity-55'
              }`}
            >
              {!isRevealed ? (
                <>
                  {/* Gold Chest Vector */}
                  <div className="w-11 h-9 rounded-lg bg-gradient-to-b from-amber-300 via-amber-500 to-amber-700 border border-amber-200/60 shadow-inner flex flex-col items-center justify-center relative">
                    <div className="w-full h-1 bg-amber-900/50 absolute top-3" />
                    <div className="w-3 h-3 rounded-sm bg-yellow-200 border border-amber-800 z-10" />
                  </div>
                  <span className="mt-1.5 text-[10px] font-bold text-amber-200/90">Peti #{cell.id + 1}</span>
                </>
              ) : isZonk ? (
                <>
                  <Bomb className="w-7 h-7 text-rose-400 mb-0.5" />
                  <span className="text-[11px] font-black text-rose-300">{cell.rewardLabel}</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-6 h-6 text-amber-300 mb-0.5" />
                  <span className="text-xs font-black text-emerald-300 tabular-nums">{cell.rewardLabel}</span>
                </>
              )}
            </button>
          );
        })}
      </div>

      {/* Status Bar */}
      <div
        className={`rounded-xl px-3 py-2 text-xs font-medium text-center border ${
          phase === 'busted'
            ? 'bg-rose-500/15 border-rose-500/35 text-rose-200'
            : phase === 'won'
              ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-200'
              : 'bg-purple-950/60 border-purple-400/20 text-purple-100'
        }`}
      >
        {statusMsg}
      </div>

      {/* Risk & Bet Controls */}
      <div className="space-y-2.5 pt-1">
        <div className="grid grid-cols-3 gap-1.5">
          {(['santai', 'standar', 'ekstrem'] as RiskLevel[]).map((lvl) => (
            <button
              key={lvl}
              type="button"
              disabled={phase === 'playing'}
              onClick={() => {
                soundEngine.playClick();
                setRisk(lvl);
              }}
              className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer disabled:opacity-50 ${
                risk === lvl
                  ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                  : 'bg-black/25 border-white/10 text-slate-300 hover:bg-white/5'
              }`}
            >
              {RISK_CONFIG[lvl].label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            {BET_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={phase === 'playing'}
                onClick={() => {
                  soundEngine.playClick();
                  setBet(chip);
                }}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold tabular-nums border transition-all cursor-pointer disabled:opacity-50 ${
                  bet === chip
                    ? 'bg-amber-400 text-slate-950 border-amber-200 shadow-md'
                    : 'bg-black/30 text-amber-200 border-amber-400/20 hover:border-amber-400/50'
                }`}
              >
                {chip}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 ml-auto">
            {phase === 'playing' ? (
              <button
                type="button"
                disabled={openedSafeCount === 0}
                onClick={handleCashOut}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 disabled:opacity-45 text-slate-950 font-extrabold text-xs shadow-lg cursor-pointer whitespace-nowrap shrink-0"
              >
                <TrendingUp className="w-4 h-4" />
                Ambil {potentialPayout.toLocaleString('id-ID')}
              </button>
            ) : (
              <button
                type="button"
                onClick={startRound}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 font-extrabold text-xs shadow-lg shadow-amber-500/25 cursor-pointer whitespace-nowrap shrink-0"
              >
                <ShieldAlert className="w-4 h-4" />
                {phase === 'idle' ? 'Mulai Buka Peti' : 'Main Ronde Baru'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* History Strip */}
      {history.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pt-1 border-t border-white/10">
          <span className="text-[10px] text-slate-400 shrink-0">Riwayat:</span>
          {history.map((h, i) => (
            <span
              key={i}
              className={`px-2 py-0.5 rounded-md text-[10px] font-bold tabular-nums shrink-0 ${
                h.win ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
              }`}
            >
              {h.mult}
            </span>
          ))}
        </div>
      )}
    </div>
  );
};
