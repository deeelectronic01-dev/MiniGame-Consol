import React, { useState, useEffect, useRef } from 'react';
import { Coins, Anchor, Archive, PackageOpen, Gem, Skull, TrendingUp, Play } from 'lucide-react';
import { GameProps } from '../types/console';
import { soundEngine } from '../utils/sound';

const TOTAL_CHESTS = 9;

interface ChestItem {
  isTrap: boolean;
  bonusMult: number;
  label: string;
}

interface ChestHistory {
  won: boolean;
  opened: number;
  payout: number;
}

export const PirateChestGame: React.FC<GameProps> = ({
  balance,
  onBalanceChange,
  onScoreChange,
  onGameStart,
  onGameOver,
  restartSignal,
}) => {
  const [bet, setBet] = useState(50);
  const [trapCount, setTrapCount] = useState(2);
  const [phase, setPhase] = useState<'idle' | 'picking' | 'trapped' | 'claimed'>('idle');
  const [chests, setChests] = useState<ChestItem[]>([]);
  const [openedIdx, setOpenedIdx] = useState<Set<number>>(new Set());
  const [currentMult, setCurrentMult] = useState(1.0);
  const [history, setHistory] = useState<ChestHistory[]>([
    { won: true, opened: 3, payout: 135 },
    { won: false, opened: 1, payout: 0 },
    { won: true, opened: 4, payout: 210 },
  ]);
  const [statusMsg, setStatusMsg] = useState('Atur taruhan & jumlah jebakan, lalu mulai buka peti harta karun bajak laut!');
  const [sessionScore, setSessionScore] = useState(0);

  const balanceRef = useRef(balance);
  const stakeRef = useRef(50);

  useEffect(() => {
    balanceRef.current = balance;
  }, [balance]);

  useEffect(() => {
    if (restartSignal > 0) {
      setPhase('idle');
      setChests([]);
      setOpenedIdx(new Set());
      setCurrentMult(1.0);
      setStatusMsg('Arena Pirate Chest direset. Siap berburu peti harta!');
    }
  }, [restartSignal]);

  const startRound = () => {
    if (balanceRef.current < bet) {
      soundEngine.playHit();
      setStatusMsg('Saldo koin tidak mencukupi!');
      return;
    }
    const nb = balanceRef.current - bet;
    balanceRef.current = nb;
    onBalanceChange(nb, -bet, 'Pirate Chest Mulai Ronde');
    onGameStart();

    const indices = Array.from({ length: TOTAL_CHESTS }, (_, i) => i);
    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }
    const trapSet = new Set(indices.slice(0, trapCount));
    const rewardSteps = trapCount === 3 ? [0.55, 0.75, 1.0, 1.35, 1.8, 2.5] : [0.35, 0.5, 0.7, 0.95, 1.25, 1.65, 2.2];

    const built: ChestItem[] = Array.from({ length: TOTAL_CHESTS }, (_, idx) => {
      if (trapSet.has(idx)) {
        return { isTrap: true, bonusMult: 0, label: 'Jebakan' };
      }
      const stepVal = rewardSteps[Math.floor(Math.random() * rewardSteps.length)];
      return {
        isTrap: false,
        bonusMult: stepVal,
        label: `+×${stepVal.toFixed(2)}`,
      };
    });

    stakeRef.current = bet;
    setChests(built);
    setOpenedIdx(new Set());
    setCurrentMult(1.0);
    setPhase('picking');
    soundEngine.playClick();
    setStatusMsg(`9 Peti disiapkan (${trapCount} Jebakan). Buka peti untuk kumpulkan pengali harta!`);
  };

  const openChest = (idx: number) => {
    if (phase !== 'picking' || openedIdx.has(idx)) return;
    const item = chests[idx];
    const nextOpened = new Set(openedIdx);
    nextOpened.add(idx);
    setOpenedIdx(nextOpened);

    if (item.isTrap) {
      setPhase('trapped');
      soundEngine.playGameOver();
      setHistory((prev) => [{ won: false, opened: openedIdx.size, payout: 0 }, ...prev.slice(0, 7)]);
      setStatusMsg('JEBAKAN PETI TERBUKA! Hadiah ronde hangus. Mulai ronde baru!');
      onGameOver(sessionScore, 0);
      return;
    }

    const nextMult = Number((currentMult + item.bonusMult).toFixed(2));
    setCurrentMult(nextMult);
    soundEngine.playCoin();

    const safeCount = nextOpened.size;
    if (safeCount >= TOTAL_CHESTS - trapCount) {
      const payout = Math.round(stakeRef.current * nextMult);
      const wb = balanceRef.current + payout;
      balanceRef.current = wb;
      onBalanceChange(wb, payout, 'Pirate Chest Sapu Semua Peti');
      const ns = sessionScore + payout;
      setSessionScore(ns);
      onScoreChange(ns);
      setPhase('claimed');
      soundEngine.playJackpot();
      setHistory((prev) => [{ won: true, opened: safeCount, payout }, ...prev.slice(0, 7)]);
      setStatusMsg(`SEMUA PETI AMAN TERBUKA! +${payout.toLocaleString('id-ID')} koin!`);
      onGameOver(ns, payout);
    } else {
      setStatusMsg(`Peti berisi Harta (${item.label})! Pengali total: ×${nextMult.toFixed(2)}. Buka lagi atau Ambil!`);
    }
  };

  const claimReward = () => {
    if (phase !== 'picking' || openedIdx.size === 0) return;
    const payout = Math.round(stakeRef.current * currentMult);
    const wb = balanceRef.current + payout;
    balanceRef.current = wb;
    onBalanceChange(wb, payout, `Pirate Chest Klaim ×${currentMult.toFixed(2)}`);
    const ns = sessionScore + payout;
    setSessionScore(ns);
    onScoreChange(ns);
    setPhase('claimed');
    soundEngine.playWin();
    setHistory((prev) => [{ won: true, opened: openedIdx.size, payout }, ...prev.slice(0, 7)]);
    setStatusMsg(`BERHASIL AMBIL HADIAH ×${currentMult.toFixed(2)}! +${payout.toLocaleString('id-ID')} koin!`);
    onGameOver(ns, payout);
  };

  const safeOpened = Array.from(openedIdx).filter((i) => chests[i] && !chests[i].isTrap).length;

  return (
    <div className="w-full max-w-xl rounded-2xl border-2 border-amber-500/45 bg-gradient-to-b from-[#331D0B] via-[#1E1005] to-[#100802] p-4 sm:p-5 shadow-2xl space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-amber-400/20">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-300 to-orange-600 flex items-center justify-center shadow">
            <Anchor className="w-5 h-5 text-slate-950" />
          </div>
          <div>
            <h3 className="text-base font-extrabold text-amber-300 tracking-tight">PIRATE CHEST</h3>
            <p className="text-[11px] text-amber-100/75">Buka Peti Harta Karun Bajak Laut · Hindari Peti Jebakan</p>
          </div>
        </div>
        <div className="flex items-center gap-2 tabular-nums">
          {phase === 'picking' && (
            <span className="px-2 py-0.5 rounded bg-amber-400/20 border border-amber-300/40 text-amber-200 text-xs font-black">
              ×{currentMult.toFixed(2)}
            </span>
          )}
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/45 border border-amber-300/35 text-amber-300 text-xs font-bold">
            <Coins className="w-3.5 h-3.5" /> {balance.toLocaleString('id-ID')}
          </span>
        </div>
      </div>

      {/* History Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <span className="text-[10px] text-amber-200/75 shrink-0">Riwayat Peti:</span>
        {history.map((h, i) => (
          <span
            key={i}
            className={`px-2 py-0.5 rounded-md text-[10px] font-bold tabular-nums shrink-0 border ${
              h.won
                ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                : 'bg-rose-500/20 border-rose-400/40 text-rose-200'
            }`}
          >
            {h.won ? `${h.opened} Peti (+${h.payout})` : `Jebakan (${h.opened} Peti)`}
          </span>
        ))}
      </div>

      {/* 3x3 Treasure Chest Board */}
      <div className="grid grid-cols-3 gap-2.5 max-w-sm mx-auto w-full">
        {Array.from({ length: TOTAL_CHESTS }).map((_, idx) => {
          const item = chests[idx];
          const isOpen = openedIdx.has(idx);
          const showAll = phase === 'trapped' || phase === 'claimed';
          const isTrapReveal = item && item.isTrap && (isOpen || showAll);
          const isRewardReveal = item && !item.isTrap && (isOpen || showAll);

          return (
            <button
              key={idx}
              type="button"
              disabled={phase !== 'picking' || isOpen}
              onClick={() => openChest(idx)}
              className={`rounded-2xl py-4 px-2 border-2 flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer disabled:cursor-default ${
                isOpen && item && !item.isTrap
                  ? 'border-amber-300 bg-gradient-to-b from-amber-400/30 to-amber-600/20 shadow-lg'
                  : isTrapReveal
                    ? 'border-rose-500 bg-rose-900/45'
                    : showAll && isRewardReveal
                      ? 'border-white/15 bg-black/40 opacity-65'
                      : 'border-amber-500/35 bg-gradient-to-b from-[#492A11] to-[#291607] hover:border-amber-300 hover:brightness-110'
              }`}
            >
              {isTrapReveal ? (
                <>
                  <Skull className="w-7 h-7 text-rose-300" />
                  <span className="text-[11px] font-black text-rose-200">Jebakan</span>
                </>
              ) : isRewardReveal ? (
                <>
                  {isOpen ? <Gem className="w-7 h-7 text-amber-300" /> : <PackageOpen className="w-6 h-6 text-amber-200/70" />}
                  <span className="text-[11px] font-black text-amber-200 tabular-nums">{item.label}</span>
                </>
              ) : (
                <>
                  <Archive className="w-7 h-7 text-amber-300" />
                  <span className="text-[11px] font-bold text-amber-100/85">Peti #{idx + 1}</span>
                </>
              )}
            </button>
          );
        })}
      </div>

      <div className="rounded-xl bg-black/40 border border-amber-300/20 px-3 py-2 text-center text-xs text-amber-100">
        {statusMsg}
      </div>

      {phase === 'picking' ? (
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-amber-200 tabular-nums">
            Peti aman: <strong>{safeOpened}</strong> · Jebakan: <strong>{trapCount}</strong>
          </span>
          <button
            type="button"
            disabled={safeOpened === 0}
            onClick={claimReward}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-500 hover:brightness-110 disabled:opacity-45 text-slate-950 font-black text-xs shadow-lg cursor-pointer tabular-nums"
          >
            <TrendingUp className="w-4 h-4" />
            {safeOpened === 0
              ? 'Buka Minimal 1 Peti'
              : `Ambil ${Math.round(stakeRef.current * currentMult).toLocaleString('id-ID')} (×${currentMult.toFixed(2)})`}
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            {[20, 50, 100, 250].map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setBet(b);
                }}
                className={`px-2 py-1 rounded-lg text-xs font-bold tabular-nums border cursor-pointer ${
                  bet === b ? 'bg-amber-400 text-slate-950 border-white' : 'bg-black/35 text-amber-200 border-amber-400/30'
                }`}
              >
                {b}
              </button>
            ))}
            <span className="text-[11px] text-amber-200/75 ml-1">Jebakan:</span>
            {[2, 3].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setTrapCount(t);
                }}
                className={`px-2 py-1 rounded-lg text-xs font-bold tabular-nums border cursor-pointer ${
                  trapCount === t ? 'bg-rose-500 text-white border-white' : 'bg-black/35 text-rose-200 border-rose-400/30'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={startRound}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-300 to-orange-500 hover:brightness-110 text-slate-950 font-black text-xs shadow-lg cursor-pointer whitespace-nowrap shrink-0 ml-auto"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            Mulai Berburu ({bet})
          </button>
        </div>
      )}
    </div>
  );
};
