import React, { useState, useEffect, useRef } from 'react';
import { Coins, ArrowUp, ArrowDown, Equal, TrendingUp, Play } from 'lucide-react';
import { GameProps } from '../types/console';
import { soundEngine } from '../utils/sound';

interface Card {
  rank: number; // 2..14
  suit: '♠' | '♥' | '♦' | '♣';
}

const SUITS: Card['suit'][] = ['♠', '♥', '♦', '♣'];
const drawCard = (): Card => ({
  rank: 2 + Math.floor(Math.random() * 13),
  suit: SUITS[Math.floor(Math.random() * 4)],
});

const labelRank = (r: number) => (r === 14 ? 'A' : r === 13 ? 'K' : r === 12 ? 'Q' : r === 11 ? 'J' : String(r));

export const HiLoGame: React.FC<GameProps> = ({
  balance,
  onBalanceChange,
  onScoreChange,
  onGameStart,
  onGameOver,
  restartSignal,
}) => {
  const [bet, setBet] = useState(50);
  const [activeCard, setActiveCard] = useState<Card>(() => drawCard());
  const [trail, setTrail] = useState<Card[]>([]);
  const [phase, setPhase] = useState<'idle' | 'playing' | 'lost' | 'cashed'>('idle');
  const [mult, setMult] = useState(1.0);
  const [statusMsg, setStatusMsg] = useState('Mulai ronde lalu tebak apakah kartu berikutnya Lebih Tinggi atau Lebih Rendah!');
  const [sessionScore, setSessionScore] = useState(0);

  const balanceRef = useRef(balance);
  const stakeRef = useRef(50);

  useEffect(() => {
    balanceRef.current = balance;
  }, [balance]);

  useEffect(() => {
    if (restartSignal > 0) {
      setPhase('idle');
      setMult(1.0);
      setTrail([]);
      setActiveCard(drawCard());
      setStatusMsg('Meja HiLo direset. Siap main!');
    }
  }, [restartSignal]);

  const hiProb = Math.max(1, 14 - activeCard.rank);
  const loProb = Math.max(1, activeCard.rank - 2);
  const hiStepMult = Number((1 + (13 / Math.max(1, hiProb)) * 0.22).toFixed(2));
  const loStepMult = Number((1 + (13 / Math.max(1, loProb)) * 0.22).toFixed(2));

  const startRound = () => {
    if (balanceRef.current < bet) {
      soundEngine.playHit();
      setStatusMsg('Saldo koin tidak mencukupi!');
      return;
    }
    const nb = balanceRef.current - bet;
    balanceRef.current = nb;
    onBalanceChange(nb, -bet, 'HiLo Mulai Ronde');
    onGameStart();

    stakeRef.current = bet;
    const first = drawCard();
    setActiveCard(first);
    setTrail([first]);
    setMult(1.0);
    setPhase('playing');
    soundEngine.playPop();
    setStatusMsg(`Kartu awal ${labelRank(first.rank)}${first.suit}. Tebak kartu berikutnya!`);
  };

  const guess = (dir: 'hi' | 'lo' | 'eq') => {
    if (phase !== 'playing') return;
    const next = drawCard();
    const won =
      (dir === 'hi' && next.rank > activeCard.rank) ||
      (dir === 'lo' && next.rank < activeCard.rank) ||
      (dir === 'eq' && next.rank === activeCard.rank);

    setActiveCard(next);
    setTrail((prev) => [next, ...prev.slice(0, 6)]);

    if (won) {
      const stepFactor = dir === 'eq' ? 4.5 : dir === 'hi' ? hiStepMult : loStepMult;
      const nextMult = Number((mult * stepFactor).toFixed(2));
      setMult(nextMult);
      soundEngine.playScore();
      setStatusMsg(`BENAR (${labelRank(next.rank)}${next.suit})! Pengali naik menjadi ×${nextMult.toFixed(2)}.`);
    } else {
      setPhase('lost');
      soundEngine.playGameOver();
      setStatusMsg(`MELESET! Kartu keluar ${labelRank(next.rank)}${next.suit}. Mulai ronde baru!`);
      onGameOver(sessionScore, 0);
    }
  };

  const cashOut = () => {
    if (phase !== 'playing' || mult <= 1.0) return;
    const payout = Math.round(stakeRef.current * mult);
    const nb = balanceRef.current + payout;
    balanceRef.current = nb;
    onBalanceChange(nb, payout, `HiLo Cash Out ${mult.toFixed(2)}x`);
    const ns = sessionScore + payout;
    setSessionScore(ns);
    onScoreChange(ns);
    setPhase('cashed');
    soundEngine.playWin();
    setStatusMsg(`BERHASIL AMBIL di ×${mult.toFixed(2)}! +${payout.toLocaleString('id-ID')} koin!`);
    onGameOver(ns, payout);
  };

  const isRed = activeCard.suit === '♥' || activeCard.suit === '♦';

  return (
    <div className="w-full max-w-xl rounded-2xl border-2 border-sky-400/40 bg-gradient-to-b from-[#0C2645] via-[#081A32] to-[#050E1E] p-4 sm:p-5 shadow-2xl space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-sky-400/20">
        <div>
          <h3 className="text-base font-extrabold text-sky-200 tracking-tight">HILO CARDS</h3>
          <p className="text-[11px] text-sky-100/75">Tebak Tinggi / Rendah / Sama · Tarik Hadiah Kapan Saja</p>
        </div>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/45 border border-amber-300/35 text-amber-300 text-xs font-bold tabular-nums">
          <Coins className="w-3.5 h-3.5" /> {balance.toLocaleString('id-ID')}
        </span>
      </div>

      {/* Card Spotlight */}
      <div className="rounded-2xl border border-sky-400/30 bg-black/35 p-4 flex flex-col items-center gap-3">
        <div className="flex items-center gap-2 text-xs text-slate-300 tabular-nums">
          <span>Pengali Aktif:</span>
          <span className="px-2.5 py-0.5 rounded-lg bg-amber-400/20 border border-amber-300/40 text-amber-300 font-black text-sm">
            ×{mult.toFixed(2)}
          </span>
        </div>

        <div className="w-24 h-34 rounded-2xl bg-gradient-to-b from-white to-slate-100 border-2 border-amber-300 shadow-2xl p-2.5 flex flex-col justify-between select-none">
          <div className={`text-lg font-black leading-none ${isRed ? 'text-red-600' : 'text-slate-900'}`}>
            {labelRank(activeCard.rank)}
            <span className="block text-sm">{activeCard.suit}</span>
          </div>
          <div className={`text-4xl self-center leading-none ${isRed ? 'text-red-600' : 'text-slate-900'}`}>
            {activeCard.suit}
          </div>
          <div className={`text-lg font-black leading-none self-end rotate-180 ${isRed ? 'text-red-600' : 'text-slate-900'}`}>
            {labelRank(activeCard.rank)}
          </div>
        </div>

        {trail.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto max-w-full">
            <span className="text-[10px] text-slate-400 shrink-0">Riwayat Kartu:</span>
            {trail.map((c, idx) => (
              <span
                key={idx}
                className={`px-2 py-0.5 rounded bg-white text-xs font-bold tabular-nums shrink-0 ${
                  c.suit === '♥' || c.suit === '♦' ? 'text-red-600' : 'text-slate-900'
                }`}
              >
                {labelRank(c.rank)}{c.suit}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-xl bg-black/40 border border-sky-300/20 px-3 py-2 text-center text-xs text-sky-100">
        {statusMsg}
      </div>

      {phase === 'playing' ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <button
            type="button"
            disabled={activeCard.rank === 14}
            onClick={() => guess('hi')}
            className="py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-black text-xs flex flex-col items-center justify-center cursor-pointer"
          >
            <span className="inline-flex items-center gap-1"><ArrowUp className="w-3.5 h-3.5" /> Tinggi</span>
            <span className="text-[10px] tabular-nums">×{hiStepMult}</span>
          </button>
          <button
            type="button"
            disabled={activeCard.rank === 2}
            onClick={() => guess('lo')}
            className="py-2.5 px-3 rounded-xl bg-rose-500 hover:bg-rose-400 disabled:opacity-40 text-white font-black text-xs flex flex-col items-center justify-center cursor-pointer"
          >
            <span className="inline-flex items-center gap-1"><ArrowDown className="w-3.5 h-3.5" /> Rendah</span>
            <span className="text-[10px] tabular-nums">×{loStepMult}</span>
          </button>
          <button
            type="button"
            onClick={() => guess('eq')}
            className="py-2.5 px-3 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-black text-xs flex flex-col items-center justify-center cursor-pointer"
          >
            <span className="inline-flex items-center gap-1"><Equal className="w-3.5 h-3.5" /> Sama</span>
            <span className="text-[10px] tabular-nums">×4.5</span>
          </button>
          <button
            type="button"
            disabled={mult <= 1.0}
            onClick={cashOut}
            className="py-2.5 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 font-black text-xs flex flex-col items-center justify-center cursor-pointer tabular-nums"
          >
            <span className="inline-flex items-center gap-1"><TrendingUp className="w-3.5 h-3.5" /> Ambil</span>
            <span className="text-[10px]">{Math.round(stakeRef.current * mult)} koin</span>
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
                  bet === b ? 'bg-amber-400 text-slate-950 border-white' : 'bg-black/35 text-sky-200 border-sky-400/30'
                }`}
              >
                {b}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={startRound}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-sky-400 to-emerald-400 hover:brightness-110 text-slate-950 font-black text-xs shadow-lg cursor-pointer whitespace-nowrap shrink-0 ml-auto"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            Mulai Ronde ({bet})
          </button>
        </div>
      )}
    </div>
  );
};
