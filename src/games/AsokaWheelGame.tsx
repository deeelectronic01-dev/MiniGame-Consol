import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Plus, Minus, Info, Globe, Volume2, RotateCw, Zap, X } from 'lucide-react';
import { GameProps } from '../types/console';
import { soundEngine } from '../utils/sound';

type AsokaSym = 'PRINCE' | 'PALACE' | 'CHAKRA' | 'VASE' | 'J';

const BET_TIERS = [10, 30, 50, 100, 250];

const ASOKA_WEIGHTS: { id: AsokaSym; w: number; pay3: number; pay4: number; pay5: number }[] = [
  { id: 'PRINCE', w: 12, pay3: 2.2, pay4: 5, pay5: 12 },
  { id: 'PALACE', w: 14, pay3: 1.8, pay4: 4, pay5: 9 },
  { id: 'CHAKRA', w: 10, pay3: 0, pay4: 0, pay5: 0 },
  { id: 'VASE', w: 18, pay3: 1.2, pay4: 2.6, pay5: 6 },
  { id: 'J', w: 22, pay3: 0.8, pay4: 1.6, pay5: 3.5 },
];

const ASOKA_IMG: Record<AsokaSym, string> = {
  PRINCE: '/assets/game_parts/ak_sym_prince.png',
  PALACE: '/assets/game_parts/ak_sym_palace.png',
  CHAKRA: '/assets/game_parts/ak_sym_chakra.png',
  VASE: '/assets/game_parts/ak_sym_vase.png',
  J: '/assets/game_parts/ak_sym_j.png',
};

const INITIAL_ASOKA: AsokaSym[][] = [
  ['PRINCE', 'PRINCE', 'PRINCE'],
  ['PALACE', 'CHAKRA', 'PALACE'],
  ['CHAKRA', 'VASE', 'VASE'],
  ['CHAKRA', 'PRINCE', 'CHAKRA'],
  ['PALACE', 'VASE', 'VASE'],
];

const WHEEL_WEDGES = [
  { label: 'GRAND', type: 'grand', val: 25 },
  { label: '500K', type: 'coin', val: 500 },
  { label: '8 ALL WINS', type: 'mult', val: 8 },
  { label: '200K', type: 'coin', val: 200 },
  { label: '5 ALL WINS', type: 'mult', val: 5 },
  { label: '3 ALL WINS', type: 'mult', val: 3 },
];

const pickAsoka = (): AsokaSym => {
  const sum = ASOKA_WEIGHTS.reduce((s, a) => s + a.w, 0);
  let r = Math.random() * sum;
  for (const a of ASOKA_WEIGHTS) {
    r -= a.w;
    if (r <= 0) return a.id;
  }
  return 'J';
};

export const AsokaWheelGame: React.FC<GameProps> = ({
  onScoreChange,
  onGameOver,
  onGameStart,
  balance,
  onBalanceChange,
  restartSignal,
}) => {
  const [betIdx, setBetIdx] = useState(1);
  const [grid, setGrid] = useState<AsokaSym[][]>(INITIAL_ASOKA);
  const [spinning, setSpinning] = useState(false);
  const [turbo, setTurbo] = useState(false);
  const [wheelAngle, setWheelAngle] = useState(0);
  const [wheelSpinning, setWheelSpinning] = useState(false);
  const [hubSym, setHubSym] = useState<AsokaSym>('J');
  const [lastWin, setLastWin] = useState(0);
  const [statusText, setStatusText] = useState('GOOD LUCK');
  const [litCells, setLitCells] = useState<Set<string>>(new Set());
  const [showInfo, setShowInfo] = useState(false);

  const balanceRef = useRef(balance);
  const spinningRef = useRef(false);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    balanceRef.current = balance;
  }, [balance]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  useEffect(() => {
    if (restartSignal > 0) {
      clearTimers();
      spinningRef.current = false;
      setSpinning(false);
      setWheelSpinning(false);
      setLastWin(0);
      setLitCells(new Set());
      setStatusText('GOOD LUCK');
      setGrid(INITIAL_ASOKA);
      setHubSym('J');
    }
  }, [restartSignal, clearTimers]);

  const bet = BET_TIERS[betIdx];

  const triggerWheelBonus = useCallback(
    (baseWin: number, currentBet: number) => {
      setWheelSpinning(true);
      const chosenIdx = Math.floor(Math.random() * WHEEL_WEDGES.length);
      const wedge = WHEEL_WEDGES[chosenIdx];
      const targetDeg = wheelAngle + 720 + chosenIdx * 60;
      setWheelAngle(targetDeg);
      setStatusText('BONUS WHEEL BERPUTAR!');

      const t = window.setTimeout(() => {
        setWheelSpinning(false);
        let bonusWin = 0;
        if (wedge.type === 'grand') bonusWin = currentBet * 25;
        else if (wedge.type === 'coin') bonusWin = Math.max(currentBet * 4, Math.round(wedge.val / 2));
        else bonusWin = Math.max(currentBet * 2, baseWin * wedge.val);

        const nextBal = balanceRef.current + bonusWin;
        balanceRef.current = nextBal;
        onBalanceChange(nextBal, bonusWin, `Bonus Wheel ASOKA (${wedge.label})`);
        setLastWin((w) => w + bonusWin);
        onScoreChange(baseWin + bonusWin);
        onGameOver(baseWin + bonusWin, baseWin + bonusWin);
        soundEngine.playWin();
        setStatusText(`WHEEL: ${wedge.label}! +${bonusWin.toLocaleString('id-ID')}`);
      }, 1150);
      timersRef.current.push(t);
    },
    [onBalanceChange, onGameOver, onScoreChange, wheelAngle]
  );

  const runSpin = useCallback(
    (forceBonus: boolean) => {
      if (spinningRef.current || wheelSpinning) return;
      const cost = forceBonus ? bet * 10 : bet;
      if (balanceRef.current < cost) {
        setStatusText('Saldo koin tidak cukup!');
        return;
      }

      onGameStart();
      soundEngine.playSpinTick();
      const nextBal = balanceRef.current - cost;
      balanceRef.current = nextBal;
      onBalanceChange(nextBal, -cost, forceBonus ? 'Beli Free Games ASOKA' : 'Taruhan ASOKA');

      spinningRef.current = true;
      setSpinning(true);
      setLitCells(new Set());
      setLastWin(0);
      setStatusText(forceBonus ? 'FREE GAMES + WHEEL!' : 'Memutar 324 Ways...');

      const t = window.setTimeout(() => {
        const nextGrid: AsokaSym[][] = Array.from({ length: 5 }, (_, c) =>
          Array.from({ length: 3 }, (__, r) => (forceBonus && c < 3 && r === 1 ? 'CHAKRA' : pickAsoka()))
        );
        const hubChoices: AsokaSym[] = ['J', 'VASE', 'PALACE', 'PRINCE'];
        setHubSym(hubChoices[Math.floor(Math.random() * hubChoices.length)]);
        setGrid(nextGrid);
        spinningRef.current = false;
        setSpinning(false);

        let waysWin = 0;
        const lit = new Set<string>();
        const syms: AsokaSym[] = ['PRINCE', 'PALACE', 'VASE', 'J'];
        for (const sym of syms) {
          let ways = 1;
          let streak = 0;
          const coords: string[] = [];
          for (let c = 0; c < 5; c++) {
            const rows = nextGrid[c].map((s, r) => (s === sym ? r : -1)).filter((r) => r >= 0);
            if (!rows.length) break;
            streak++;
            ways *= rows.length;
            rows.forEach((r) => coords.push(`${c}-${r}`));
          }
          if (streak >= 3) {
            const def = ASOKA_WEIGHTS.find((w) => w.id === sym)!;
            const m = streak === 3 ? def.pay3 : streak === 4 ? def.pay4 : def.pay5;
            waysWin += Math.round((bet * m * Math.min(ways, 6)) / 2);
            coords.forEach((k) => lit.add(k));
          }
        }

        let chakraCount = 0;
        nextGrid.forEach((col, c) =>
          col.forEach((s, r) => {
            if (s === 'CHAKRA') {
              chakraCount++;
              lit.add(`${c}-${r}`);
            }
          })
        );

        setLitCells(lit);
        if (waysWin > 0) {
          const b = balanceRef.current + waysWin;
          balanceRef.current = b;
          onBalanceChange(b, waysWin, 'Kemenangan ASOKA 324 Ways');
          setLastWin(waysWin);
        }

        if (forceBonus || chakraCount >= 3) {
          triggerWheelBonus(waysWin, bet);
        } else if (waysWin > 0) {
          onScoreChange(waysWin);
          onGameOver(waysWin, waysWin);
          soundEngine.playWin();
          setStatusText(`MENANG +${waysWin.toLocaleString('id-ID')}`);
        } else {
          onGameOver(0, 0);
          setStatusText('GOOD LUCK');
        }
      }, turbo ? 360 : 720);
      timersRef.current.push(t);
    },
    [bet, onBalanceChange, onGameOver, onGameStart, onScoreChange, triggerWheelBonus, turbo, wheelSpinning]
  );

  return (
    <div className="relative w-full max-w-[420px] mx-auto rounded-2xl overflow-hidden border-2 border-amber-500/60 bg-[#08121e] text-white shadow-2xl select-none">
      {/* Real Palace Courtyard + GRAND Header */}
      <div className="relative w-full">
        <img
          src="/assets/game_parts/ak_header.jpg"
          alt="ASOKA GRAND"
          className="w-full h-auto block"
          draggable={false}
        />
        {/* Live Coin Balance overlay over top-left bar */}
        <div className="absolute top-1 left-1 flex items-center gap-1.5 bg-black/75 border border-amber-400 rounded-full px-2 py-0.5">
          <span className="w-4 h-4 rounded-full bg-amber-400 text-slate-950 font-black text-[9px] flex items-center justify-center">
            ★
          </span>
          <span className="text-[11px] font-black tabular-nums text-white">{balance.toLocaleString('id-ID')}</span>
        </div>
        <div className="absolute top-1 right-1 flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowInfo((v) => !v)}
            className="w-6 h-6 rounded-full bg-black/70 border border-white/50 flex items-center justify-center cursor-pointer"
          >
            <Info className="w-3.5 h-3.5" />
          </button>
          <span className="w-6 h-6 rounded-full bg-black/70 border border-white/50 flex items-center justify-center">
            <Globe className="w-3.5 h-3.5" />
          </span>
          <span className="w-6 h-6 rounded-full bg-black/70 border border-white/50 flex items-center justify-center">
            <Volume2 className="w-3.5 h-3.5" />
          </span>
        </div>
      </div>

      {/* Semi-Circular Bonus Wheel matching screenshot */}
      <div className="relative bg-gradient-to-b from-[#d9c39b] to-[#8a6d3b] pt-1 flex flex-col items-center overflow-hidden">
        <div className="relative w-76 h-34 overflow-hidden flex items-end justify-center">
          <div
            className="w-68 h-68 rounded-full border-[6px] border-amber-400 shadow-2xl relative transition-transform duration-1000 ease-out translate-y-28"
            style={{
              transform: `translateY(7.5rem) rotate(${wheelAngle}deg)`,
              background:
                'conic-gradient(#dc2626 0deg 60deg, #22c55e 60deg 120deg, #2563eb 120deg 180deg, #16a34a 180deg 240deg, #1d4ed8 240deg 300deg, #3b82f6 300deg 360deg)',
            }}
          >
            {WHEEL_WEDGES.map((w, idx) => (
              <div
                key={w.label}
                className="absolute inset-x-0 top-4 text-center text-[10px] font-black text-white drop-shadow-[0_1px_2px_#000]"
                style={{ transform: `rotate(${idx * 60 + 30}deg)`, transformOrigin: '50% 130px' }}
              >
                {w.label}
              </div>
            ))}
          </div>

          {/* Hub Tile using real cropped symbol */}
          <div className="absolute bottom-0.5 z-20 w-16 h-15 rounded-md border-2 border-amber-300 bg-[#07261a] shadow-lg overflow-hidden">
            <img src={ASOKA_IMG[hubSym]} alt={hubSym} className="w-full h-full object-cover" draggable={false} />
          </div>
        </div>
      </div>

      {/* Gold-framed 5x3 Reels (324 Ways) with Real Symbols & Floating Right Controls */}
      <div className="relative mx-1 rounded-xl border-[3px] border-amber-400 bg-[#072116] p-1 shadow-2xl">
        <span className="absolute -left-1 top-1/2 -translate-y-1/2 px-0.5 py-2 rounded-r bg-purple-700 border border-amber-300 text-[8px] font-black text-white [writing-mode:vertical-rl]">
          324
        </span>
        <span className="absolute -right-1 top-1/2 -translate-y-1/2 px-0.5 py-2 rounded-l bg-purple-700 border border-amber-300 text-[8px] font-black text-white [writing-mode:vertical-rl]">
          324
        </span>

        <div className="grid grid-cols-5 gap-1">
          {grid.map((col, cIdx) => (
            <div key={cIdx} className="flex flex-col gap-1">
              {col.map((sym, rIdx) => {
                const lit = litCells.has(`${cIdx}-${rIdx}`);
                return (
                  <div
                    key={`${cIdx}-${rIdx}`}
                    className={`h-15 sm:h-16 rounded overflow-hidden border border-amber-500/50 transition-all ${
                      spinning ? 'opacity-55 animate-pulse' : 'opacity-100'
                    } ${lit ? 'ring-2 ring-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.9)] scale-[1.03] z-10' : ''}`}
                  >
                    <img src={ASOKA_IMG[sym]} alt={sym} className="w-full h-full object-cover" draggable={false} />
                  </div>
                );
              })}
            </div>
          ))}
        </div>

        <div className="absolute right-2 top-1/2 -translate-y-1/2 z-20 flex flex-col items-center gap-2">
          <button
            type="button"
            disabled={spinning || wheelSpinning}
            onClick={() => runSpin(true)}
            className="w-12 h-12 rounded-full bg-black/80 border-2 border-amber-400 flex flex-col items-center justify-center text-[7px] font-black text-amber-300 leading-tight shadow-lg hover:bg-black cursor-pointer disabled:opacity-50"
          >
            <span>BUY</span>
            <span>FREE</span>
            <span className="text-white">{bet * 10}</span>
          </button>

          <button
            type="button"
            disabled={spinning || wheelSpinning}
            onClick={() => runSpin(false)}
            className="w-13 h-13 rounded-full bg-gradient-to-b from-emerald-400 to-emerald-700 border-[3px] border-white/90 shadow-[0_0_16px_rgba(16,185,129,0.85)] flex items-center justify-center active:scale-95 cursor-pointer disabled:opacity-50"
          >
            <RotateCw className={`w-7 h-7 text-white stroke-[2.8] ${spinning ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setTurbo((t) => !t);
            }}
            className={`w-8 h-8 rounded-full border flex items-center justify-center cursor-pointer ${
              turbo ? 'bg-amber-400 border-white text-slate-950' : 'bg-black/75 border-white/60 text-white'
            }`}
          >
            <Zap className="w-4 h-4 fill-current" />
          </button>
        </div>
      </div>

      {/* Bottom Black Bar */}
      <div className="bg-black px-3 py-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={spinning || betIdx === 0}
            onClick={() => setBetIdx((i) => Math.max(0, i - 1))}
            className="w-7 h-7 rounded-full border border-white/50 flex items-center justify-center text-white disabled:opacity-40 cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <div className="text-center">
            <div className="text-sm font-black text-rose-400 tabular-nums leading-none">{bet}</div>
            <div className="text-[9px] font-bold text-slate-300 tracking-wider">BET</div>
          </div>
          <button
            type="button"
            disabled={spinning || betIdx === BET_TIERS.length - 1}
            onClick={() => setBetIdx((i) => Math.min(BET_TIERS.length - 1, i + 1))}
            className="w-7 h-7 rounded-full border border-white/50 flex items-center justify-center text-white disabled:opacity-40 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="text-right">
          <div className="text-sm font-black text-amber-300 tabular-nums leading-none">
            {lastWin.toLocaleString('id-ID')}
          </div>
          <div className="text-[10px] font-bold text-slate-200 tracking-wide">{statusText}</div>
        </div>
      </div>

      {showInfo && (
        <div className="absolute inset-0 z-30 bg-black/85 p-4 flex items-center justify-center">
          <div className="rounded-xl border border-amber-400 bg-[#082419] p-4 space-y-2 text-xs">
            <div className="flex justify-between items-center">
              <strong className="text-amber-300">ASOKA · 324 Ways & Wheel Bonus</strong>
              <button type="button" onClick={() => setShowInfo(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-slate-200">
              Menang kiri ke kanan pada gulungan 5×3 (324 Ways). Dapatkan 3 simbol Cakra Biru atau tekan BUY FREE GAMES
              untuk memutar Roda Bonus di atas!
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
