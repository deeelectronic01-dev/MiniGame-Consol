import React, { useState, useEffect, useRef } from 'react';
import { Coins, RotateCcw, Trash2, Flame, Play } from 'lucide-react';
import { GameProps } from '../types/console';
import { soundEngine } from '../utils/sound';

interface LionItem {
  id: string;
  name: string;
  emoji: string;
  mult: number;
  category: 'buah' | 'savana';
  tone: string;
}

const LION_ITEMS: LionItem[] = [
  { id: 'daging', name: 'Daging', emoji: '🍖', mult: 5, category: 'buah', tone: 'from-rose-500 to-red-700' },
  { id: 'pisang', name: 'Pisang', emoji: '🍌', mult: 5, category: 'buah', tone: 'from-yellow-400 to-amber-600' },
  { id: 'mangga', name: 'Mangga', emoji: '🥭', mult: 5, category: 'buah', tone: 'from-orange-400 to-amber-600' },
  { id: 'kelapa', name: 'Kelapa', emoji: '🥥', mult: 5, category: 'buah', tone: 'from-emerald-400 to-teal-600' },
  { id: 'gendang', name: 'Gendang', emoji: '🥁', mult: 10, category: 'savana', tone: 'from-amber-500 to-orange-700' },
  { id: 'perisai', name: 'Perisai', emoji: '🛡️', mult: 15, category: 'savana', tone: 'from-sky-500 to-indigo-700' },
  { id: 'mahkota', name: 'Mahkota', emoji: '👑', mult: 25, category: 'savana', tone: 'from-yellow-400 to-orange-600' },
  { id: 'singa', name: 'Singa Raja', emoji: '🦁', mult: 45, category: 'savana', tone: 'from-red-500 to-amber-500' },
];

const CHIPS = [10, 50, 100, 500];

export const GreedyLion: React.FC<GameProps> = ({
  balance,
  onBalanceChange,
  onScoreChange,
  onGameStart,
  onGameOver,
  restartSignal,
}) => {
  const [selectedChip, setSelectedChip] = useState(50);
  const [bets, setBets] = useState<Record<string, number>>({});
  const [lastBets, setLastBets] = useState<Record<string, number>>({});
  const [isSpinning, setIsSpinning] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const [winnerIdx, setWinnerIdx] = useState<number | null>(null);
  const [roarMultiplier, setRoarMultiplier] = useState(1);
  const [statusMsg, setStatusMsg] = useState('Pasang koin pada ikon Savana & Buah sebelum Auman Singa!');
  const [history, setHistory] = useState<LionItem[]>([LION_ITEMS[7], LION_ITEMS[0], LION_ITEMS[4], LION_ITEMS[1]]);
  const [sessionScore, setSessionScore] = useState(0);

  const balanceRef = useRef(balance);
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
      setIsSpinning(false);
      setBets({});
      setWinnerIdx(null);
      setRoarMultiplier(1);
      setStatusMsg('Meja Greedy Lion direset. Silakan pasang taruhan!');
    }
  }, [restartSignal]);

  const totalBet = Object.values(bets).reduce((a, b) => a + b, 0);

  const placeBet = (id: string) => {
    if (isSpinning) return;
    if (balanceRef.current - totalBet < selectedChip) {
      soundEngine.playHit();
      setStatusMsg('Saldo koin tidak mencukupi untuk taruhan ini.');
      return;
    }
    soundEngine.playClick();
    setBets((prev) => ({ ...prev, [id]: (prev[id] || 0) + selectedChip }));
  };

  const repeatBets = () => {
    if (isSpinning) return;
    const sum = Object.values(lastBets).reduce((a, b) => a + b, 0);
    if (sum === 0 || balanceRef.current < sum) return;
    soundEngine.playClick();
    setBets({ ...lastBets });
  };

  const pickWeightedIndex = () => {
    const weights = [24, 24, 24, 24, 14, 10, 6, 3];
    const total = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    for (let i = 0; i < weights.length; i++) {
      r -= weights[i];
      if (r <= 0) return i;
    }
    return 0;
  };

  const startSpin = () => {
    if (isSpinning || totalBet <= 0) return;
    if (balanceRef.current < totalBet) {
      soundEngine.playHit();
      setStatusMsg('Saldo tidak cukup!');
      return;
    }

    const snap = { ...bets };
    setLastBets(snap);
    const nextBal = balanceRef.current - totalBet;
    balanceRef.current = nextBal;
    onBalanceChange(nextBal, -totalBet, 'Greedy Lion Taruhan');
    onGameStart();

    setIsSpinning(true);
    setWinnerIdx(null);
    const roarBonus = Math.random() < 0.16 ? (Math.random() < 0.5 ? 2 : 3) : 1;
    setRoarMultiplier(roarBonus);
    setStatusMsg(roarBonus > 1 ? `ROAR COMBO ${roarBonus}X AKTIF! Roda savana berputar...` : 'Roda savana berputar...');

    const targetIdx = pickWeightedIndex();
    const totalSteps = 26 + ((targetIdx - activeIdx + 8) % 8);
    let step = 0;

    const tick = () => {
      step += 1;
      setActiveIdx((activeIdx + step) % 8);
      soundEngine.playSpinTick();
      if (step < totalSteps) {
        const progress = step / totalSteps;
        const delay = 40 + Math.pow(progress, 2.2) * 200;
        timerRef.current = window.setTimeout(tick, delay);
      } else {
        setIsSpinning(false);
        setWinnerIdx(targetIdx);
        const winItem = LION_ITEMS[targetIdx];
        setHistory((prev) => [winItem, ...prev.slice(0, 9)]);

        const rawPayout = (snap[winItem.id] || 0) * winItem.mult;
        const payout = rawPayout * roarBonus;
        if (payout > 0) {
          const updatedBal = balanceRef.current + payout;
          balanceRef.current = updatedBal;
          onBalanceChange(updatedBal, payout, `Greedy Lion ${winItem.name} (${winItem.mult}x${roarBonus > 1 ? ` x Roar ${roarBonus}` : ''})`);
          const nextScore = sessionScore + payout;
          setSessionScore(nextScore);
          onScoreChange(nextScore);
          if (winItem.mult >= 25 || roarBonus > 1) soundEngine.playJackpot();
          else soundEngine.playWin();
          setStatusMsg(
            `AUMAN MENANG! ${winItem.emoji} ${winItem.name} (${winItem.mult}x${roarBonus > 1 ? ` x${roarBonus} Roar` : ''}) = +${payout.toLocaleString('id-ID')} koin!`
          );
          onGameOver(nextScore, payout);
        } else {
          soundEngine.playPop();
          setStatusMsg(`Berhenti di ${winItem.emoji} ${winItem.name} (${winItem.mult}x). Pasang lagi!`);
        }
      }
    };

    timerRef.current = window.setTimeout(tick, 50);
  };

  return (
    <div className="w-full max-w-xl rounded-2xl border border-amber-500/35 bg-gradient-to-b from-[#3A1416] via-[#280E11] to-[#1A080A] p-4 sm:p-5 shadow-2xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-amber-400/20">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-red-600 flex items-center justify-center text-xl shadow-md">
            🦁
          </div>
          <div>
            <h3 className="text-base font-extrabold text-amber-300 tracking-tight">GREEDY LION</h3>
            <p className="text-[11px] text-amber-100/75">Savana King Arcade · Roar Combo hingga 3x</p>
          </div>
        </div>

        <div className="flex items-center gap-2 tabular-nums">
          {roarMultiplier > 1 && (
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-500/25 border border-rose-400/40 text-rose-200 text-xs font-extrabold">
              <Flame className="w-3.5 h-3.5 text-amber-300" /> ROAR {roarMultiplier}x
            </span>
          )}
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/40 border border-amber-400/30 text-amber-300 text-xs font-bold">
            <Coins className="w-3.5 h-3.5" /> {balance.toLocaleString('id-ID')}
          </span>
        </div>
      </div>

      {/* History Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <span className="text-[10px] font-semibold text-amber-200/70 shrink-0">Riwayat:</span>
        {history.map((item, idx) => (
          <span
            key={`${item.id}-${idx}`}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold shrink-0 border ${
              idx === 0
                ? 'bg-amber-500/30 border-amber-300 text-amber-100'
                : 'bg-black/30 border-white/10 text-amber-100/75'
            }`}
          >
            <span>{item.emoji}</span>
            <span className="tabular-nums">{item.mult}x</span>
          </span>
        ))}
      </div>

      {/* 8-Item Savana Board */}
      <div className="grid grid-cols-4 gap-2 sm:gap-2.5">
        {LION_ITEMS.map((item, idx) => {
          const isLit = activeIdx === idx && isSpinning;
          const isWinner = winnerIdx === idx && !isSpinning;
          const curBet = bets[item.id] || 0;
          return (
            <button
              key={item.id}
              type="button"
              disabled={isSpinning}
              onClick={() => placeBet(item.id)}
              className={`relative rounded-xl p-2.5 border-2 flex flex-col items-center justify-center transition-all cursor-pointer select-none ${
                isWinner
                  ? 'border-amber-300 bg-gradient-to-b from-amber-500/40 to-red-600/30 scale-[1.04] shadow-lg shadow-amber-500/30'
                  : isLit
                    ? 'border-yellow-300 bg-amber-400/25 scale-[1.03]'
                    : curBet > 0
                      ? 'border-amber-500 bg-red-900/40'
                      : 'border-white/10 bg-black/25 hover:bg-black/40'
              }`}
            >
              <span className="absolute top-1.5 right-1.5 text-[10px] font-black px-1.5 py-0.5 rounded bg-black/50 text-amber-300 tabular-nums">
                {item.mult}x
              </span>
              <div className={`w-11 h-11 rounded-full bg-gradient-to-br ${item.tone} flex items-center justify-center text-2xl shadow-inner mt-2`}>
                {item.emoji}
              </div>
              <span className="mt-1.5 text-[11px] font-bold text-amber-50 truncate max-w-full">{item.name}</span>
              <span
                className={`mt-1 text-[10px] font-bold tabular-nums px-2 py-0.5 rounded-full ${
                  curBet > 0 ? 'bg-amber-400 text-slate-950' : 'bg-black/40 text-amber-200/50'
                }`}
              >
                {curBet > 0 ? curBet.toLocaleString('id-ID') : 'Pasang'}
              </span>
            </button>
          );
        })}
      </div>

      <div className="rounded-xl bg-black/35 border border-amber-400/20 px-3 py-2 text-center text-xs text-amber-100">
        {statusMsg}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex items-center gap-1.5">
          {CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              disabled={isSpinning}
              onClick={() => {
                soundEngine.playClick();
                setSelectedChip(chip);
              }}
              className={`w-10 h-10 rounded-full text-xs font-extrabold tabular-nums border-2 transition-transform cursor-pointer ${
                selectedChip === chip
                  ? 'bg-gradient-to-b from-amber-300 to-orange-500 text-slate-950 border-white scale-105 shadow-lg'
                  : 'bg-[#3A1416] text-amber-200 border-amber-400/40'
              }`}
            >
              {chip}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 ml-auto">
          <button
            type="button"
            disabled={isSpinning || Object.keys(lastBets).length === 0}
            onClick={repeatBets}
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-40 text-xs font-semibold text-white cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Ulangi
          </button>
          <button
            type="button"
            disabled={isSpinning || totalBet === 0}
            onClick={() => {
              soundEngine.playClick();
              setBets({});
            }}
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-40 text-xs font-semibold text-rose-200 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" /> Hapus
          </button>
          <button
            type="button"
            disabled={isSpinning || totalBet === 0}
            onClick={startSpin}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-red-500 hover:from-amber-300 hover:to-red-400 disabled:opacity-45 text-slate-950 font-extrabold text-xs shadow-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            {isSpinning ? 'Berputar...' : `Putar (${totalBet.toLocaleString('id-ID')})`}
          </button>
        </div>
      </div>
    </div>
  );
};
