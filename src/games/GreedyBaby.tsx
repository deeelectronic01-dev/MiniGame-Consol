import React, { useState, useEffect, useRef } from 'react';
import { Coins, RotateCcw, Trash2, Play, Sparkles } from 'lucide-react';
import { GameProps } from '../types/console';
import { soundEngine } from '../utils/sound';

interface BabyItem {
  id: string;
  name: string;
  emoji: string;
  mult: number;
  group: 'care' | 'royal';
  bgClass: string;
}

const BABY_ITEMS: BabyItem[] = [
  { id: 'botol', name: 'Botol Susu', emoji: '🍼', mult: 5, group: 'care', bgClass: 'from-sky-400 to-blue-500' },
  { id: 'dot', name: 'Dot Bayi', emoji: '🩷', mult: 5, group: 'care', bgClass: 'from-pink-400 to-rose-500' },
  { id: 'bebek', name: 'Bebek Karet', emoji: '🐥', mult: 5, group: 'care', bgClass: 'from-amber-300 to-yellow-500' },
  { id: 'kereta', name: 'Stroller', emoji: '🛒', mult: 5, group: 'care', bgClass: 'from-teal-400 to-emerald-500' },
  { id: 'teddy', name: 'Teddy Bear', emoji: '🧸', mult: 10, group: 'royal', bgClass: 'from-orange-400 to-amber-600' },
  { id: 'bintang', name: 'Bintang', emoji: '🌟', mult: 15, group: 'royal', bgClass: 'from-indigo-400 to-violet-600' },
  { id: 'mahkota', name: 'Mahkota', emoji: '👑', mult: 25, group: 'royal', bgClass: 'from-yellow-400 to-orange-500' },
  { id: 'keranjang', name: 'Keranjang Emas', emoji: '🧺', mult: 45, group: 'royal', bgClass: 'from-fuchsia-500 to-pink-600' },
];

const CHIPS = [10, 50, 100, 500];

export const GreedyBaby: React.FC<GameProps> = ({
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
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const [winnerIdx, setWinnerIdx] = useState<number | null>(null);
  const [comboNote, setComboNote] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState('Pilih koin lalu pasang di karakter favorit sebelum Putar!');
  const [history, setHistory] = useState<BabyItem[]>([BABY_ITEMS[0], BABY_ITEMS[4], BABY_ITEMS[2], BABY_ITEMS[6]]);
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
      setComboNote('');
      setStatusMsg('Papan taruhan dibersihkan. Silakan pasang taruhan!');
    }
  }, [restartSignal]);

  const totalBet = Object.values(bets).reduce((a, b) => a + b, 0);

  const placeBet = (itemId: string) => {
    if (isSpinning) return;
    if (balanceRef.current - totalBet < selectedChip) {
      soundEngine.playHit();
      setStatusMsg('Saldo tidak cukup untuk menambah taruhan ini.');
      return;
    }
    soundEngine.playClick();
    setBets((prev) => ({
      ...prev,
      [itemId]: (prev[itemId] || 0) + selectedChip,
    }));
  };

  const clearBets = () => {
    if (isSpinning) return;
    soundEngine.playClick();
    setBets({});
  };

  const repeatBets = () => {
    if (isSpinning) return;
    const sum = Object.values(lastBets).reduce((a, b) => a + b, 0);
    if (sum === 0) return;
    if (balanceRef.current < sum) {
      soundEngine.playHit();
      setStatusMsg('Saldo tidak cukup untuk mengulang taruhan sebelumnya.');
      return;
    }
    soundEngine.playClick();
    setBets({ ...lastBets });
  };

  const pickWeightedIndex = (): number => {
    const weights = [24, 24, 24, 24, 14, 10, 6, 3];
    const totalW = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * totalW;
    for (let i = 0; i < weights.length; i++) {
      r -= weights[i];
      if (r <= 0) return i;
    }
    return 0;
  };

  const startSpin = () => {
    if (isSpinning) return;
    if (totalBet <= 0) {
      soundEngine.playHit();
      setStatusMsg('Pasang minimal 1 taruhan pada ikon Greedy Baby!');
      return;
    }
    if (balanceRef.current < totalBet) {
      soundEngine.playHit();
      setStatusMsg('Saldo koin tidak mencukupi!');
      return;
    }

    const activeBetsSnapshot = { ...bets };
    setLastBets(activeBetsSnapshot);
    const nextBal = balanceRef.current - totalBet;
    balanceRef.current = nextBal;
    onBalanceChange(nextBal, -totalBet, 'Greedy Baby Taruhan');
    onGameStart();

    setIsSpinning(true);
    setWinnerIdx(null);
    setComboNote('');
    setStatusMsg('Lampu berputar... menantikan pilihan karakter Voice Party!');

    const targetIdx = pickWeightedIndex();
    const isPartyCombo = Math.random() < 0.12;
    const totalSteps = 24 + ((targetIdx - activeIdx + 8) % 8);
    let step = 0;

    const tick = () => {
      step += 1;
      const current = (activeIdx + step) % 8;
      setActiveIdx(current);
      soundEngine.playSpinTick();

      if (step < totalSteps) {
        const progress = step / totalSteps;
        const delay = 45 + Math.pow(progress, 2.2) * 210;
        timerRef.current = window.setTimeout(tick, delay);
      } else {
        setIsSpinning(false);
        setWinnerIdx(targetIdx);
        const winItem = BABY_ITEMS[targetIdx];
        setHistory((prev) => [winItem, ...prev.slice(0, 9)]);

        let payout = (activeBetsSnapshot[winItem.id] || 0) * winItem.mult;
        let partyMsg = '';
        if (isPartyCombo && winItem.group === 'care') {
          const careBonus = BABY_ITEMS.filter((x) => x.group === 'care').reduce(
            (acc, item) => acc + (activeBetsSnapshot[item.id] || 0) * 3,
            0
          );
          if (careBonus > 0) {
            payout += careBonus;
            partyMsg = ' · BONUS PARTY PERLENGKAPAN BAYI!';
          }
        }

        setComboNote(partyMsg);
        if (payout > 0) {
          const updatedBal = balanceRef.current + payout;
          balanceRef.current = updatedBal;
          onBalanceChange(updatedBal, payout, `Greedy Baby Menang ${winItem.name} (${winItem.mult}x)`);
          const nextScore = sessionScore + payout;
          setSessionScore(nextScore);
          onScoreChange(nextScore);
          if (winItem.mult >= 25) soundEngine.playJackpot();
          else soundEngine.playWin();
          setStatusMsg(`Selamat! ${winItem.emoji} ${winItem.name} (${winItem.mult}x) menang +${payout.toLocaleString('id-ID')} koin!${partyMsg}`);
          onGameOver(nextScore, payout);
        } else {
          soundEngine.playPop();
          setStatusMsg(`Hasil: ${winItem.emoji} ${winItem.name} (${winItem.mult}x). Pasang lagi di putaran berikutnya!`);
        }
      }
    };

    timerRef.current = window.setTimeout(tick, 55);
  };

  return (
    <div className="w-full max-w-xl rounded-2xl border border-pink-400/30 bg-gradient-to-b from-[#2E1E44] via-[#251738] to-[#191028] p-4 sm:p-5 shadow-2xl space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-pink-300/15">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-pink-400 to-amber-300 flex items-center justify-center text-xl shadow-md">
            🍼
          </div>
          <div>
            <h3 className="text-base font-extrabold text-pink-200 tracking-tight">GREEDY BABY</h3>
            <p className="text-[11px] text-pink-100/70">Voice Party Nursery Wheel · Hingga 45x</p>
          </div>
        </div>
        <div className="flex items-center gap-2 tabular-nums">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/35 border border-amber-300/30 text-amber-300 text-xs font-bold">
            <Coins className="w-3.5 h-3.5" /> {balance.toLocaleString('id-ID')}
          </span>
        </div>
      </div>

      {/* Recent Results Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <span className="text-[10px] font-semibold text-pink-200/70 shrink-0">Hasil:</span>
        {history.map((item, idx) => (
          <span
            key={`${item.id}-${idx}`}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold shrink-0 border ${
              idx === 0
                ? 'bg-pink-500/30 border-pink-300 text-white'
                : 'bg-black/25 border-white/10 text-pink-100/80'
            }`}
          >
            <span>{item.emoji}</span>
            <span className="tabular-nums">{item.mult}x</span>
          </span>
        ))}
      </div>

      {/* 8-Item Betting Grid (Wheel Ring + Center Pot) */}
      <div className="grid grid-cols-4 gap-2 sm:gap-2.5">
        {BABY_ITEMS.map((item, idx) => {
          const isLit = activeIdx === idx && isSpinning;
          const isWinner = winnerIdx === idx && !isSpinning;
          const currentBet = bets[item.id] || 0;
          return (
            <button
              key={item.id}
              type="button"
              disabled={isSpinning}
              onClick={() => placeBet(item.id)}
              className={`relative rounded-xl p-2.5 border-2 flex flex-col items-center justify-center transition-all cursor-pointer select-none ${
                isWinner
                  ? 'border-amber-300 bg-gradient-to-b from-amber-400/35 to-pink-500/30 scale-[1.04] shadow-lg shadow-amber-400/30'
                  : isLit
                    ? 'border-cyan-300 bg-cyan-400/25 scale-[1.03] shadow-lg shadow-cyan-400/25'
                    : currentBet > 0
                      ? 'border-pink-400 bg-pink-500/15'
                      : 'border-white/15 bg-white/5 hover:bg-white/10'
              }`}
            >
              <span className="absolute top-1.5 right-1.5 text-[10px] font-black px-1.5 py-0.5 rounded bg-black/45 text-amber-300 tabular-nums">
                {item.mult}x
              </span>
              <div
                className={`w-11 h-11 rounded-full bg-gradient-to-br ${item.bgClass} flex items-center justify-center text-2xl shadow-inner mt-2`}
              >
                {item.emoji}
              </div>
              <span className="mt-1.5 text-[11px] font-bold text-white truncate max-w-full">{item.name}</span>
              <span
                className={`mt-1 text-[10px] font-bold tabular-nums px-2 py-0.5 rounded-full ${
                  currentBet > 0 ? 'bg-amber-400 text-slate-950' : 'bg-black/30 text-slate-400'
                }`}
              >
                {currentBet > 0 ? currentBet.toLocaleString('id-ID') : 'Pasang'}
              </span>
            </button>
          );
        })}
      </div>

      {/* Status & Combo */}
      <div className="rounded-xl bg-black/30 border border-pink-300/20 px-3 py-2 text-center text-xs text-pink-100">
        {comboNote && <Sparkles className="w-3.5 h-3.5 inline mr-1 text-amber-300" />}
        {statusMsg}
      </div>

      {/* Chip Selector & Action Row */}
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
                  ? 'bg-gradient-to-b from-amber-300 to-amber-500 text-slate-950 border-white scale-105 shadow-lg'
                  : 'bg-purple-950/80 text-amber-200 border-amber-400/40 hover:border-amber-300'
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
            onClick={clearBets}
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-40 text-xs font-semibold text-rose-200 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" /> Hapus
          </button>
          <button
            type="button"
            disabled={isSpinning || totalBet === 0}
            onClick={startSpin}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-pink-500 to-amber-400 hover:from-pink-400 hover:to-amber-300 disabled:opacity-45 text-slate-950 font-extrabold text-xs shadow-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            {isSpinning ? 'Memutar...' : `Putar (${totalBet.toLocaleString('id-ID')})`}
          </button>
        </div>
      </div>
    </div>
  );
};
