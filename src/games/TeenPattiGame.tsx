import React, { useState, useEffect, useRef, useCallback } from 'react';
import { HelpCircle, RotateCcw, Users, Play, X } from 'lucide-react';
import { GameProps } from '../types/console';
import { soundEngine } from '../utils/sound';

interface PlayingCard {
  rank: number;
  suit: '♠' | '♥' | '♦' | '♣';
}

type BannerId = 'wolf' | 'lion' | 'fish';

const BANNERS: { id: BannerId; label: string; shieldImg: string }[] = [
  { id: 'wolf', label: 'Serigala', shieldImg: '/assets/game_parts/tp_shield_wolf.png' },
  { id: 'lion', label: 'Singa Emas', shieldImg: '/assets/game_parts/tp_shield_lion.png' },
  { id: 'fish', label: 'Ikan Hijau', shieldImg: '/assets/game_parts/tp_shield_fish.png' },
];

const CHIPS = [
  { value: 10, bg: 'from-emerald-400 to-emerald-700 border-white' },
  { value: 25, bg: 'from-sky-400 to-blue-700 border-white' },
  { value: 50, bg: 'from-purple-400 to-purple-800 border-white' },
  { value: 100, bg: 'from-rose-400 to-red-700 border-white' },
  { value: 250, bg: 'from-amber-600 to-stone-800 border-white' },
  { value: 500, bg: 'from-yellow-300 to-amber-600 border-white' },
];

const SUITS: PlayingCard['suit'][] = ['♠', '♥', '♦', '♣'];
const RANK_TEXT = (r: number) => (r === 14 ? 'A' : r === 13 ? 'K' : r === 12 ? 'Q' : r === 11 ? 'J' : String(r));

const createDeck = (): PlayingCard[] => {
  const deck: PlayingCard[] = [];
  for (const suit of SUITS) {
    for (let rank = 2; rank <= 14; rank++) deck.push({ rank, suit });
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
};

const evaluateHand = (cards: PlayingCard[]): { tier: number; tie: number[]; label: string } => {
  const ranks = [...cards].map((c) => c.rank).sort((a, b) => b - a);
  const sameSuit = cards[0].suit === cards[1].suit && cards[1].suit === cards[2].suit;
  const isSeq =
    (ranks[0] - ranks[1] === 1 && ranks[1] - ranks[2] === 1) ||
    (ranks[0] === 14 && ranks[1] === 3 && ranks[2] === 2);
  const seqHigh = ranks[0] === 14 && ranks[1] === 3 ? 3 : ranks[0];
  if (ranks[0] === ranks[1] && ranks[1] === ranks[2]) return { tier: 6, tie: ranks, label: 'Trail' };
  if (sameSuit && isSeq) return { tier: 5, tie: [seqHigh], label: 'Pure Seq' };
  if (isSeq) return { tier: 4, tie: [seqHigh], label: 'Sequence' };
  if (sameSuit) return { tier: 3, tie: ranks, label: 'Color' };
  if (ranks[0] === ranks[1] || ranks[1] === ranks[2]) return { tier: 2, tie: [ranks[1], ranks[0]], label: 'Pair' };
  return { tier: 1, tie: ranks, label: 'High' };
};

const compareHands = (a: PlayingCard[], b: PlayingCard[]) => {
  const ea = evaluateHand(a);
  const eb = evaluateHand(b);
  if (ea.tier !== eb.tier) return ea.tier - eb.tier;
  for (let i = 0; i < 3; i++) {
    if ((ea.tie[i] || 0) !== (eb.tie[i] || 0)) return (ea.tie[i] || 0) - (eb.tie[i] || 0);
  }
  return 0;
};

export const TeenPattiGame: React.FC<GameProps> = ({
  balance,
  onBalanceChange,
  onScoreChange,
  onGameStart,
  onGameOver,
  restartSignal,
}) => {
  const [chip, setChip] = useState(10);
  const [bets, setBets] = useState<Record<BannerId, number>>({ wolf: 0, lion: 0, fish: 0 });
  const [lastBets, setLastBets] = useState<Record<BannerId, number>>({ wolf: 0, lion: 0, fish: 0 });
  const [pots] = useState<Record<BannerId, number>>({ wolf: 420, lion: 680, fish: 510 });
  const [countdown, setCountdown] = useState(22);
  const [revealed, setRevealed] = useState(false);
  const [hands, setHands] = useState<Record<BannerId, PlayingCard[]>>({ wolf: [], lion: [], fish: [] });
  const [winner, setWinner] = useState<BannerId | null>(null);
  const [history, setHistory] = useState<BannerId[]>(['lion', 'lion', 'fish', 'lion', 'lion', 'fish', 'fish', 'fish']);
  const [statusMsg, setStatusMsg] = useState('Pilih chip lalu ketuk perisai Serigala / Singa / Ikan');
  const [showHelp, setShowHelp] = useState(false);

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
      setWinner(null);
      setBets({ wolf: 0, lion: 0, fish: 0 });
      setCountdown(22);
      setStatusMsg('Pilih chip lalu ketuk perisai Serigala / Singa / Ikan');
    }
  }, [restartSignal]);

  const totalBet = bets.wolf + bets.lion + bets.fish;

  const dealAndResolve = useCallback(() => {
    if (resolvingRef.current) return;
    const snap = { ...betsRef.current };
    const stake = snap.wolf + snap.lion + snap.fish;
    if (stake <= 0) {
      setCountdown(22);
      return;
    }
    if (balanceRef.current < stake) {
      setStatusMsg('Saldo koin tidak cukup!');
      return;
    }

    resolvingRef.current = true;
    onGameStart();
    setLastBets(snap);
    const afterBet = balanceRef.current - stake;
    balanceRef.current = afterBet;
    onBalanceChange(afterBet, -stake, '3 Card Poker Taruhan');

    const deck = createDeck();
    const dealt: Record<BannerId, PlayingCard[]> = {
      wolf: deck.slice(0, 3),
      lion: deck.slice(3, 6),
      fish: deck.slice(6, 9),
    };
    setHands(dealt);

    let best: BannerId = 'wolf';
    if (compareHands(dealt.lion, dealt[best]) > 0) best = 'lion';
    if (compareHands(dealt.fish, dealt[best]) > 0) best = 'fish';

    const evalWin = evaluateHand(dealt[best]);
    setRevealed(true);
    setWinner(best);
    setHistory((h) => [best, ...h.slice(0, 7)]);

    const stakeOnWin = snap[best] || 0;
    const mult = evalWin.tier >= 5 ? 4 : evalWin.tier === 4 ? 3.2 : 2.8;
    const payout = Math.round(stakeOnWin * mult);

    if (payout > 0) {
      const nb = balanceRef.current + payout;
      balanceRef.current = nb;
      onBalanceChange(nb, payout, `3 Card Poker Menang ${best} (${evalWin.label})`);
      onScoreChange(payout);
      onGameOver(payout, payout);
      soundEngine.playWin();
      setStatusMsg(`${BANNERS.find((b) => b.id === best)?.label} MENANG (${evalWin.label})! +${payout}`);
    } else {
      soundEngine.playPop();
      onGameOver(0, 0);
      setStatusMsg(`${BANNERS.find((b) => b.id === best)?.label} menang (${evalWin.label}). Pasang ronde baru!`);
    }

    timerRef.current = window.setTimeout(() => {
      resolvingRef.current = false;
      setRevealed(false);
      setWinner(null);
      setBets({ wolf: 0, lion: 0, fish: 0 });
      setCountdown(22);
    }, 2400);
  }, [onBalanceChange, onGameOver, onGameStart, onScoreChange]);

  useEffect(() => {
    const iv = window.setInterval(() => {
      if (resolvingRef.current) return;
      setCountdown((prev) => {
        if (prev <= 1) {
          if (betsRef.current.wolf + betsRef.current.lion + betsRef.current.fish > 0) {
            window.setTimeout(() => dealAndResolve(), 0);
          }
          return 22;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(iv);
  }, [dealAndResolve]);

  const placeBet = (id: BannerId) => {
    if (resolvingRef.current) return;
    if (balanceRef.current - totalBet < chip) {
      soundEngine.playHit();
      setStatusMsg('Saldo koin tidak cukup!');
      return;
    }
    soundEngine.playClick();
    setBets((prev) => ({ ...prev, [id]: prev[id] + chip }));
  };

  return (
    <div className="relative w-full max-w-[420px] mx-auto rounded-2xl overflow-hidden border-2 border-purple-400/50 bg-gradient-to-b from-[#4f1280] via-[#7c1fa2] to-[#34095c] text-white shadow-2xl select-none">
      {/* Real 3 CARD POKER Marquee Header + Live Countdown */}
      <div className="relative w-full">
        <img
          src="/assets/game_parts/tp_header.jpg"
          alt="3 CARD POKER"
          className="w-full h-auto block"
          draggable={false}
        />
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 px-4 py-0.5 rounded-md bg-[#20124d]/95 border border-sky-400/70 text-xs font-bold text-white shadow">
          hitung mundur: {countdown}s
        </div>
        <button
          type="button"
          onClick={() => setShowHelp((v) => !v)}
          className="absolute top-3 right-2 w-7 h-7 rounded-full bg-fuchsia-700/85 border border-fuchsia-200 flex items-center justify-center cursor-pointer"
        >
          <HelpCircle className="w-4 h-4" />
        </button>
      </div>

      {/* History Banner Strip with Real Shield Crops */}
      <div className="flex items-center justify-between px-3 py-1 bg-black/25">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {history.map((id, idx) => {
            const b = BANNERS.find((x) => x.id === id)!;
            return (
              <div key={idx} className="relative flex flex-col items-center shrink-0">
                <img src={b.shieldImg} alt={b.label} className="w-6 h-6 object-contain" draggable={false} />
                {idx === 0 && (
                  <span className="-mt-1 px-1 rounded bg-black/85 text-[8px] font-bold text-amber-300">Last</span>
                )}
              </div>
            );
          })}
        </div>
        <span className="text-[10px] font-bold text-slate-200 px-2 py-0.5 rounded-full bg-black/40">lainnya &gt;</span>
      </div>

      {/* 3 Columns: Real Closed Purple Cards + Pot/Me + Real Cropped Shields */}
      <div className="grid grid-cols-3 gap-2 px-3 pt-2 pb-1">
        {BANNERS.map((b) => {
          const isWin = revealed && winner === b.id;
          const cards = hands[b.id];
          return (
            <button
              key={b.id}
              type="button"
              disabled={resolvingRef.current}
              onClick={() => placeBet(b.id)}
              className="flex flex-col items-center gap-1.5 cursor-pointer group"
            >
              <div
                className={`w-full rounded-xl p-2 bg-purple-400/20 border transition-all ${
                  isWin
                    ? 'border-amber-300 ring-2 ring-amber-300 bg-amber-500/20'
                    : bets[b.id] > 0
                      ? 'border-amber-300/80'
                      : 'border-white/15 group-hover:bg-purple-400/30'
                }`}
              >
                <div className="flex justify-center -space-x-2 mb-1.5">
                  {[0, 1, 2].map((i) =>
                    revealed && cards[i] ? (
                      <div
                        key={i}
                        className="w-8 h-12 rounded bg-white border border-amber-400 flex flex-col items-center justify-center text-[10px] font-black shadow"
                      >
                        <span className={cards[i].suit === '♥' || cards[i].suit === '♦' ? 'text-red-600' : 'text-slate-900'}>
                          {RANK_TEXT(cards[i].rank)}
                        </span>
                        <span className={cards[i].suit === '♥' || cards[i].suit === '♦' ? 'text-red-600' : 'text-slate-900'}>
                          {cards[i].suit}
                        </span>
                      </div>
                    ) : (
                      <img
                        key={i}
                        src="/assets/game_parts/tp_card_back.png"
                        alt="Card"
                        className="w-8 h-12 rounded object-cover border border-white/60 shadow"
                        draggable={false}
                      />
                    )
                  )}
                </div>
                <div className="text-[11px] font-bold text-white leading-tight">Pot:{pots[b.id] + bets[b.id]}</div>
                <div className="text-[11px] font-bold text-amber-300 leading-tight">Me:{bets[b.id]}</div>
              </div>

              <img
                src={b.shieldImg}
                alt={b.label}
                className={`w-22 h-22 object-contain transition-transform group-active:scale-95 ${
                  isWin ? 'drop-shadow-[0_0_12px_rgba(251,191,36,0.9)]' : ''
                }`}
                draggable={false}
              />
            </button>
          );
        })}
      </div>

      {/* Players Row & Instant Buka Action */}
      <div className="flex items-center justify-between px-3 py-1">
        <div className="flex items-center gap-1.5">
          {['P1', 'P2', 'P3', 'P4', 'P5'].map((p, idx) => (
            <span
              key={p}
              className="w-7 h-7 rounded-full bg-purple-950 border border-amber-300/60 flex items-center justify-center text-[9px] font-black text-amber-200"
            >
              {idx + 1}
            </span>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          {totalBet > 0 && !revealed && (
            <button
              type="button"
              onClick={dealAndResolve}
              className="px-2.5 py-1 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black inline-flex items-center gap-1 shadow cursor-pointer"
            >
              <Play className="w-3 h-3 fill-current" /> Buka ({totalBet})
            </button>
          )}
          <span className="px-2 py-1 rounded-lg bg-purple-950/80 border border-purple-400/40 text-[10px] inline-flex items-center gap-1">
            <Users className="w-3 h-3 text-fuchsia-300" /> 3
          </span>
        </div>
      </div>

      <p className="text-center text-[10px] font-semibold text-amber-200 pb-1">{statusMsg}</p>

      {/* Bottom Dark Rail */}
      <div className="bg-[#181622] px-2.5 py-2 flex items-center justify-between gap-1 border-t border-white/10">
        <div className="flex items-center gap-1 bg-black/55 border border-amber-400/50 rounded-full px-2 py-1 shrink-0">
          <span className="w-3.5 h-3.5 rounded-full bg-amber-400 text-slate-950 text-[8px] font-black flex items-center justify-center">
            ★
          </span>
          <span className="text-[11px] font-bold tabular-nums text-amber-100">
            {balance.toLocaleString('id-ID')}
          </span>
        </div>

        <div className="flex items-center gap-1">
          {CHIPS.map((c) => (
            <button
              key={c.value}
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setChip(c.value);
              }}
              className={`w-8 h-8 rounded-full border-2 border-dashed bg-gradient-to-b ${c.bg} text-[9px] font-black text-white cursor-pointer transition-transform ${
                chip === c.value ? 'scale-110 ring-2 ring-amber-300' : 'opacity-80'
              }`}
            >
              {c.value}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            const sum = lastBets.wolf + lastBets.lion + lastBets.fish;
            if (sum > 0 && balanceRef.current >= sum) setBets({ ...lastBets });
          }}
          className="p-1.5 rounded-full bg-white/10 text-slate-200 cursor-pointer"
          title="Ulangi Taruhan"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>

      {showHelp && (
        <div className="absolute inset-0 z-30 bg-black/85 p-4 flex items-center justify-center">
          <div className="rounded-xl border border-purple-400 bg-[#34095c] p-4 space-y-2 text-xs">
            <div className="flex justify-between items-center">
              <strong className="text-amber-300">3 Card Poker · Teen Patti</strong>
              <button type="button" onClick={() => setShowHelp(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-purple-100">
              Pasang chip pada perisai Serigala, Singa Emas, atau Ikan Hijau. Saat hitungan mundur habis (atau tekan Buka),
              ketiga kubu mengadu peringkat 3 Card Poker!
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
