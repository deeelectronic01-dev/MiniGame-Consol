import React, { useState, useEffect, useRef } from 'react';
import { Coins, Dices, RotateCcw, Trash2 } from 'lucide-react';
import { GameProps } from '../types/console';
import { soundEngine } from '../utils/sound';

const PIP_POSITIONS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[26, 26], [50, 50], [74, 74]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]],
  6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]],
};

const DieSvg: React.FC<{ value: number; rolling: boolean }> = ({ value, rolling }) => (
  <div
    className={`w-14 h-14 sm:w-18 sm:h-18 rounded-2xl bg-gradient-to-b from-white to-slate-200 border-b-[5px] border-r-[2px] border-slate-400 shadow-xl flex items-center justify-center transition-transform ${
      rolling ? 'animate-spin' : ''
    }`}
  >
    <svg viewBox="0 0 100 100" className="w-full h-full">
      {(PIP_POSITIONS[value] || PIP_POSITIONS[1]).map(([cx, cy], idx) => (
        <circle
          key={idx}
          cx={cx}
          cy={cy}
          r={value === 1 ? 13 : 9.5}
          fill={value === 1 || value === 4 ? '#DC2626' : '#0F172A'}
        />
      ))}
    </svg>
  </div>
);

const BET_OPTIONS = [
  { id: 'small', label: 'Kecil (4–10)', mult: '2x' },
  { id: 'big', label: 'Besar (11–17)', mult: '2x' },
  { id: 'odd', label: 'Ganjil', mult: '2x' },
  { id: 'even', label: 'Genap', mult: '2x' },
  { id: 'sum9', label: 'Total 9/12', mult: '7x' },
  { id: 'sum10', label: 'Total 10/11', mult: '6x' },
  { id: 'double', label: 'Any Double', mult: '8x' },
  { id: 'triple', label: 'Any Triple', mult: '30x' },
];

export const SicBoDice: React.FC<GameProps> = ({
  balance,
  onBalanceChange,
  onScoreChange,
  onGameStart,
  onGameOver,
  restartSignal,
}) => {
  const [chip, setChip] = useState(25);
  const [bets, setBets] = useState<Record<string, number>>({});
  const [lastBets, setLastBets] = useState<Record<string, number>>({});
  const [dice, setDice] = useState<[number, number, number]>([3, 5, 6]);
  const [isRolling, setIsRolling] = useState(false);
  const [history, setHistory] = useState<{ sum: number; tag: string }[]>([
    { sum: 14, tag: 'Besar' },
    { sum: 8, tag: 'Kecil' },
    { sum: 11, tag: 'Besar' },
    { sum: 9, tag: 'Kecil' },
  ]);
  const [statusMsg, setStatusMsg] = useState('Pasang chip pada Besar/Kecil, Ganjil/Genap, Total, Angka (1–6), atau Triple!');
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
      setIsRolling(false);
      setBets({});
      setStatusMsg('Meja Sic Bo direset.');
    }
  }, [restartSignal]);

  const totalBet = Object.values(bets).reduce((a, b) => a + b, 0);

  const addBet = (id: string) => {
    if (isRolling) return;
    if (balanceRef.current - totalBet < chip) {
      soundEngine.playHit();
      setStatusMsg('Saldo koin tidak mencukupi!');
      return;
    }
    soundEngine.playClick();
    setBets((prev) => ({ ...prev, [id]: (prev[id] || 0) + chip }));
  };

  const rollDice = () => {
    if (isRolling || totalBet <= 0) return;
    if (balanceRef.current < totalBet) {
      soundEngine.playHit();
      setStatusMsg('Koin tidak cukup!');
      return;
    }

    const snap = { ...bets };
    setLastBets(snap);
    const nb = balanceRef.current - totalBet;
    balanceRef.current = nb;
    onBalanceChange(nb, -totalBet, 'Sic Bo Taruhan');
    onGameStart();

    setIsRolling(true);
    soundEngine.playSpinTick();
    setStatusMsg('Mengocok 3 dadu...');

    timerRef.current = window.setTimeout(() => {
      const d1 = 1 + Math.floor(Math.random() * 6);
      const d2 = 1 + Math.floor(Math.random() * 6);
      const d3 = 1 + Math.floor(Math.random() * 6);
      setDice([d1, d2, d3]);
      setIsRolling(false);

      const sum = d1 + d2 + d3;
      const isTriple = d1 === d2 && d2 === d3;
      const isDouble = d1 === d2 || d2 === d3 || d1 === d3;
      let win = 0;

      if (!isTriple) {
        if (snap.small && sum >= 4 && sum <= 10) win += snap.small * 2;
        if (snap.big && sum >= 11 && sum <= 17) win += snap.big * 2;
        if (snap.odd && sum % 2 === 1) win += snap.odd * 2;
        if (snap.even && sum % 2 === 0) win += snap.even * 2;
      }
      if (snap.sum9 && (sum === 9 || sum === 12)) win += snap.sum9 * 7;
      if (snap.sum10 && (sum === 10 || sum === 11)) win += snap.sum10 * 6;
      if (snap.triple && isTriple) win += snap.triple * 30;
      if (snap.double && isDouble && !isTriple) win += snap.double * 8;

      for (let num = 1; num <= 6; num++) {
        const stake = snap[`d:${num}`] || 0;
        if (stake > 0) {
          const hits = [d1, d2, d3].filter((v) => v === num).length;
          if (hits === 1) win += stake * 2;
          else if (hits === 2) win += stake * 3;
          else if (hits === 3) win += stake * 4;
        }
      }

      const tag = isTriple ? 'Triple' : sum >= 11 ? 'Besar' : 'Kecil';
      setHistory((prev) => [{ sum, tag }, ...prev.slice(0, 7)]);

      if (win > 0) {
        const wb = balanceRef.current + win;
        balanceRef.current = wb;
        onBalanceChange(wb, win, `Sic Bo Menang Total ${sum}`);
        const ns = sessionScore + win;
        setSessionScore(ns);
        onScoreChange(ns);
        if (isTriple) soundEngine.playJackpot();
        else soundEngine.playWin();
        setStatusMsg(`Hasil [${d1}-${d2}-${d3}] = ${sum} (${tag})! Hadiah +${win.toLocaleString('id-ID')} koin!`);
        onGameOver(ns, win);
      } else {
        soundEngine.playPop();
        setStatusMsg(`Hasil [${d1}-${d2}-${d3}] = ${sum} (${tag}). Putar lagi!`);
        onGameOver(sessionScore, 0);
      }
    }, 900);
  };

  const sum = dice[0] + dice[1] + dice[2];

  return (
    <div className="w-full max-w-2xl rounded-2xl border-2 border-amber-400/40 bg-gradient-to-b from-[#3A160C] via-[#240D07] to-[#130704] p-4 sm:p-5 shadow-2xl space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-amber-300/20">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-300 to-red-600 flex items-center justify-center shadow">
            <Dices className="w-5 h-5 text-slate-950" />
          </div>
          <div>
            <h3 className="text-base font-extrabold text-amber-300 tracking-tight">SIC BO DICE</h3>
            <p className="text-[11px] text-amber-100/75">3 Dadu Klasik · Besar/Kecil, Angka Dadu & Triple 30x</p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/45 border border-amber-300/35 text-amber-300 text-xs font-bold tabular-nums">
          <Coins className="w-3.5 h-3.5" /> {balance.toLocaleString('id-ID')}
        </span>
      </div>

      {/* History Ribbon */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <span className="text-[10px] text-amber-200/75 shrink-0">Riwayat Dadu:</span>
        {history.map((h, i) => (
          <span
            key={i}
            className="px-2 py-0.5 rounded-md bg-black/35 border border-white/10 text-[10px] font-bold text-amber-200 tabular-nums shrink-0"
          >
            {h.sum} · {h.tag}
          </span>
        ))}
      </div>

      {/* Dice Bowl */}
      <div className="rounded-2xl border border-amber-400/35 bg-black/35 py-3.5 px-3 flex flex-col items-center gap-2">
        <div className="flex items-center justify-center gap-3.5">
          {dice.map((val, i) => (
            <DieSvg key={i} value={val} rolling={isRolling} />
          ))}
        </div>
        <div className="text-xs font-bold text-amber-200 tabular-nums">
          Total Dadu: <span className="text-white text-sm">{isRolling ? '...' : sum}</span>{' '}
          {!isRolling && <span className="text-slate-300">({sum >= 11 ? 'Besar' : 'Kecil'} · {sum % 2 === 0 ? 'Genap' : 'Ganjil'})</span>}
        </div>
      </div>

      {/* Main Bets + Single Dice 1..6 Bets */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
        {BET_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            disabled={isRolling}
            onClick={() => addBet(opt.id)}
            className={`rounded-xl p-2 border text-center transition-colors cursor-pointer ${
              bets[opt.id]
                ? 'bg-amber-500/20 border-amber-300 ring-1 ring-amber-300/60'
                : 'bg-black/35 border-white/15 hover:bg-black/50'
            }`}
          >
            <div className="text-xs font-bold text-white">{opt.label}</div>
            <div className="text-[10px] font-black text-amber-300 tabular-nums">{opt.mult}</div>
            {bets[opt.id] ? (
              <div className="mt-0.5 inline-block px-1.5 py-0.2 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black tabular-nums">
                {bets[opt.id]}
              </div>
            ) : null}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-6 gap-1.5">
        {[1, 2, 3, 4, 5, 6].map((num) => (
          <button
            key={num}
            type="button"
            disabled={isRolling}
            onClick={() => addBet(`d:${num}`)}
            className={`rounded-lg py-1.5 px-1 border text-center cursor-pointer ${
              bets[`d:${num}`]
                ? 'bg-amber-500/20 border-amber-300'
                : 'bg-black/30 border-white/15 hover:bg-black/45'
            }`}
          >
            <span className="text-xs font-black text-white">Dadu {num}</span>
            {bets[`d:${num}`] ? (
              <span className="block text-[9px] font-black text-amber-300 tabular-nums">{bets[`d:${num}`]}</span>
            ) : (
              <span className="block text-[9px] text-slate-400">1:1–3:1</span>
            )}
          </button>
        ))}
      </div>

      <div className="rounded-xl bg-black/40 border border-amber-300/20 px-3 py-2 text-center text-xs text-amber-100">
        {statusMsg}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {[10, 25, 50, 100].map((c) => (
            <button
              key={c}
              type="button"
              disabled={isRolling}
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
            disabled={isRolling || Object.keys(lastBets).length === 0}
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
            disabled={isRolling || totalBet === 0}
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
            disabled={isRolling || totalBet === 0}
            onClick={rollDice}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-300 to-orange-500 hover:brightness-110 disabled:opacity-45 text-slate-950 font-black text-xs shadow-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            <Dices className="w-4 h-4" />
            {isRolling ? 'Mengocok...' : `Kocok Dadu (${totalBet})`}
          </button>
        </div>
      </div>
    </div>
  );
};
