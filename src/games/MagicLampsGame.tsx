import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Zap, Minus, Plus, RotateCw, Menu, Wifi, Info, X } from 'lucide-react';
import { GameProps } from '../types/console';
import { soundEngine } from '../utils/sound';

type LampSymId = 'GENIE' | 'PRINCE' | 'EYE' | 'SWORDS' | 'A' | 'K' | 'Q' | 'J' | 'ORB';

interface LampCell {
  id: LampSymId;
  orbValue?: number;
  orbType?: 'double' | 'mystery' | 'collect';
}

const BET_TIERS = [10, 30, 50, 100, 250];

const SYM_WEIGHTS: { id: LampSymId; w: number; mult3: number; mult4: number; mult5: number }[] = [
  { id: 'GENIE', w: 5, mult3: 4, mult4: 10, mult5: 25 },
  { id: 'PRINCE', w: 8, mult3: 2.5, mult4: 6, mult5: 15 },
  { id: 'EYE', w: 10, mult3: 2, mult4: 4.5, mult5: 10 },
  { id: 'SWORDS', w: 12, mult3: 1.5, mult4: 3.5, mult5: 8 },
  { id: 'A', w: 16, mult3: 1, mult4: 2.2, mult5: 5 },
  { id: 'K', w: 16, mult3: 0.9, mult4: 2, mult5: 4.5 },
  { id: 'Q', w: 17, mult3: 0.7, mult4: 1.6, mult5: 3.5 },
  { id: 'J', w: 18, mult3: 0.6, mult4: 1.4, mult5: 3 },
  { id: 'ORB', w: 9, mult3: 0, mult4: 0, mult5: 0 },
];

const SYM_IMG: Partial<Record<LampSymId, string>> = {
  GENIE: '/assets/game_parts/ml_sym_genie.png',
  PRINCE: '/assets/game_parts/ml_sym_prince.png',
  EYE: '/assets/game_parts/ml_sym_eye.png',
  SWORDS: '/assets/game_parts/ml_sym_swords.png',
  A: '/assets/game_parts/ml_sym_a.png',
  K: '/assets/game_parts/ml_sym_k.png',
  Q: '/assets/game_parts/ml_sym_q.png',
  J: '/assets/game_parts/ml_sym_j.png',
};

const PAYLINES: number[][] = [
  [1, 1, 1, 1, 1],
  [0, 0, 0, 0, 0],
  [2, 2, 2, 2, 2],
  [0, 1, 2, 1, 0],
  [2, 1, 0, 1, 2],
  [0, 0, 1, 2, 2],
  [2, 2, 1, 0, 0],
  [1, 0, 0, 0, 1],
  [1, 2, 2, 2, 1],
];

const pickRandomCell = (bet: number): LampCell => {
  const total = SYM_WEIGHTS.reduce((s, x) => s + x.w, 0);
  let r = Math.random() * total;
  for (const item of SYM_WEIGHTS) {
    r -= item.w;
    if (r <= 0) {
      if (item.id === 'ORB') {
        const orbTypes: ('double' | 'mystery' | 'collect')[] = ['double', 'mystery', 'collect'];
        const orbType = orbTypes[Math.floor(Math.random() * orbTypes.length)];
        const mults = [0.5, 1, 1.5, 2, 3];
        const orbValue = Math.max(5, Math.round(bet * mults[Math.floor(Math.random() * mults.length)]));
        return { id: 'ORB', orbType, orbValue };
      }
      return { id: item.id };
    }
  }
  return { id: 'J' };
};

const INITIAL_BOARD: LampCell[][] = [
  [{ id: 'SWORDS' }, { id: 'Q' }, { id: 'J' }],
  [{ id: 'EYE' }, { id: 'PRINCE' }, { id: 'A' }],
  [{ id: 'A' }, { id: 'GENIE' }, { id: 'GENIE' }],
  [{ id: 'Q' }, { id: 'K' }, { id: 'SWORDS' }],
  [{ id: 'SWORDS' }, { id: 'K' }, { id: 'Q' }],
];

const LampSymbolVisual: React.FC<{ cell: LampCell; highlight?: boolean }> = ({ cell, highlight }) => {
  const cls = `relative w-full h-full flex items-center justify-center rounded-sm overflow-hidden select-none transition-transform duration-200 ${
    highlight ? 'ring-2 ring-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.85)] scale-[1.04] z-10' : ''
  }`;

  if (cell.id === 'ORB') {
    const orbColor =
      cell.orbType === 'double'
        ? 'from-emerald-400 to-emerald-800 border-emerald-300'
        : cell.orbType === 'mystery'
          ? 'from-orange-400 to-red-800 border-amber-300'
          : 'from-sky-400 to-indigo-800 border-sky-300';
    const label = cell.orbType === 'double' ? 'DOUBLE' : cell.orbType === 'mystery' ? 'MYSTERY' : 'COLLECT';
    return (
      <div className={`${cls} bg-black/80 border border-amber-400/50`}>
        <div
          className={`w-12 h-12 rounded-full bg-gradient-to-br ${orbColor} border-2 flex flex-col items-center justify-center shadow-lg`}
        >
          <span className="text-[7px] font-black text-amber-100 leading-none">{label}</span>
          <span className="text-[11px] font-extrabold text-white leading-tight tabular-nums">
            +{cell.orbValue ?? 10}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className={`${cls} bg-black`}>
      <img
        src={SYM_IMG[cell.id]}
        alt={cell.id}
        className={`w-full h-full ${cell.id === 'GENIE' ? 'object-cover object-top' : 'object-cover'}`}
        draggable={false}
      />
    </div>
  );
};

export const MagicLamps: React.FC<GameProps> = ({
  onScoreChange,
  onGameOver,
  onGameStart,
  balance,
  onBalanceChange,
  restartSignal,
}) => {
  const [betIdx, setBetIdx] = useState(1);
  const [grid, setGrid] = useState<LampCell[][]>(INITIAL_BOARD);
  const [spinning, setSpinning] = useState(false);
  const [turbo, setTurbo] = useState(false);
  const [autoSpin, setAutoSpin] = useState(false);
  const [statusText, setStatusText] = useState('Good luck');
  const [lastWin, setLastWin] = useState(0);
  const [winCells, setWinCells] = useState<Set<string>>(new Set());
  const [activePot, setActivePot] = useState<'double' | 'mystery' | 'collect' | null>(null);
  const [showInfo, setShowInfo] = useState(false);

  const balanceRef = useRef(balance);
  const spinningRef = useRef(false);
  const autoRef = useRef(false);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    balanceRef.current = balance;
  }, [balance]);

  useEffect(() => {
    autoRef.current = autoSpin;
  }, [autoSpin]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  useEffect(() => {
    if (restartSignal > 0) {
      clearTimers();
      setSpinning(false);
      spinningRef.current = false;
      setAutoSpin(false);
      setLastWin(0);
      setWinCells(new Set());
      setActivePot(null);
      setStatusText('Good luck');
      setGrid(INITIAL_BOARD);
    }
  }, [restartSignal, clearTimers]);

  const bet = BET_TIERS[betIdx];

  const evaluateSpin = useCallback(
    (board: LampCell[][], currentBet: number) => {
      let totalWin = 0;
      const highlighted = new Set<string>();

      for (const line of PAYLINES) {
        let baseSym: LampSymId | null = null;
        let count = 0;
        const coords: string[] = [];

        for (let c = 0; c < 5; c++) {
          const cell = board[c][line[c]];
          if (cell.id === 'ORB') break;
          if (cell.id === 'GENIE') {
            count++;
            coords.push(`${c}-${line[c]}`);
          } else if (baseSym === null) {
            baseSym = cell.id;
            count++;
            coords.push(`${c}-${line[c]}`);
          } else if (cell.id === baseSym) {
            count++;
            coords.push(`${c}-${line[c]}`);
          } else {
            break;
          }
        }

        if (count >= 3) {
          const target = baseSym ?? 'GENIE';
          const def = SYM_WEIGHTS.find((s) => s.id === target);
          if (def) {
            const mult = count === 3 ? def.mult3 : count === 4 ? def.mult4 : def.mult5;
            if (mult > 0) {
              totalWin += Math.round(currentBet * mult);
              coords.forEach((k) => highlighted.add(k));
            }
          }
        }
      }

      let orbSum = 0;
      let hasDouble = false;
      let hasMystery = false;
      let hasCollect = false;

      board.forEach((col, c) =>
        col.forEach((cell, r) => {
          if (cell.id === 'ORB') {
            orbSum += cell.orbValue ?? 10;
            if (cell.orbType === 'double') hasDouble = true;
            if (cell.orbType === 'mystery') hasMystery = true;
            if (cell.orbType === 'collect') hasCollect = true;
            highlighted.add(`${c}-${r}`);
          }
        })
      );

      let triggeredPot: 'double' | 'mystery' | 'collect' | null = null;
      let featureMsg = '';

      if (hasCollect && orbSum > 0) {
        totalWin += orbSum;
        triggeredPot = 'collect';
        featureMsg = `COLLECT! +${orbSum.toLocaleString('id-ID')}`;
      }
      if (hasMystery && Math.random() < 0.48) {
        const tiers = [
          { name: 'MINI', val: currentBet * 6 },
          { name: 'MINOR', val: currentBet * 9 },
          { name: 'MAJOR', val: currentBet * 14 },
          { name: 'GRAND', val: currentBet * 22 },
        ];
        const pick = tiers[Math.floor(Math.random() * tiers.length)];
        totalWin += pick.val;
        triggeredPot = 'mystery';
        featureMsg = `MYSTERY ${pick.name}! +${pick.val.toLocaleString('id-ID')}`;
      }
      if (hasDouble && totalWin > 0 && Math.random() < 0.58) {
        totalWin *= 2;
        triggeredPot = 'double';
        featureMsg = `DOUBLE 2X! +${totalWin.toLocaleString('id-ID')}`;
      }

      setActivePot(triggeredPot);
      setWinCells(highlighted);
      setLastWin(totalWin);

      if (totalWin > 0) {
        const nextBal = balanceRef.current + totalWin;
        balanceRef.current = nextBal;
        onBalanceChange(nextBal, totalWin, 'Kemenangan Magic Lamps');
        onScoreChange(totalWin);
        onGameOver(totalWin, totalWin);
        soundEngine.playWin();
        setStatusText(featureMsg || `MENANG ${totalWin.toLocaleString('id-ID')} Koin!`);
      } else {
        onGameOver(0, 0);
        setStatusText('Good luck');
      }
    },
    [onBalanceChange, onGameOver, onScoreChange]
  );

  const handleSpin = useCallback(() => {
    if (spinningRef.current) return;
    if (balanceRef.current < bet) {
      setStatusText('Saldo koin tidak cukup!');
      setAutoSpin(false);
      return;
    }

    onGameStart();
    soundEngine.playSpinTick();
    const afterBet = balanceRef.current - bet;
    balanceRef.current = afterBet;
    onBalanceChange(afterBet, -bet, 'Taruhan Magic Lamps');

    spinningRef.current = true;
    setSpinning(true);
    setWinCells(new Set());
    setActivePot(null);
    setLastWin(0);
    setStatusText('Good luck');

    const spinMs = turbo ? 340 : 720;
    const t1 = window.setTimeout(() => {
      const nextBoard = Array.from({ length: 5 }, () =>
        Array.from({ length: 3 }, () => pickRandomCell(bet))
      );
      setGrid(nextBoard);
      spinningRef.current = false;
      setSpinning(false);
      evaluateSpin(nextBoard, bet);

      if (autoRef.current && balanceRef.current >= bet) {
        const t2 = window.setTimeout(() => {
          if (autoRef.current) handleSpin();
        }, turbo ? 320 : 620);
        timersRef.current.push(t2);
      }
    }, spinMs);
    timersRef.current.push(t1);
  }, [bet, evaluateSpin, onBalanceChange, onGameStart, turbo]);

  return (
    <div className="relative w-full max-w-[420px] mx-auto rounded-2xl overflow-hidden border-2 border-amber-500/60 shadow-2xl select-none bg-[#1c103b]">
      {/* Authentic Arabian Sunset Backdrop */}
      <img
        src="/assets/game_parts/ml_bg.jpg"
        alt=""
        className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-55"
        draggable={false}
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#1a0f3b]/70 via-transparent to-[#1d0b24]/90" />

      {/* Top Bar */}
      <div className="relative z-10 flex items-center justify-between px-3 py-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowInfo((v) => !v)}
            className="w-8 h-8 rounded-full bg-purple-900/90 border border-amber-400 flex items-center justify-center cursor-pointer"
          >
            <Menu className="w-4 h-4 text-amber-200" />
          </button>
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-orange-300">
            <Wifi className="w-3.5 h-3.5 text-orange-400" /> 264/ms
          </span>
        </div>

        <div className="flex items-center gap-1.5 bg-[#1b102c]/95 border border-amber-400 rounded-full pl-2 pr-1 py-0.5">
          <span className="w-4 h-4 rounded-full bg-amber-400 text-[9px] font-black text-slate-950 flex items-center justify-center">
            D
          </span>
          <span className="text-xs font-bold tabular-nums text-amber-100 px-1">
            {balance.toLocaleString('id-ID')}
          </span>
          <span className="w-5 h-5 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center">
            <Plus className="w-3.5 h-3.5 stroke-[3]" />
          </span>
        </div>
      </div>

      {/* Jackpot Plaques & Real Magic Lamps Logo */}
      <div className="relative z-10 px-2 grid grid-cols-3 gap-1 items-center">
        <div className="space-y-1">
          <div className="rounded-full border-2 border-amber-300 bg-gradient-to-b from-red-600 to-red-900 px-2 py-0.5 text-center shadow">
            <div className="text-[8px] font-black text-amber-300 leading-none">GRAND</div>
            <div className="text-[11px] font-black tabular-nums leading-tight text-white">
              {(bet * 18034).toLocaleString('en-US')}
            </div>
          </div>
          <div className="rounded-full border-2 border-amber-300 bg-gradient-to-b from-blue-600 to-blue-950 px-2 py-0.5 text-center shadow">
            <div className="text-[8px] font-black text-sky-200 leading-none">MINOR</div>
            <div className="text-[11px] font-black tabular-nums leading-tight text-white">
              {(bet * 9017).toLocaleString('en-US')}
            </div>
          </div>
        </div>

        <div className="flex justify-center">
          <img
            src="/assets/game_parts/ml_logo.png"
            alt="Magic Lamps"
            className="w-28 h-20 object-contain drop-shadow-lg"
            draggable={false}
          />
        </div>

        <div className="space-y-1">
          <div className="rounded-full border-2 border-amber-300 bg-gradient-to-b from-purple-600 to-purple-950 px-2 py-0.5 text-center shadow">
            <div className="text-[8px] font-black text-purple-200 leading-none">MAJOR</div>
            <div className="text-[11px] font-black tabular-nums leading-tight text-white">
              {(bet * 12022).toLocaleString('en-US')}
            </div>
          </div>
          <div className="rounded-full border-2 border-amber-300 bg-gradient-to-b from-emerald-500 to-emerald-900 px-2 py-0.5 text-center shadow">
            <div className="text-[8px] font-black text-emerald-100 leading-none">MINI</div>
            <div className="text-[11px] font-black tabular-nums leading-tight text-white">
              {(bet * 6011).toLocaleString('en-US')}
            </div>
          </div>
        </div>
      </div>

      {/* Real 3 Coin Pots: DOUBLE / MYSTERY / COLLECT */}
      <div className="relative z-10 grid grid-cols-3 gap-2 px-4 -mb-1">
        {(
          [
            { key: 'double', src: '/assets/game_parts/ml_pot_double.png', alt: 'DOUBLE' },
            { key: 'mystery', src: '/assets/game_parts/ml_pot_mystery.png', alt: 'MYSTERY' },
            { key: 'collect', src: '/assets/game_parts/ml_pot_collect.png', alt: 'COLLECT' },
          ] as const
        ).map((pot) => (
          <div
            key={pot.key}
            className={`flex justify-center transition-transform duration-200 ${
              activePot === pot.key ? 'scale-110 drop-shadow-[0_0_12px_rgba(251,191,36,0.9)]' : ''
            }`}
          >
            <img src={pot.src} alt={pot.alt} className="w-24 h-22 object-contain" draggable={false} />
          </div>
        ))}
      </div>

      {/* Gold-framed 5x3 Reels using real cropped symbols */}
      <div className="relative z-10 mx-2.5 rounded-xl border-[3px] border-amber-400 bg-black p-1 shadow-[0_0_20px_rgba(245,158,11,0.35)]">
        <div className="grid grid-cols-5 gap-0.5">
          {grid.map((col, cIdx) => (
            <div key={cIdx} className="flex flex-col gap-0.5">
              {col.map((cell, rIdx) => (
                <div
                  key={`${cIdx}-${rIdx}`}
                  className={`h-14 sm:h-16 transition-opacity duration-150 ${
                    spinning ? 'opacity-55 animate-pulse' : 'opacity-100'
                  }`}
                >
                  <LampSymbolVisual cell={cell} highlight={winCells.has(`${cIdx}-${rIdx}`)} />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Status Bar */}
      <div className="relative z-10 mx-5 mt-2 mb-1.5 py-1.5 rounded-lg bg-black/60 border border-white/10 text-center">
        <p className={`text-xs font-bold ${lastWin > 0 ? 'text-amber-300' : 'text-white'}`}>{statusText}</p>
      </div>

      {/* Bottom Bar */}
      <div className="relative z-10 flex items-center justify-between px-4 pb-3 pt-1">
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            setTurbo((t) => !t);
          }}
          className={`w-10 h-10 rounded-full border-2 flex items-center justify-center cursor-pointer ${
            turbo
              ? 'bg-amber-400 border-white text-slate-950'
              : 'bg-[#2a1728]/90 border-amber-400/70 text-amber-200'
          }`}
        >
          <Zap className="w-5 h-5 fill-current" />
        </button>

        <div className="flex items-center gap-2 bg-black/45 rounded-full px-2 py-1 border border-white/15">
          <button
            type="button"
            disabled={spinning || betIdx === 0}
            onClick={() => setBetIdx((i) => Math.max(0, i - 1))}
            className="w-8 h-8 rounded-full bg-[#2b1829] border border-amber-400/60 flex items-center justify-center text-white disabled:opacity-40 cursor-pointer"
          >
            <Minus className="w-4 h-4" />
          </button>

          <div className="relative flex flex-col items-center">
            <button
              type="button"
              disabled={spinning}
              onClick={handleSpin}
              className="w-14 h-14 rounded-full bg-gradient-to-b from-emerald-400 to-emerald-700 border-[3px] border-amber-300 shadow-[0_0_16px_rgba(16,185,129,0.7)] flex items-center justify-center active:scale-95 disabled:opacity-60 cursor-pointer"
            >
              <RotateCw className={`w-7 h-7 text-white stroke-[2.8] ${spinning ? 'animate-spin' : ''}`} />
            </button>
            <span className="-mt-2 px-2.5 py-0.5 rounded-full bg-[#3a1f16] border border-amber-400 text-[10px] font-black text-amber-200 tabular-nums">
              {bet}
            </span>
          </div>

          <button
            type="button"
            disabled={spinning || betIdx === BET_TIERS.length - 1}
            onClick={() => setBetIdx((i) => Math.min(BET_TIERS.length - 1, i + 1))}
            className="w-8 h-8 rounded-full bg-[#2b1829] border border-amber-400/60 flex items-center justify-center text-white disabled:opacity-40 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            const next = !autoSpin;
            setAutoSpin(next);
            autoRef.current = next;
            if (next && !spinningRef.current) handleSpin();
          }}
          className={`w-10 h-10 rounded-full border-2 flex items-center justify-center text-xs font-black cursor-pointer ${
            autoSpin
              ? 'bg-emerald-500 border-white text-slate-950'
              : 'bg-[#2a1728]/90 border-amber-400/70 text-amber-200'
          }`}
        >
          A
        </button>
      </div>

      {showInfo && (
        <div className="absolute inset-0 z-30 bg-black/85 p-4 flex items-center justify-center">
          <div className="rounded-xl border border-amber-400 bg-[#1a103d] p-4 space-y-2 text-xs">
            <div className="flex justify-between items-center">
              <span className="font-bold text-amber-300 flex items-center gap-1.5">
                <Info className="w-4 h-4" /> Magic Lamps
              </span>
              <button type="button" onClick={() => setShowInfo(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-slate-200">
              Cocokkan simbol dari kiri ke kanan pada gulungan 5×3. Blue Genie adalah WILD. Bola koin memicu 3 guci di atas:
              DOUBLE (2x), MYSTERY (hadiah jackpot acak), dan COLLECT (kumpulkan semua nilai bola).
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
