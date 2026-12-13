import React, { useState, useEffect, useRef } from 'react';
import { Coins, Flame, Shield, Play, RotateCcw, Trash2 } from 'lucide-react';
import { GameProps } from '../types/console';
import { soundEngine } from '../utils/sound';

interface DTCard {
  rank: number;
  suit: '♠' | '♥' | '♦' | '♣';
}

const SUITS: DTCard['suit'][] = ['♠', '♥', '♦', '♣'];
const draw = (): DTCard => ({
  rank: 1 + Math.floor(Math.random() * 13),
  suit: SUITS[Math.floor(Math.random() * 4)],
});

const rankStr = (r: number) => (r === 1 ? 'A' : r === 13 ? 'K' : r === 12 ? 'Q' : r === 11 ? 'J' : String(r));

export const DragonTigerGame: React.FC<GameProps> = ({
  balance,
  onBalanceChange,
  onScoreChange,
  onGameStart,
  onGameOver,
  restartSignal,
}) => {
  const [chip, setChip] = useState(50);
  const [bets, setBets] = useState<{ dragon: number; tie: number; tiger: number }>({ dragon: 0, tie: 0, tiger: 0 });
  const [lastBets, setLastBets] = useState<{ dragon: number; tie: number; tiger: number }>({ dragon: 0, tie: 0, tiger: 0 });
  const [dragonCard, setDragonCard] = useState<DTCard | null>(null);
  const [tigerCard, setTigerCard] = useState<DTCard | null>(null);
  const [isDealing, setIsDealing] = useState(false);
  const [history, setHistory] = useState<('N' | 'H' | 'S')[]>(['N', 'H', 'N', 'S', 'H']);
  const [statusMsg, setStatusMsg] = useState('Pasang chip di kubu Naga, Harimau, atau Seri (8:1) lalu tekan Duel!');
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
      setIsDealing(false);
      setBets({ dragon: 0, tie: 0, tiger: 0 });
      setDragonCard(null);
      setTigerCard(null);
      setStatusMsg('Arena Dragon & Tiger 2 direset.');
    }
  }, [restartSignal]);

  const totalBet = bets.dragon + bets.tie + bets.tiger;
  const lastBetSum = lastBets.dragon + lastBets.tie + lastBets.tiger;

  const place = (side: 'dragon' | 'tie' | 'tiger') => {
    if (isDealing) return;
    if (balanceRef.current - totalBet < chip) {
      soundEngine.playHit();
      setStatusMsg('Koin tidak cukup!');
      return;
    }
    soundEngine.playClick();
    setBets((prev) => ({ ...prev, [side]: prev[side] + chip }));
  };

  const deal = () => {
    if (isDealing || totalBet <= 0) return;
    if (balanceRef.current < totalBet) {
      soundEngine.playHit();
      setStatusMsg('Saldo koin tidak mencukupi!');
      return;
    }

    const snap = { ...bets };
    setLastBets(snap);
    const nb = balanceRef.current - totalBet;
    balanceRef.current = nb;
    onBalanceChange(nb, -totalBet, 'Dragon & Tiger 2 Taruhan');
    onGameStart();

    setIsDealing(true);
    setDragonCard(null);
    setTigerCard(null);
    soundEngine.playSpinTick();
    setStatusMsg('Membuka kartu Naga vs Harimau...');

    timerRef.current = window.setTimeout(() => {
      const dc = draw();
      const tc = draw();
      setDragonCard(dc);
      setTigerCard(tc);
      setIsDealing(false);

      let win = 0;
      let resTag: 'N' | 'H' | 'S' = 'S';
      if (dc.rank > tc.rank) {
        resTag = 'N';
        win = snap.dragon * 2;
      } else if (tc.rank > dc.rank) {
        resTag = 'H';
        win = snap.tiger * 2;
      } else {
        resTag = 'S';
        win = snap.tie * 9 + Math.round((snap.dragon + snap.tiger) * 0.5);
      }

      setHistory((prev) => [resTag, ...prev.slice(0, 9)]);

      if (win > 0) {
        const wb = balanceRef.current + win;
        balanceRef.current = wb;
        onBalanceChange(wb, win, `Dragon Tiger Menang (${resTag})`);
        const ns = sessionScore + win;
        setSessionScore(ns);
        onScoreChange(ns);
        if (resTag === 'S') soundEngine.playJackpot();
        else soundEngine.playWin();
        setStatusMsg(
          `${resTag === 'N' ? 'NAGA MENANG!' : resTag === 'H' ? 'HARIMAU MENANG!' : 'SERI 8:1!'} +${win.toLocaleString('id-ID')} koin!`
        );
        onGameOver(ns, win);
      } else {
        soundEngine.playPop();
        setStatusMsg(
          `${resTag === 'N' ? 'Naga unggul' : resTag === 'H' ? 'Harimau unggul' : 'Hasil Seri'}. Pasang ronde berikutnya!`
        );
        onGameOver(sessionScore, 0);
      }
    }, 750);
  };

  const renderCard = (card: DTCard | null, side: 'dragon' | 'tiger') => {
    const isRed = card ? card.suit === '♥' || card.suit === '♦' : false;
    const isDragon = side === 'dragon';
    return (
      <div className="flex flex-col items-center gap-1.5">
        <span
          className={`inline-flex items-center gap-1 text-xs font-black uppercase tracking-wider ${
            isDragon ? 'text-sky-300' : 'text-orange-300'
          }`}
        >
          {isDragon ? <Flame className="w-3.5 h-3.5" /> : <Shield className="w-3.5 h-3.5" />}
          {isDragon ? 'Naga' : 'Harimau'}
        </span>
        {card ? (
          <div className="w-20 h-28 rounded-xl bg-gradient-to-b from-white to-slate-100 border-2 border-amber-300 shadow-xl p-2 flex flex-col justify-between select-none">
            <div className={`text-base font-black leading-none ${isRed ? 'text-red-600' : 'text-slate-900'}`}>
              {rankStr(card.rank)} {card.suit}
            </div>
            <div className={`text-3xl self-center ${isRed ? 'text-red-600' : 'text-slate-900'}`}>{card.suit}</div>
            <div className={`text-base font-black leading-none self-end rotate-180 ${isRed ? 'text-red-600' : 'text-slate-900'}`}>
              {rankStr(card.rank)}
            </div>
          </div>
        ) : (
          <div className="w-20 h-28 rounded-xl bg-black/45 border-2 border-dashed border-amber-400/40 flex items-center justify-center text-xs font-bold text-slate-400">
            {isDealing ? '...' : '?'}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="w-full max-w-2xl rounded-2xl border-2 border-orange-400/40 bg-gradient-to-b from-[#2A150B] via-[#1B0C07] to-[#0D0604] p-4 sm:p-5 shadow-2xl space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-orange-400/20">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-400 to-orange-500 flex items-center justify-center shadow">
            <Flame className="w-5 h-5 text-slate-950" />
          </div>
          <div>
            <h3 className="text-base font-extrabold text-amber-300 tracking-tight">DRAGON &amp; TIGER 2</h3>
            <p className="text-[11px] text-amber-100/75">Duel 1-Kartu Tercepat · Naga vs Harimau vs Seri (8:1)</p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/45 border border-amber-300/35 text-amber-300 text-xs font-bold tabular-nums">
          <Coins className="w-3.5 h-3.5" /> {balance.toLocaleString('id-ID')}
        </span>
      </div>

      {/* History Bead Road */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <span className="text-[10px] text-slate-400 shrink-0">Papan Duel:</span>
        {history.map((h, i) => (
          <span
            key={i}
            className={`w-6 h-6 rounded-full text-[11px] font-black flex items-center justify-center shrink-0 ${
              h === 'N' ? 'bg-sky-500 text-slate-950' : h === 'H' ? 'bg-orange-500 text-slate-950' : 'bg-emerald-500 text-slate-950'
            }`}
          >
            {h}
          </span>
        ))}
      </div>

      {/* Duel Cards */}
      <div className="rounded-2xl border border-amber-400/35 bg-black/35 py-4 px-3 flex items-center justify-around">
        {renderCard(dragonCard, 'dragon')}
        <div className="text-xl font-black text-amber-400">VS</div>
        {renderCard(tigerCard, 'tiger')}
      </div>

      {/* Betting Zones */}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          disabled={isDealing}
          onClick={() => place('dragon')}
          className={`rounded-xl py-3 px-2 border-2 text-center cursor-pointer ${
            bets.dragon > 0 ? 'border-sky-300 bg-sky-500/25' : 'border-sky-500/35 bg-sky-950/40 hover:bg-sky-900/50'
          }`}
        >
          <div className="text-xs font-black text-sky-200">NAGA (1:1)</div>
          {bets.dragon > 0 && <div className="mt-1 text-xs font-black text-amber-300 tabular-nums">{bets.dragon}</div>}
        </button>

        <button
          type="button"
          disabled={isDealing}
          onClick={() => place('tie')}
          className={`rounded-xl py-3 px-2 border-2 text-center cursor-pointer ${
            bets.tie > 0 ? 'border-emerald-300 bg-emerald-500/25' : 'border-emerald-500/35 bg-emerald-950/40 hover:bg-emerald-900/50'
          }`}
        >
          <div className="text-xs font-black text-emerald-200">SERI (8:1)</div>
          {bets.tie > 0 && <div className="mt-1 text-xs font-black text-amber-300 tabular-nums">{bets.tie}</div>}
        </button>

        <button
          type="button"
          disabled={isDealing}
          onClick={() => place('tiger')}
          className={`rounded-xl py-3 px-2 border-2 text-center cursor-pointer ${
            bets.tiger > 0 ? 'border-orange-300 bg-orange-500/25' : 'border-orange-500/35 bg-orange-950/40 hover:bg-orange-900/50'
          }`}
        >
          <div className="text-xs font-black text-orange-200">HARIMAU (1:1)</div>
          {bets.tiger > 0 && <div className="mt-1 text-xs font-black text-amber-300 tabular-nums">{bets.tiger}</div>}
        </button>
      </div>

      <div className="rounded-xl bg-black/40 border border-amber-300/20 px-3 py-2 text-center text-xs text-amber-100">
        {statusMsg}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {[20, 50, 100, 250].map((c) => (
            <button
              key={c}
              type="button"
              disabled={isDealing}
              onClick={() => {
                soundEngine.playClick();
                setChip(c);
              }}
              className={`w-9 h-9 rounded-full text-[11px] font-black tabular-nums border-2 cursor-pointer ${
                chip === c ? 'bg-amber-400 text-slate-950 border-white scale-105' : 'bg-black/40 text-amber-200 border-amber-400/40'
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 ml-auto">
          <button
            type="button"
            disabled={isDealing || lastBetSum === 0}
            onClick={() => {
              if (lastBetSum > 0 && balanceRef.current >= lastBetSum) {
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
            disabled={isDealing || totalBet === 0}
            onClick={() => {
              soundEngine.playClick();
              setBets({ dragon: 0, tie: 0, tiger: 0 });
            }}
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-40 text-xs font-semibold text-rose-200 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" /> Hapus
          </button>
          <button
            type="button"
            disabled={isDealing || totalBet === 0}
            onClick={deal}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-sky-400 via-amber-400 to-orange-500 hover:brightness-110 disabled:opacity-45 text-slate-950 font-black text-xs shadow-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            {isDealing ? 'Membuka...' : `Duel (${totalBet})`}
          </button>
        </div>
      </div>
    </div>
  );
};
