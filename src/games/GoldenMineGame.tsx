import React, { useState, useEffect, useRef } from 'react';
import { Coins, Pickaxe, TrendingUp, Play, Bomb, Gem } from 'lucide-react';
import { GameProps } from '../types/console';
import { soundEngine } from '../utils/sound';

const TOTAL_CELLS = 25;

interface MineHistory {
  won: boolean;
  found: number;
  payout: number;
}

export const GoldenMineGame: React.FC<GameProps> = ({
  balance,
  onBalanceChange,
  onScoreChange,
  onGameStart,
  onGameOver,
  restartSignal,
}) => {
  const [bet, setBet] = useState(50);
  const [bombCount, setBombCount] = useState(5);
  const [phase, setPhase] = useState<'idle' | 'digging' | 'boom' | 'cashed'>('idle');
  const [bombs, setBombs] = useState<Set<number>>(new Set());
  const [revealed, setRevealed] = useState<Set<number>>(new Set());
  const [history, setHistory] = useState<MineHistory[]>([
    { won: true, found: 4, payout: 120 },
    { won: false, found: 2, payout: 0 },
    { won: true, found: 6, payout: 196 },
  ]);
  const [statusMsg, setStatusMsg] = useState('Atur jumlah bom TNT & taruhan lalu tekan Mulai Gali!');
  const [sessionScore, setSessionScore] = useState(0);

  const balanceRef = useRef(balance);
  const stakeRef = useRef(50);

  useEffect(() => {
    balanceRef.current = balance;
  }, [balance]);

  useEffect(() => {
    if (restartSignal > 0) {
      setPhase('idle');
      setRevealed(new Set());
      setBombs(new Set());
      setStatusMsg('Tambang emas disegarkan.');
    }
  }, [restartSignal]);

  const safeFound = revealed.size;
  const calcMult = (found: number, tnt: number) => {
    if (found <= 0) return 1.0;
    let m = 1.0;
    for (let i = 0; i < found; i++) {
      m *= (TOTAL_CELLS - i) / (TOTAL_CELLS - tnt - i);
    }
    return Number((m * 0.96).toFixed(2));
  };

  const currentMult = phase === 'digging' ? calcMult(safeFound, bombCount) : 1.0;
  const nextMult = calcMult(safeFound + 1, bombCount);

  const startMine = () => {
    if (balanceRef.current < bet) {
      soundEngine.playHit();
      setStatusMsg('Saldo koin tidak mencukupi!');
      return;
    }
    const nb = balanceRef.current - bet;
    balanceRef.current = nb;
    onBalanceChange(nb, -bet, 'Golden Mine Mulai Gali');
    onGameStart();

    const pool = Array.from({ length: TOTAL_CELLS }, (_, i) => i);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    stakeRef.current = bet;
    setBombs(new Set(pool.slice(0, bombCount)));
    setRevealed(new Set());
    setPhase('digging');
    soundEngine.playClick();
    setStatusMsg(`Tambang dibuka (${bombCount} TNT tersembunyi). Gali emas & hindari bom!`);
  };

  const digCell = (idx: number) => {
    if (phase !== 'digging' || revealed.has(idx)) return;
    if (bombs.has(idx)) {
      setPhase('boom');
      soundEngine.playGameOver();
      setHistory((prev) => [{ won: false, found: safeFound, payout: 0 }, ...prev.slice(0, 7)]);
      setStatusMsg('DUAR! Terkena dinamit TNT! Mulai penggalian baru.');
      onGameOver(sessionScore, 0);
      return;
    }

    const nextRev = new Set(revealed);
    nextRev.add(idx);
    setRevealed(nextRev);
    soundEngine.playCoin();

    const m = calcMult(nextRev.size, bombCount);
    if (nextRev.size >= TOTAL_CELLS - bombCount) {
      const payout = Math.round(stakeRef.current * m);
      const wb = balanceRef.current + payout;
      balanceRef.current = wb;
      onBalanceChange(wb, payout, 'Golden Mine Sapu Bersih');
      const ns = sessionScore + payout;
      setSessionScore(ns);
      onScoreChange(ns);
      setPhase('cashed');
      soundEngine.playJackpot();
      setHistory((prev) => [{ won: true, found: nextRev.size, payout }, ...prev.slice(0, 7)]);
      setStatusMsg(`JACKPOT TAMBANG! Semua emas tergali! +${payout.toLocaleString('id-ID')} koin!`);
      onGameOver(ns, payout);
    } else {
      setStatusMsg(`Dapat Emas! Pengali aktif ×${m.toFixed(2)}. Gali lagi atau Ambil Hadiah!`);
    }
  };

  const cashOut = () => {
    if (phase !== 'digging' || safeFound === 0) return;
    const payout = Math.round(stakeRef.current * currentMult);
    const wb = balanceRef.current + payout;
    balanceRef.current = wb;
    onBalanceChange(wb, payout, `Golden Mine Ambil ×${currentMult.toFixed(2)}`);
    const ns = sessionScore + payout;
    setSessionScore(ns);
    onScoreChange(ns);
    setPhase('cashed');
    soundEngine.playWin();
    setHistory((prev) => [{ won: true, found: safeFound, payout }, ...prev.slice(0, 7)]);
    setStatusMsg(`BERHASIL AMBIL ×${currentMult.toFixed(2)}! +${payout.toLocaleString('id-ID')} koin!`);
    onGameOver(ns, payout);
  };

  return (
    <div className="w-full max-w-xl rounded-2xl border-2 border-amber-400/45 bg-gradient-to-b from-[#2E1F0C] via-[#1C1207] to-[#100A04] p-4 sm:p-5 shadow-2xl space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-amber-400/20">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-300 to-yellow-600 flex items-center justify-center shadow">
            <Pickaxe className="w-5 h-5 text-slate-950" />
          </div>
          <div>
            <h3 className="text-base font-extrabold text-amber-300 tracking-tight">GOLDEN MINE</h3>
            <p className="text-[11px] text-amber-100/75">Tambang Emas 5×5 · Gali Emas, Hindari TNT</p>
          </div>
        </div>
        <div className="flex items-center gap-2 tabular-nums">
          {phase === 'digging' && (
            <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-black">
              Next: ×{nextMult.toFixed(2)}
            </span>
          )}
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/45 border border-amber-300/35 text-amber-300 text-xs font-bold">
            <Coins className="w-3.5 h-3.5" /> {balance.toLocaleString('id-ID')}
          </span>
        </div>
      </div>

      {/* History Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <span className="text-[10px] text-amber-200/75 shrink-0">Riwayat Tambang:</span>
        {history.map((h, i) => (
          <span
            key={i}
            className={`px-2 py-0.5 rounded-md text-[10px] font-bold tabular-nums shrink-0 border ${
              h.won
                ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                : 'bg-rose-500/20 border-rose-400/40 text-rose-200'
            }`}
          >
            {h.won ? `${h.found} Emas (+${h.payout})` : `TNT (${h.found} Emas)`}
          </span>
        ))}
      </div>

      {/* 5x5 Mine Grid */}
      <div className="grid grid-cols-5 gap-1.5 sm:gap-2 max-w-sm mx-auto w-full">
        {Array.from({ length: TOTAL_CELLS }).map((_, idx) => {
          const isOpen = revealed.has(idx);
          const isBomb = bombs.has(idx);
          const showEnd = phase === 'boom' || phase === 'cashed';
          return (
            <button
              key={idx}
              type="button"
              disabled={phase !== 'digging' || isOpen}
              onClick={() => digCell(idx)}
              className={`aspect-square rounded-xl border-b-4 flex items-center justify-center transition-all cursor-pointer disabled:cursor-default ${
                isOpen
                  ? 'bg-gradient-to-b from-amber-300 to-amber-500 border-amber-700 text-slate-950 shadow-inner'
                  : showEnd && isBomb
                    ? 'bg-rose-900/75 border-rose-700 text-rose-200'
                    : showEnd
                      ? 'bg-slate-800/70 border-slate-950 text-amber-300/45 opacity-75'
                      : 'bg-gradient-to-b from-[#4B3A26] to-[#2F2316] hover:brightness-110 border-[#1A120A] text-amber-200/65'
              }`}
            >
              {isOpen ? (
                <Coins className="w-5 h-5 sm:w-6 sm:h-6" />
              ) : showEnd && isBomb ? (
                <Bomb className="w-5 h-5 sm:w-6 sm:h-6" />
              ) : showEnd ? (
                <Gem className="w-4 h-4 sm:w-5 sm:h-5" />
              ) : (
                <Pickaxe className="w-4 h-4 sm:w-5 sm:h-5" />
              )}
            </button>
          );
        })}
      </div>

      <div className="rounded-xl bg-black/40 border border-amber-300/20 px-3 py-2 text-center text-xs text-amber-100">
        {statusMsg}
      </div>

      {phase === 'digging' ? (
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-amber-200 tabular-nums">
            Emas ditemukan: <strong>{safeFound}</strong> · TNT: <strong>{bombCount}</strong>
          </span>
          <button
            type="button"
            disabled={safeFound === 0}
            onClick={cashOut}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-500 hover:brightness-110 disabled:opacity-45 text-slate-950 font-black text-xs shadow-lg cursor-pointer tabular-nums"
          >
            <TrendingUp className="w-4 h-4" />
            {safeFound === 0 ? 'Gali Minimal 1 Petak' : `Ambil ${Math.round(stakeRef.current * currentMult).toLocaleString('id-ID')} (×${currentMult.toFixed(2)})`}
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
            <span className="text-[11px] text-amber-200/75 ml-1">TNT:</span>
            {[3, 5, 8].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setBombCount(t);
                }}
                className={`px-2 py-1 rounded-lg text-xs font-bold tabular-nums border cursor-pointer ${
                  bombCount === t ? 'bg-rose-500 text-white border-white' : 'bg-black/35 text-rose-200 border-rose-400/30'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={startMine}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-300 to-yellow-500 hover:brightness-110 text-slate-950 font-black text-xs shadow-lg cursor-pointer whitespace-nowrap shrink-0 ml-auto"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            Mulai Gali ({bet})
          </button>
        </div>
      )}
    </div>
  );
};
