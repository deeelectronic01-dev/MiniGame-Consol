import React, { useState, useEffect, useRef } from 'react';
import { Coins, RotateCcw, Trash2, Sparkles, Play } from 'lucide-react';
import { GameProps } from '../types/console';
import { soundEngine } from '../utils/sound';

interface PartyItem {
  id: string;
  name: string;
  emoji: string;
  mult: number;
  tone: string;
}

interface PartyThemeConfig {
  title: string;
  subtitle: string;
  bonusLabel: string;
  bgGradient: string;
  borderCls: string;
  titleColor: string;
  items: PartyItem[];
}

const PartyWheelGame: React.FC<GameProps & { cfg: PartyThemeConfig }> = ({
  cfg,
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
  const [comboMult, setComboMult] = useState(1);
  const [statusMsg, setStatusMsg] = useState('Pilih chip dan pasang pada ikon pilihan sebelum putaran dimulai!');
  const [history, setHistory] = useState<PartyItem[]>(() => [cfg.items[7], cfg.items[0], cfg.items[4], cfg.items[2]]);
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
      setComboMult(1);
      setStatusMsg(`Meja ${cfg.title} direset. Silakan pasang taruhan!`);
    }
  }, [restartSignal, cfg.title]);

  const totalBet = Object.values(bets).reduce((a, b) => a + b, 0);

  const placeBet = (id: string) => {
    if (isSpinning) return;
    if (balanceRef.current - totalBet < selectedChip) {
      soundEngine.playHit();
      setStatusMsg('Koin tidak cukup untuk menambah taruhan.');
      return;
    }
    soundEngine.playClick();
    setBets((prev) => ({ ...prev, [id]: (prev[id] || 0) + selectedChip }));
  };

  const startSpin = () => {
    if (isSpinning || totalBet <= 0) return;
    if (balanceRef.current < totalBet) {
      soundEngine.playHit();
      setStatusMsg('Saldo koin tidak cukup!');
      return;
    }

    const snap = { ...bets };
    setLastBets(snap);
    const nb = balanceRef.current - totalBet;
    balanceRef.current = nb;
    onBalanceChange(nb, -totalBet, `${cfg.title} Taruhan`);
    onGameStart();

    setIsSpinning(true);
    setWinnerIdx(null);
    const bonus = Math.random() < 0.16 ? (Math.random() < 0.5 ? 2 : 3) : 1;
    setComboMult(bonus);
    setStatusMsg(bonus > 1 ? `${cfg.bonusLabel} ×${bonus} AKTIF! Roda berputar...` : 'Roda berputar...');

    const weights = [24, 24, 24, 24, 14, 10, 6, 3];
    const sumW = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * sumW;
    let targetIdx = 0;
    for (let i = 0; i < weights.length; i++) {
      r -= weights[i];
      if (r <= 0) {
        targetIdx = i;
        break;
      }
    }

    const totalSteps = 24 + ((targetIdx - activeIdx + 8) % 8);
    let step = 0;

    const tick = () => {
      step += 1;
      setActiveIdx((prev) => (prev + 1) % 8);
      soundEngine.playSpinTick();

      if (step < totalSteps) {
        const delay = step > totalSteps - 6 ? 120 + (step - (totalSteps - 6)) * 45 : 62;
        timerRef.current = window.setTimeout(tick, delay);
      } else {
        setIsSpinning(false);
        setWinnerIdx(targetIdx);
        const winItem = cfg.items[targetIdx];
        setHistory((prev) => [winItem, ...prev.slice(0, 7)]);

        const betOnWin = snap[winItem.id] || 0;
        const payout = betOnWin * winItem.mult * bonus;
        if (payout > 0) {
          const updatedBal = balanceRef.current + payout;
          balanceRef.current = updatedBal;
          onBalanceChange(updatedBal, payout, `${cfg.title} Menang ${winItem.name}`);
          const nextScore = sessionScore + payout;
          setSessionScore(nextScore);
          onScoreChange(nextScore);
          if (winItem.mult >= 25 || bonus > 1) soundEngine.playJackpot();
          else soundEngine.playWin();
          setStatusMsg(`Berhenti di ${winItem.emoji} ${winItem.name}! Hadiah +${payout.toLocaleString('id-ID')} koin!`);
          onGameOver(nextScore, payout);
        } else {
          soundEngine.playPop();
          setStatusMsg(`Berhenti di ${winItem.emoji} ${winItem.name} (${winItem.mult}x). Coba lagi!`);
        }
      }
    };

    timerRef.current = window.setTimeout(tick, 62);
  };

  return (
    <div className={`w-full max-w-2xl rounded-2xl border-2 ${cfg.borderCls} bg-gradient-to-b ${cfg.bgGradient} p-4 sm:p-5 shadow-2xl space-y-3.5`}>
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/10">
        <div>
          <h3 className={`text-base sm:text-lg font-black tracking-tight ${cfg.titleColor}`}>{cfg.title}</h3>
          <p className="text-[11px] text-slate-300">{cfg.subtitle}</p>
        </div>
        <div className="flex items-center gap-2 tabular-nums">
          {comboMult > 1 && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-400 text-slate-950 text-xs font-black">
              <Sparkles className="w-3.5 h-3.5" /> {cfg.bonusLabel} ×{comboMult}
            </span>
          )}
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/45 border border-amber-300/35 text-amber-300 text-xs font-bold">
            <Coins className="w-3.5 h-3.5" /> {balance.toLocaleString('id-ID')}
          </span>
        </div>
      </div>

      {/* History Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <span className="text-[10px] text-slate-300/75 shrink-0">Hasil Terakhir:</span>
        {history.map((h, idx) => (
          <span
            key={`${h.id}-${idx}`}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-black/35 border border-white/10 text-xs shrink-0"
          >
            <span>{h.emoji}</span>
            <span className="text-[10px] font-bold text-amber-300 tabular-nums">{h.mult}x</span>
          </span>
        ))}
      </div>

      {/* 8-Slot Arena Grid */}
      <div className="grid grid-cols-4 gap-2">
        {cfg.items.map((item, idx) => {
          const isActive = isSpinning && activeIdx === idx;
          const isWinner = !isSpinning && winnerIdx === idx;
          const betAmt = bets[item.id] || 0;
          return (
            <button
              key={item.id}
              type="button"
              disabled={isSpinning}
              onClick={() => placeBet(item.id)}
              className={`relative rounded-xl p-2.5 border-2 flex flex-col items-center justify-center gap-1 transition-all cursor-pointer select-none ${
                isWinner
                  ? 'border-amber-300 bg-amber-400/25 ring-2 ring-amber-300 scale-[1.03] shadow-lg'
                  : isActive
                    ? 'border-white bg-white/20 scale-[1.02]'
                    : betAmt > 0
                      ? 'border-amber-400/70 bg-black/45'
                      : 'border-white/15 bg-black/30 hover:bg-black/45'
              }`}
            >
              <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${item.tone} flex items-center justify-center text-2xl shadow-md`}>
                {item.emoji}
              </div>
              <span className="text-[11px] font-bold text-white truncate max-w-full">{item.name}</span>
              <span className="text-[10px] font-black text-amber-300 tabular-nums">{item.mult}x</span>
              {betAmt > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black tabular-nums shadow">
                  {betAmt}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="rounded-xl bg-black/40 border border-white/10 px-3 py-2 text-center text-xs text-slate-100">
        {statusMsg}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {[10, 50, 100, 500].map((c) => (
            <button
              key={c}
              type="button"
              disabled={isSpinning}
              onClick={() => {
                soundEngine.playClick();
                setSelectedChip(c);
              }}
              className={`w-9 h-9 rounded-full text-[11px] font-black tabular-nums border-2 cursor-pointer ${
                selectedChip === c
                  ? 'bg-amber-400 text-slate-950 border-white scale-105'
                  : 'bg-black/45 text-amber-200 border-amber-400/40'
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 ml-auto">
          <button
            type="button"
            disabled={isSpinning || Object.keys(lastBets).length === 0}
            onClick={() => {
              const s = Object.values(lastBets).reduce((a, b) => a + b, 0);
              if (s > 0 && balanceRef.current >= s) {
                soundEngine.playClick();
                setBets({ ...lastBets });
              }
            }}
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
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-300 via-amber-400 to-orange-500 hover:brightness-110 disabled:opacity-45 text-slate-950 font-black text-xs shadow-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            {isSpinning ? 'Berputar...' : `Putar (${totalBet.toLocaleString('id-ID')})`}
          </button>
        </div>
      </div>
    </div>
  );
};

export const LuxuryCar: React.FC<GameProps> = (props) => (
  <PartyWheelGame
    {...props}
    cfg={{
      title: 'LUXURY CAR',
      subtitle: 'Sirkuit Supercar VIP · 8 Emblem Mobil Mewah & Nitro Boost hingga 40x',
      bonusLabel: 'NITRO BOOST',
      bgGradient: 'from-[#2A0A12] via-[#1B0710] to-[#0D0409]',
      borderCls: 'border-rose-500/45',
      titleColor: 'text-rose-300',
      items: [
        { id: 'mini', name: 'Coupe', emoji: '🚗', mult: 5, tone: 'from-sky-500 to-blue-700' },
        { id: 'suv', name: 'SUV V8', emoji: '🚙', mult: 5, tone: 'from-emerald-500 to-teal-700' },
        { id: 'taxi', name: 'Drift GT', emoji: '🚕', mult: 5, tone: 'from-amber-400 to-orange-600' },
        { id: 'police', name: 'Interceptor', emoji: '🚓', mult: 5, tone: 'from-indigo-500 to-slate-800' },
        { id: 'rally', name: 'Rally Pro', emoji: '🚐', mult: 10, tone: 'from-violet-500 to-purple-800' },
        { id: 'pickup', name: 'Monster 4x4', emoji: '🛻', mult: 15, tone: 'from-orange-500 to-red-700' },
        { id: 'f1', name: 'Formula F1', emoji: '🏎️', mult: 25, tone: 'from-red-500 to-rose-700' },
        { id: 'crown_gt', name: 'Hypercar VIP', emoji: '🏁', mult: 40, tone: 'from-yellow-300 to-amber-600' },
      ],
    }}
  />
);

export const GreedySoccer: React.FC<GameProps> = (props) => (
  <PartyWheelGame
    {...props}
    cfg={{
      title: 'GREEDY SOCCER',
      subtitle: 'Pesta Stadion Sepak Bola · Perlengkapan Juara & Trofi Emas Kombo',
      bonusLabel: 'GOAL COMBO',
      bgGradient: 'from-[#063A26] via-[#04271A] to-[#02170F]',
      borderCls: 'border-emerald-400/45',
      titleColor: 'text-emerald-300',
      items: [
        { id: 'whistle', name: 'Peluit', emoji: '📯', mult: 5, tone: 'from-amber-400 to-yellow-600' },
        { id: 'drink', name: 'Isotonik', emoji: '🥤', mult: 5, tone: 'from-cyan-400 to-blue-600' },
        { id: 'glove', name: 'Sarung Kiper', emoji: '🧤', mult: 5, tone: 'from-emerald-400 to-green-700' },
        { id: 'jersey', name: 'Jersey Tim', emoji: '👕', mult: 5, tone: 'from-sky-500 to-indigo-700' },
        { id: 'boot', name: 'Sepatu Emas', emoji: '👟', mult: 10, tone: 'from-orange-400 to-amber-600' },
        { id: 'medal', name: 'Medali Liga', emoji: '🥇', mult: 15, tone: 'from-yellow-400 to-orange-600' },
        { id: 'ball', name: 'Bola Utama', emoji: '⚽', mult: 25, tone: 'from-slate-200 to-emerald-600' },
        { id: 'trophy', name: 'Piala Dunia', emoji: '🏆', mult: 45, tone: 'from-amber-300 to-yellow-600' },
      ],
    }}
  />
);

export const GreedyStar: React.FC<GameProps> = (props) => (
  <PartyWheelGame
    {...props}
    cfg={{
      title: 'GREEDY STAR',
      subtitle: 'Orbit Galaksi Astronot · Buah Kosmik & Bintang Super hingga 45x',
      bonusLabel: 'STAR BOOST',
      bgGradient: 'from-[#1F1246] via-[#130B2E] to-[#0A061A]',
      borderCls: 'border-purple-400/45',
      titleColor: 'text-purple-200',
      items: [
        { id: 'moon', name: 'Bulan Sabit', emoji: '🌙', mult: 5, tone: 'from-indigo-400 to-blue-700' },
        { id: 'planet', name: 'Saturnus', emoji: '🪐', mult: 5, tone: 'from-amber-400 to-orange-600' },
        { id: 'comet', name: 'Komet Biru', emoji: '☄️', mult: 5, tone: 'from-cyan-400 to-sky-700' },
        { id: 'ufo', name: 'Piring UFO', emoji: '🛸', mult: 5, tone: 'from-emerald-400 to-teal-700' },
        { id: 'rocket', name: 'Pesawat Orbit', emoji: '🚀', mult: 10, tone: 'from-rose-400 to-red-700' },
        { id: 'astro', name: 'Astronot', emoji: '🧑‍🚀', mult: 15, tone: 'from-violet-400 to-purple-700' },
        { id: 'galaxy', name: 'Galaksi Ungu', emoji: '🌌', mult: 25, tone: 'from-fuchsia-500 to-indigo-700' },
        { id: 'superstar', name: 'Bintang Super', emoji: '🌟', mult: 45, tone: 'from-yellow-300 to-amber-500' },
      ],
    }}
  />
);
