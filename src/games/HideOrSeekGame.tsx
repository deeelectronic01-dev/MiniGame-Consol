import React, { useState, useEffect, useRef } from 'react';
import { Coins, Eye, TrendingUp, Play, DoorOpen, Package, Home, Trees, Search } from 'lucide-react';
import { GameProps } from '../types/console';
import { soundEngine } from '../utils/sound';

const SPOTS = [
  { id: 0, name: 'Lemari Kayu', Icon: DoorOpen },
  { id: 1, name: 'Tong Harta', Icon: Package },
  { id: 2, name: 'Atap Genting', Icon: Home },
  { id: 3, name: 'Semak Malam', Icon: Trees },
];

const ROUND_MULTS = [1.35, 1.95, 2.85, 4.3, 7.0];

interface HideHistory {
  won: boolean;
  mult: number;
  payout: number;
}

export const HideOrSeekGame: React.FC<GameProps> = ({
  balance,
  onBalanceChange,
  onScoreChange,
  onGameStart,
  onGameOver,
  restartSignal,
}) => {
  const [bet, setBet] = useState(50);
  const [phase, setPhase] = useState<'idle' | 'hiding' | 'checking' | 'caught' | 'won'>('idle');
  const [roundIdx, setRoundIdx] = useState(0);
  const [pickedSpot, setPickedSpot] = useState<number | null>(null);
  const [guardSpot, setGuardSpot] = useState<number | null>(null);
  const [history, setHistory] = useState<HideHistory[]>([
    { won: true, mult: 1.95, payout: 98 },
    { won: false, mult: 1.0, payout: 0 },
    { won: true, mult: 2.85, payout: 143 },
  ]);
  const [statusMsg, setStatusMsg] = useState('Mulai ronde dan pilih 1 dari 4 lokasi persembunyian!');
  const [sessionScore, setSessionScore] = useState(0);

  const balanceRef = useRef(balance);
  const stakeRef = useRef(50);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    balanceRef.current = balance;
  }, [balance]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  useEffect(() => {
    if (restartSignal > 0) {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      setPhase('idle');
      setRoundIdx(0);
      setPickedSpot(null);
      setGuardSpot(null);
      setStatusMsg('Arena Hide Or Seek direset.');
    }
  }, [restartSignal]);

  const currentMult = roundIdx > 0 ? ROUND_MULTS[roundIdx - 1] : 1.0;

  const startGame = () => {
    if (balanceRef.current < bet) {
      soundEngine.playHit();
      setStatusMsg('Saldo koin tidak mencukupi!');
      return;
    }
    const nb = balanceRef.current - bet;
    balanceRef.current = nb;
    onBalanceChange(nb, -bet, 'Hide Or Seek Mulai');
    onGameStart();

    stakeRef.current = bet;
    setRoundIdx(0);
    setPickedSpot(null);
    setGuardSpot(null);
    setPhase('hiding');
    soundEngine.playClick();
    setStatusMsg('Ronde 1: Pilih tempat bersembunyi sebelum penjaga menyalakan senter!');
  };

  const pickSpot = (spotId: number) => {
    if (phase !== 'hiding') return;
    setPickedSpot(spotId);
    setGuardSpot(null);
    setPhase('checking');
    soundEngine.playPop();
    setStatusMsg('Penjaga sedang memeriksa area...');

    timerRef.current = window.setTimeout(() => {
      const checked = Math.floor(Math.random() * 4);
      setGuardSpot(checked);

      if (checked === spotId) {
        setPhase('caught');
        soundEngine.playGameOver();
        setHistory((prev) => [{ won: false, mult: currentMult, payout: 0 }, ...prev.slice(0, 7)]);
        setStatusMsg(`TERTANGKAP di ${SPOTS[spotId].name}! Coba strategi baru!`);
        onGameOver(sessionScore, 0);
      } else {
        const nextRound = roundIdx + 1;
        setRoundIdx(nextRound);
        if (nextRound >= ROUND_MULTS.length) {
          const topMult = ROUND_MULTS[ROUND_MULTS.length - 1];
          const payout = Math.round(stakeRef.current * topMult);
          const wb = balanceRef.current + payout;
          balanceRef.current = wb;
          onBalanceChange(wb, payout, 'Hide Or Seek Juara 5 Ronde');
          const ns = sessionScore + payout;
          setSessionScore(ns);
          onScoreChange(ns);
          setPhase('won');
          soundEngine.playJackpot();
          setHistory((prev) => [{ won: true, mult: topMult, payout }, ...prev.slice(0, 7)]);
          setStatusMsg(`LOLOS SEMPURNA 5 RONDE! +${payout.toLocaleString('id-ID')} koin!`);
          onGameOver(ns, payout);
        } else {
          setPhase('hiding');
          soundEngine.playScore();
          setStatusMsg(`AMAN! Pengali naik ke ×${ROUND_MULTS[nextRound - 1]}. Ambil hadiah atau sembunyi lagi!`);
        }
      }
    }, 600);
  };

  const cashOut = () => {
    if (phase !== 'hiding' || roundIdx === 0) return;
    const payout = Math.round(stakeRef.current * currentMult);
    const wb = balanceRef.current + payout;
    balanceRef.current = wb;
    onBalanceChange(wb, payout, `Hide Or Seek Ambil ×${currentMult}`);
    const ns = sessionScore + payout;
    setSessionScore(ns);
    onScoreChange(ns);
    setPhase('won');
    soundEngine.playWin();
    setHistory((prev) => [{ won: true, mult: currentMult, payout }, ...prev.slice(0, 7)]);
    setStatusMsg(`BERHASIL AMBIL ×${currentMult}! +${payout.toLocaleString('id-ID')} koin!`);
    onGameOver(ns, payout);
  };

  return (
    <div className="w-full max-w-xl rounded-2xl border-2 border-cyan-400/40 bg-gradient-to-b from-[#0E1E3A] via-[#091428] to-[#050B16] p-4 sm:p-5 shadow-2xl space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-cyan-400/20">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-400 to-indigo-600 flex items-center justify-center shadow">
            <Eye className="w-5 h-5 text-slate-950" />
          </div>
          <div>
            <h3 className="text-base font-extrabold text-cyan-200 tracking-tight">HIDE OR SEEK</h3>
            <p className="text-[11px] text-cyan-100/75">Hindari Patroli Penjaga · 5 Ronde Pengali hingga 7.0x</p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/45 border border-amber-300/35 text-amber-300 text-xs font-bold tabular-nums">
          <Coins className="w-3.5 h-3.5" /> {balance.toLocaleString('id-ID')}
        </span>
      </div>

      {/* History Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <span className="text-[10px] text-cyan-200/75 shrink-0">Riwayat Ronde:</span>
        {history.map((h, i) => (
          <span
            key={i}
            className={`px-2 py-0.5 rounded-md text-[10px] font-bold tabular-nums shrink-0 border ${
              h.won
                ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                : 'bg-rose-500/20 border-rose-400/40 text-rose-200'
            }`}
          >
            {h.won ? `×${h.mult} (+${h.payout})` : 'Tertangkap'}
          </span>
        ))}
      </div>

      {/* Round Multiplier Ladder */}
      <div className="grid grid-cols-5 gap-1.5">
        {ROUND_MULTS.map((m, idx) => (
          <div
            key={m}
            className={`py-1.5 rounded-lg text-center text-xs font-black tabular-nums border ${
              roundIdx > idx
                ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                : roundIdx === idx && (phase === 'hiding' || phase === 'checking')
                  ? 'bg-amber-400 text-slate-950 border-white'
                  : 'bg-black/35 border-white/10 text-slate-400'
            }`}
          >
            ×{m}
          </div>
        ))}
      </div>

      {/* 4 Hiding Spots */}
      <div className="grid grid-cols-2 gap-3">
        {SPOTS.map((spot) => {
          const isPicked = pickedSpot === spot.id;
          const isGuard = guardSpot === spot.id;
          const SpotIcon = spot.Icon;
          return (
            <button
              key={spot.id}
              type="button"
              disabled={phase !== 'hiding'}
              onClick={() => pickSpot(spot.id)}
              className={`rounded-2xl p-4 border-2 flex flex-col items-center justify-center gap-2 transition-all cursor-pointer disabled:cursor-default ${
                isGuard && isPicked
                  ? 'border-rose-500 bg-rose-500/25'
                  : isGuard
                    ? 'border-amber-400 bg-amber-500/15'
                    : isPicked
                      ? 'border-cyan-300 bg-cyan-500/20'
                      : 'border-white/15 bg-black/35 hover:border-cyan-400/50 hover:bg-black/50'
              }`}
            >
              <div
                className={`w-11 h-11 rounded-xl flex items-center justify-center border ${
                  isGuard && isPicked
                    ? 'bg-rose-500/30 border-rose-400 text-rose-200'
                    : isGuard
                      ? 'bg-amber-400/25 border-amber-300 text-amber-200'
                      : 'bg-cyan-500/15 border-cyan-400/30 text-cyan-200'
                }`}
              >
                {isGuard ? <Search className="w-6 h-6" /> : <SpotIcon className="w-6 h-6" />}
              </div>
              <span className="text-xs font-bold text-white">{spot.name}</span>
              <span className="text-[10px] text-slate-300">
                {isGuard && isPicked ? 'Tertangkap!' : isGuard ? 'Diperiksa Penjaga' : isPicked ? 'Pilihan Anda' : 'Pilih Lokasi'}
              </span>
            </button>
          );
        })}
      </div>

      <div className="rounded-xl bg-black/40 border border-cyan-300/20 px-3 py-2 text-center text-xs text-cyan-100">
        {statusMsg}
      </div>

      {phase === 'hiding' || phase === 'checking' ? (
        <div className="flex items-center justify-end">
          <button
            type="button"
            disabled={phase !== 'hiding' || roundIdx === 0}
            onClick={cashOut}
            className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-500 hover:brightness-110 disabled:opacity-45 text-slate-950 font-black text-xs shadow-lg cursor-pointer tabular-nums"
          >
            <TrendingUp className="w-4 h-4" />
            {roundIdx === 0 ? 'Pilih Spot Ronde 1' : `Ambil ${Math.round(stakeRef.current * currentMult).toLocaleString('id-ID')} (×${currentMult})`}
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {[20, 50, 100, 250].map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setBet(b);
                }}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold tabular-nums border cursor-pointer ${
                  bet === b ? 'bg-amber-400 text-slate-950 border-white' : 'bg-black/35 text-cyan-200 border-cyan-400/30'
                }`}
              >
                {b}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={startGame}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-indigo-500 hover:brightness-110 text-slate-950 font-black text-xs shadow-lg cursor-pointer whitespace-nowrap shrink-0 ml-auto"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            Mulai Sembunyi ({bet})
          </button>
        </div>
      )}
    </div>
  );
};
