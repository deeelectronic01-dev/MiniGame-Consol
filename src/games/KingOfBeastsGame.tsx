import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Menu, Wifi, Users, Plus, Clock, X } from 'lucide-react';
import { GameProps } from '../types/console';
import { soundEngine } from '../utils/sound';

type BeastId = 'singa' | 'leopard' | 'harimau';

const BEASTS: { id: BeastId; name: string; img: string }[] = [
  { id: 'singa', name: 'Singa', img: '/assets/game_parts/kb_lion.png' },
  { id: 'leopard', name: 'Macan Tutul', img: '/assets/game_parts/kb_leopard.png' },
  { id: 'harimau', name: 'Harimau', img: '/assets/game_parts/kb_tiger.png' },
];

const MULTIPLIERS = [1, 1.2, 1.5, 2, 3];

const CHIPS = [
  { value: 10, bg: 'from-emerald-400 to-emerald-700' },
  { value: 30, bg: 'from-sky-400 to-blue-700' },
  { value: 100, bg: 'from-purple-400 to-purple-800' },
  { value: 300, bg: 'from-orange-400 to-amber-700' },
];

interface HistoryItem {
  beast: BeastId;
  mult: number;
}

export const KingOfBeastsGame: React.FC<GameProps> = ({
  balance,
  onBalanceChange,
  onScoreChange,
  onGameStart,
  onGameOver,
  restartSignal,
}) => {
  const [selectedChip, setSelectedChip] = useState(10);
  const [bets, setBets] = useState<Record<BeastId, number>>({ singa: 0, leopard: 0, harimau: 0 });
  const [lastBets, setLastBets] = useState<Record<BeastId, number>>({ singa: 0, leopard: 0, harimau: 0 });
  const [countdown, setCountdown] = useState(8);
  const [activeMultIdx, setActiveMultIdx] = useState(4);
  const [revealed, setRevealed] = useState(false);
  const [winnerBeast, setWinnerBeast] = useState<BeastId | null>(null);
  const [cardsVal, setCardsVal] = useState<Record<BeastId, number[]>>({
    singa: [0, 0, 0],
    leopard: [0, 0, 0],
    harimau: [0, 0, 0],
  });
  const [history, setHistory] = useState<HistoryItem[]>([
    { beast: 'singa', mult: 1.5 },
    { beast: 'singa', mult: 1.2 },
    { beast: 'harimau', mult: 1.5 },
    { beast: 'leopard', mult: 1.5 },
    { beast: 'harimau', mult: 2 },
    { beast: 'harimau', mult: 1.2 },
    { beast: 'leopard', mult: 1.5 },
  ]);
  const [statusText, setStatusText] = useState('Start betting');
  const [showInfo, setShowInfo] = useState(false);

  const balanceRef = useRef(balance);
  const betsRef = useRef(bets);
  const resolvingRef = useRef(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    balanceRef.current = balance;
  }, [balance]);

  useEffect(() => {
    betsRef.current = bets;
  }, [bets]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  useEffect(() => {
    if (restartSignal > 0) {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      resolvingRef.current = false;
      setRevealed(false);
      setWinnerBeast(null);
      setBets({ singa: 0, leopard: 0, harimau: 0 });
      setCountdown(8);
      setStatusText('Start betting');
    }
  }, [restartSignal]);

  const totalBet = bets.singa + bets.leopard + bets.harimau;

  const resolveRound = useCallback(() => {
    if (resolvingRef.current) return;
    const snap = { ...betsRef.current };
    const stake = snap.singa + snap.leopard + snap.harimau;
    if (stake <= 0) {
      setCountdown(8);
      return;
    }
    if (balanceRef.current < stake) {
      setStatusText('Saldo kurang!');
      return;
    }

    resolvingRef.current = true;
    onGameStart();
    setLastBets(snap);
    const afterBet = balanceRef.current - stake;
    balanceRef.current = afterBet;
    onBalanceChange(afterBet, -stake, 'King Of Beasts Taruhan');

    const roll3 = () => [2 + Math.floor(Math.random() * 9), 2 + Math.floor(Math.random() * 9), 2 + Math.floor(Math.random() * 9)];
    const rolled: Record<BeastId, number[]> = {
      singa: roll3(),
      leopard: roll3(),
      harimau: roll3(),
    };
    const sum = (arr: number[]) => arr.reduce((a, b) => a + b, 0);
    let best: BeastId = 'singa';
    if (sum(rolled.leopard) > sum(rolled[best])) best = 'leopard';
    if (sum(rolled.harimau) > sum(rolled[best])) best = 'harimau';

    const mIdx = Math.floor(Math.random() * MULTIPLIERS.length);
    const roundMult = MULTIPLIERS[mIdx];

    setActiveMultIdx(mIdx);
    setCardsVal(rolled);
    setWinnerBeast(best);
    setRevealed(true);
    setHistory((h) => [{ beast: best, mult: roundMult }, ...h.slice(0, 6)]);

    const stakeOnWin = snap[best] || 0;
    const payout = Math.round(stakeOnWin * 2 * roundMult);

    if (payout > 0) {
      const nb = balanceRef.current + payout;
      balanceRef.current = nb;
      onBalanceChange(nb, payout, `King Of Beasts Menang ${best} (${roundMult}x)`);
      onScoreChange(payout);
      onGameOver(payout, payout);
      soundEngine.playWin();
      setStatusText(`${BEASTS.find((b) => b.id === best)?.name} MENANG x${roundMult}! +${payout}`);
    } else {
      soundEngine.playPop();
      onGameOver(0, 0);
      setStatusText(`${BEASTS.find((b) => b.id === best)?.name} menang (x${roundMult})`);
    }

    timerRef.current = window.setTimeout(() => {
      resolvingRef.current = false;
      setRevealed(false);
      setWinnerBeast(null);
      setBets({ singa: 0, leopard: 0, harimau: 0 });
      setCountdown(8);
      setStatusText('Start betting');
    }, 2200);
  }, [onBalanceChange, onGameOver, onGameStart, onScoreChange]);

  useEffect(() => {
    const iv = window.setInterval(() => {
      if (resolvingRef.current) return;
      setCountdown((prev) => {
        if (prev <= 1) {
          const stake = betsRef.current.singa + betsRef.current.leopard + betsRef.current.harimau;
          if (stake > 0) window.setTimeout(() => resolveRound(), 0);
          return 8;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(iv);
  }, [resolveRound]);

  const placeBet = (id: BeastId) => {
    if (resolvingRef.current) return;
    if (balanceRef.current - totalBet < selectedChip) {
      soundEngine.playHit();
      setStatusText('Saldo koin tidak cukup!');
      return;
    }
    soundEngine.playClick();
    setBets((prev) => ({ ...prev, [id]: prev[id] + selectedChip }));
  };

  return (
    <div className="relative w-full max-w-[420px] mx-auto rounded-2xl overflow-hidden border-2 border-amber-500/50 bg-gradient-to-b from-[#661216] via-[#4a0b0e] to-[#2e0608] text-white shadow-2xl select-none">
      {/* Top Bar */}
      <div className="flex items-center justify-between px-3 py-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowInfo((v) => !v)}
            className="w-8 h-8 rounded-full bg-emerald-700 border border-amber-300 flex items-center justify-center cursor-pointer"
          >
            <Menu className="w-4 h-4 text-white" />
          </button>
          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-orange-300">
            <Wifi className="w-3.5 h-3.5" /> 281/ms
          </span>
        </div>

        <div className="flex flex-col items-center">
          <div className="w-8 h-8 rounded-full bg-amber-400 border-2 border-amber-200 text-slate-950 font-black text-sm flex items-center justify-center shadow">
            {countdown}
          </div>
          <span className="text-[11px] font-bold text-amber-100 mt-0.5">{statusText}</span>
        </div>

        <div className="flex items-center gap-1.5 bg-black/50 border border-amber-400 rounded-full pl-2 pr-1 py-0.5">
          <span className="text-xs font-bold tabular-nums text-amber-100">
            {balance.toLocaleString('id-ID')}
          </span>
          <span className="w-5 h-5 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center">
            <Plus className="w-3.5 h-3.5 stroke-[3]" />
          </span>
        </div>
      </div>

      {/* Player count badge */}
      <div className="px-3 -mt-2 mb-1 flex items-center justify-between">
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-black/40 border border-amber-300/30 text-[10px] font-bold">
          <Users className="w-3 h-3 text-amber-300" /> 14
        </span>
        {totalBet > 0 && !revealed && (
          <button
            type="button"
            onClick={resolveRound}
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black cursor-pointer shadow"
          >
            <Clock className="w-3 h-3" /> Adu Kartu
          </button>
        )}
      </div>

      {/* 3 Tall Beast Columns with Real Medallions & Real Ornate Cards */}
      <div className="grid grid-cols-3 gap-2 px-2.5">
        {BEASTS.map((beast) => {
          const isWin = revealed && winnerBeast === beast.id;
          const bAmt = bets[beast.id];
          return (
            <button
              key={beast.id}
              type="button"
              onClick={() => placeBet(beast.id)}
              className={`rounded-2xl border-2 p-1.5 flex flex-col items-center transition-all cursor-pointer ${
                isWin
                  ? 'border-amber-300 bg-amber-500/20 ring-2 ring-amber-300'
                  : bAmt > 0
                    ? 'border-amber-400 bg-black/40'
                    : 'border-amber-500/50 bg-black/30 hover:bg-black/40'
              }`}
            >
              <img
                src={beast.img}
                alt={beast.name}
                className="w-24 h-24 rounded-full object-cover shadow-lg border-2 border-amber-400/70"
                draggable={false}
              />

              {/* 3 Brown Cards */}
              <div className="flex items-center justify-center gap-0.5 -mt-3 relative z-10 my-1">
                {[0, 1, 2].map((i) =>
                  revealed ? (
                    <div
                      key={i}
                      className="w-7 h-10 rounded border bg-amber-50 border-amber-500 text-slate-900 flex items-center justify-center text-xs font-black shadow"
                    >
                      {cardsVal[beast.id][i]}
                    </div>
                  ) : (
                    <img
                      key={i}
                      src="/assets/game_parts/kb_card_back.png"
                      alt="Card"
                      className="w-7 h-10 rounded object-cover border border-amber-200/70 shadow"
                      draggable={false}
                    />
                  )
                )}
              </div>

              <div className="w-full py-0.5 bg-[#7c2d12] border-y border-amber-400/50 text-center text-[11px] font-black text-white">
                1:2
              </div>

              <div className="h-11 w-full flex flex-wrap items-center justify-center gap-1 p-1">
                {bAmt > 0 ? (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500 border border-white text-[10px] font-black text-white shadow">
                    {bAmt}
                  </span>
                ) : (
                  <span className="text-[9px] text-amber-200/45">{beast.name}</span>
                )}
              </div>

              <div className="w-full py-0.5 rounded bg-[#7f1d1d] border border-amber-400/40 text-center text-xs font-black tabular-nums">
                {bAmt}
              </div>
            </button>
          );
        })}
      </div>

      {/* Horizontal Multiplier Bar X1 | X1.2 | X1.5 | X2 | X3 */}
      <div className="mx-2.5 mt-2 grid grid-cols-5 rounded-lg border-2 border-amber-400 bg-[#3a090d] overflow-hidden">
        {MULTIPLIERS.map((m, idx) => (
          <div
            key={m}
            className={`py-1.5 text-center text-xs font-black transition-all ${
              activeMultIdx === idx
                ? 'bg-gradient-to-b from-blue-500 to-indigo-700 text-amber-200 ring-2 ring-amber-300'
                : 'text-lime-400 border-r border-amber-500/30 last:border-r-0'
            }`}
          >
            X{m}
          </div>
        ))}
      </div>

      {/* Bottom 4 Colored Chips + BET AGIN */}
      <div className="flex items-center justify-between px-3 py-2">
        <div className="flex items-center gap-2">
          {CHIPS.map((c) => (
            <button
              key={c.value}
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setSelectedChip(c.value);
              }}
              className={`w-10 h-10 rounded-full border-[3px] border-dashed border-white bg-gradient-to-b ${c.bg} text-[10px] font-black text-white shadow cursor-pointer transition-transform ${
                selectedChip === c.value ? 'scale-110 ring-2 ring-amber-300' : 'opacity-85'
              }`}
            >
              {c.value}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            if (totalBet > 0) {
              resolveRound();
              return;
            }
            const sum = lastBets.singa + lastBets.leopard + lastBets.harimau;
            if (sum > 0 && balanceRef.current >= sum) {
              soundEngine.playClick();
              setBets({ ...lastBets });
            }
          }}
          className="px-3.5 py-2 rounded-lg bg-gradient-to-b from-emerald-400 to-emerald-700 border border-amber-200 text-slate-950 font-black text-xs leading-tight shadow cursor-pointer"
        >
          <div>{totalBet > 0 ? 'ADU KARTU' : 'BET AGIN'}</div>
          <div className="text-[10px] tabular-nums">{totalBet}</div>
        </button>
      </div>

      {/* Bottom History Strip with Real Beast Portraits */}
      <div className="bg-[#a16207]/60 border-t border-amber-400/50 px-2.5 py-1 flex items-center justify-around overflow-x-auto">
        {history.map((h, i) => {
          const b = BEASTS.find((x) => x.id === h.beast)!;
          return (
            <div key={i} className="relative flex flex-col items-center shrink-0">
              {i === 0 && (
                <span className="absolute -top-1 -left-1 z-10 px-1 rounded bg-emerald-500 text-[7px] font-black text-slate-950">
                  NEW!
                </span>
              )}
              <img src={b.img} alt={b.name} className="w-7 h-7 rounded-full object-cover border border-amber-300" draggable={false} />
              <span className="text-[9px] font-black text-lime-300 leading-none mt-0.5">x{h.mult}</span>
            </div>
          );
        })}
      </div>

      {showInfo && (
        <div className="absolute inset-0 z-30 bg-black/85 p-4 flex items-center justify-center">
          <div className="rounded-xl border border-amber-400 bg-[#4a0b0e] p-4 space-y-2 text-xs">
            <div className="flex justify-between items-center">
              <strong className="text-amber-300">King Of Beasts</strong>
              <button type="button" onClick={() => setShowInfo(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-amber-100">
              Pasang chip pada Singa, Macan Tutul, atau Harimau (1:2). Saat ronde dibuka, 3 kartu tiap buas diadu dan
              pengali X1 – X3 menggandakan hadiah!
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
