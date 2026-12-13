import React, { useState, useEffect, useRef } from 'react';
import { Coins, Zap, Play } from 'lucide-react';
import { GameProps } from '../types/console';
import { soundEngine } from '../utils/sound';

interface OlyCell {
  uid: number;
  symId: string;
  multVal?: number;
  winning?: boolean;
  isNew?: boolean;
}

interface OlySymbol {
  id: string;
  label: string;
  weight: number;
  basePay: number;
  tileBg: string;
}

const SYMBOLS: OlySymbol[] = [
  { id: 'crown', label: 'Mahkota Zeus', weight: 6, basePay: 3.5, tileBg: 'from-[#3B2608]/90 to-[#1D1204]/95' },
  { id: 'hourglass', label: 'Jam Pasir', weight: 8, basePay: 2.2, tileBg: 'from-[#2D1A4A]/90 to-[#170D28]/95' },
  { id: 'ring', label: 'Cincin Emas', weight: 10, basePay: 1.6, tileBg: 'from-[#3E132B]/90 to-[#200816]/95' },
  { id: 'chalice', label: 'Piala Suci', weight: 12, basePay: 1.3, tileBg: 'from-[#0E2F4F]/90 to-[#07182B]/95' },
  { id: 'ruby', label: 'Rubi', weight: 16, basePay: 0.9, tileBg: 'from-[#3A0C16]/90 to-[#1E050B]/95' },
  { id: 'emerald', label: 'Zamrud', weight: 17, basePay: 0.7, tileBg: 'from-[#083324]/90 to-[#041B13]/95' },
  { id: 'sapphire', label: 'Safir', weight: 18, basePay: 0.55, tileBg: 'from-[#0A254E]/90 to-[#05132B]/95' },
  { id: 'amethyst', label: 'Kecubung', weight: 18, basePay: 0.45, tileBg: 'from-[#2A114B]/90 to-[#160829]/95' },
  { id: 'scatter', label: 'Zeus Scatter', weight: 4, basePay: 0, tileBg: 'from-[#422D06]/95 to-[#1F1503]/95' },
];

const MULT_POOL = [2, 3, 4, 5, 8, 10, 15, 25, 50, 100];
const BETS = [20, 50, 100, 250];
const ROWS = 5;
const COLS = 6;

let uidSeq = 1;

const pickRandomCell = (allowMult: boolean, isNew = false): OlyCell => {
  if (allowMult && Math.random() < 0.065) {
    const m = MULT_POOL[Math.floor(Math.random() * (Math.random() < 0.72 ? 5 : MULT_POOL.length))];
    return { uid: uidSeq++, symId: 'orb', multVal: m, isNew };
  }
  const totalW = SYMBOLS.reduce((a, b) => a + b.weight, 0);
  let r = Math.random() * totalW;
  for (const s of SYMBOLS) {
    r -= s.weight;
    if (r <= 0) return { uid: uidSeq++, symId: s.id, isNew };
  }
  return { uid: uidSeq++, symId: 'sapphire', isNew };
};

const createInitialGrid = (): OlyCell[][] =>
  Array.from({ length: COLS }, () => Array.from({ length: ROWS }, () => pickRandomCell(false, false)));

const renderOlympusSymbolSvg = (symId: string, multVal?: number) => {
  if (symId === 'orb') {
    const val = multVal || 2;
    const ring =
      val >= 50
        ? { outer: '#F59E0B', inner: '#FEF08A', glow: '#EF4444' }
        : val >= 15
          ? { outer: '#A855F7', inner: '#F3E8FF', glow: '#EC4899' }
          : val >= 8
            ? { outer: '#0EA5E9', inner: '#E0F2FE', glow: '#22D3EE' }
            : { outer: '#10B981', inner: '#D1FAE5', glow: '#34D399' };

    return (
      <svg viewBox="0 0 64 64" className="w-9 h-9 sm:w-11 sm:h-11 drop-shadow">
        <defs>
          <radialGradient id={`orb-${val}`} cx="40%" cy="35%" r="60%">
            <stop offset="0%" stopColor={ring.inner} />
            <stop offset="55%" stopColor={ring.outer} />
            <stop offset="100%" stopColor="#0F172A" />
          </radialGradient>
        </defs>
        <circle cx="32" cy="32" r="24" fill={`url(#orb-${val})`} stroke="#FDE047" strokeWidth="2.5" />
        <path d="M 16 18 L 23 24 M 48 18 L 41 24 M 16 46 L 23 40 M 48 46 L 41 40" stroke="#FEF08A" strokeWidth="2" strokeLinecap="round" />
        <polygon points="35,11 26,30 33,30 28,46 41,25 34,25" fill="#FEF08A" fillOpacity="0.4" />
        <text x="32" y="38" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.5" paintOrder="stroke" fontSize="15" fontWeight="900" textAnchor="middle">
          {val}x
        </text>
      </svg>
    );
  }

  switch (symId) {
    case 'crown':
      return (
        <svg viewBox="0 0 64 64" className="w-8 h-8 sm:w-10 sm:h-10 drop-shadow">
          <path d="M10 46 L14 22 L25 32 L32 16 L39 32 L50 22 L54 46 Z" fill="#FACC15" stroke="#FEF08A" strokeWidth="2" strokeLinejoin="round" />
          <rect x="12" y="45" width="40" height="7" rx="3" fill="#B45309" stroke="#FDE047" strokeWidth="1.5" />
          <circle cx="32" cy="14" r="3.5" fill="#EF4444" stroke="#FEF08A" strokeWidth="1" />
          <circle cx="14" cy="20" r="2.8" fill="#38BDF8" />
          <circle cx="50" cy="20" r="2.8" fill="#38BDF8" />
          <circle cx="32" cy="38" r="4" fill="#DC2626" />
        </svg>
      );
    case 'hourglass':
      return (
        <svg viewBox="0 0 64 64" className="w-8 h-8 sm:w-10 sm:h-10 drop-shadow">
          <rect x="16" y="10" width="32" height="5" rx="2" fill="#F59E0B" stroke="#FEF08A" strokeWidth="1.2" />
          <rect x="16" y="49" width="32" height="5" rx="2" fill="#F59E0B" stroke="#FEF08A" strokeWidth="1.2" />
          <path d="M20 15 L44 15 L34 31 L44 49 L20 49 L30 31 Z" fill="#38BDF8" fillOpacity="0.28" stroke="#FDE047" strokeWidth="2" strokeLinejoin="round" />
          <polygon points="24,47 40,47 32,37" fill="#FBBF24" />
          <polygon points="25,18 39,18 32,27" fill="#FDE68A" />
        </svg>
      );
    case 'ring':
      return (
        <svg viewBox="0 0 64 64" className="w-8 h-8 sm:w-10 sm:h-10 drop-shadow">
          <circle cx="32" cy="36" r="15" fill="none" stroke="#FACC15" strokeWidth="6" />
          <circle cx="32" cy="36" r="15" fill="none" stroke="#FEF08A" strokeWidth="1.5" />
          <polygon points="32,10 41,19 32,27 23,19" fill="#EC4899" stroke="#FBCFE8" strokeWidth="1.5" />
        </svg>
      );
    case 'chalice':
      return (
        <svg viewBox="0 0 64 64" className="w-8 h-8 sm:w-10 sm:h-10 drop-shadow">
          <path d="M18 14 L46 14 L43 30 C42 37 22 37 21 30 Z" fill="#F59E0B" stroke="#FEF08A" strokeWidth="2" />
          <rect x="29" y="35" width="6" height="12" fill="#D97706" />
          <rect x="21" y="46" width="22" height="6" rx="2.5" fill="#FACC15" stroke="#FEF08A" strokeWidth="1.2" />
          <circle cx="32" cy="24" r="4" fill="#38BDF8" />
        </svg>
      );
    case 'ruby':
      return (
        <svg viewBox="0 0 64 64" className="w-8 h-8 sm:w-10 sm:h-10 drop-shadow">
          <polygon points="22,14 42,14 52,28 32,52 12,28" fill="#DC2626" stroke="#FCA5A5" strokeWidth="2" strokeLinejoin="round" />
          <polygon points="24,18 40,18 45,28 32,45 19,28" fill="#EF4444" />
          <polygon points="26,20 38,20 32,29" fill="#FECACA" fillOpacity="0.65" />
        </svg>
      );
    case 'emerald':
      return (
        <svg viewBox="0 0 64 64" className="w-8 h-8 sm:w-10 sm:h-10 drop-shadow">
          <polygon points="32,12 48,22 48,42 32,52 16,42 16,22" fill="#059669" stroke="#6EE7B7" strokeWidth="2" />
          <polygon points="32,18 42,25 42,39 32,46 22,39 22,25" fill="#10B981" />
          <polygon points="25,24 32,20 37,25 32,31" fill="#A7F3D0" fillOpacity="0.65" />
        </svg>
      );
    case 'sapphire':
      return (
        <svg viewBox="0 0 64 64" className="w-8 h-8 sm:w-10 sm:h-10 drop-shadow">
          <polygon points="32,11 51,32 32,53 13,32" fill="#2563EB" stroke="#93C5FD" strokeWidth="2" />
          <polygon points="32,18 44,32 32,46 20,32" fill="#3B82F6" />
          <polygon points="26,26 32,20 37,26 32,32" fill="#DBEAFE" fillOpacity="0.7" />
        </svg>
      );
    case 'amethyst':
      return (
        <svg viewBox="0 0 64 64" className="w-8 h-8 sm:w-10 sm:h-10 drop-shadow">
          <polygon points="32,12 49,25 43,50 21,50 15,25" fill="#7C3AED" stroke="#DDD6FE" strokeWidth="2" />
          <polygon points="32,18 42,27 38,44 26,44 22,27" fill="#8B5CF6" />
          <polygon points="27,24 32,19 36,24" fill="#EDE9FE" fillOpacity="0.7" />
        </svg>
      );
    case 'scatter':
    default:
      return (
        <svg viewBox="0 0 64 64" className="w-9 h-9 sm:w-10 sm:h-10 drop-shadow">
          <circle cx="32" cy="32" r="23" fill="#78350F" stroke="#FDE047" strokeWidth="2.5" />
          <polygon points="36,12 22,33 32,33 26,52 44,29 34,29" fill="#FACC15" stroke="#FEF9C3" strokeWidth="1.5" />
          <text x="32" y="57" fill="#FEF08A" fontSize="8" fontWeight="900" textAnchor="middle">SCATTER</text>
        </svg>
      );
  }
};

export const GatesOfOlympus: React.FC<GameProps> = ({
  balance,
  onBalanceChange,
  onScoreChange,
  onGameStart,
  onGameOver,
  restartSignal,
}) => {
  const [grid, setGrid] = useState<OlyCell[][]>(createInitialGrid);
  const [bet, setBet] = useState(50);
  const [isSpinning, setIsSpinning] = useState(false);
  const [zeusMood, setZeusMood] = useState<'idle' | 'casting' | 'thunder' | 'win'>('idle');
  const [lightningFlashKey, setLightningFlashKey] = useState(0);
  const [freeSpins, setFreeSpins] = useState(0);
  const [globalMult, setGlobalMult] = useState(0);
  const [spinTumbleTotal, setSpinTumbleTotal] = useState(0);
  const [lastWin, setLastWin] = useState(0);
  const [statusMsg, setStatusMsg] = useState('Cocokkan 8+ simbol di mana saja untuk Tumble & Petir Pengali Zeus!');
  const [sessionScore, setSessionScore] = useState(0);

  const balanceRef = useRef(balance);
  const mountedRef = useRef(true);

  useEffect(() => {
    balanceRef.current = balance;
  }, [balance]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (restartSignal > 0) {
      setIsSpinning(false);
      setZeusMood('idle');
      setFreeSpins(0);
      setGlobalMult(0);
      setSpinTumbleTotal(0);
      setLastWin(0);
      setGrid(createInitialGrid());
      setStatusMsg('Kuil Olympus direset. Tekan Putar untuk memanggil Zeus!');
    }
  }, [restartSignal]);

  const sleep = (ms: number) => new Promise((res) => window.setTimeout(res, ms));

  const spin = async () => {
    if (isSpinning) return;
    const usingFreeSpin = freeSpins > 0;
    if (!usingFreeSpin && balanceRef.current < bet) {
      soundEngine.playHit();
      setStatusMsg('Saldo koin tidak mencukupi! Turunkan taruhan atau klaim Rewarded Ad.');
      return;
    }

    if (!usingFreeSpin) {
      const nb = balanceRef.current - bet;
      balanceRef.current = nb;
      onBalanceChange(nb, -bet, 'Gates of Olympus Putaran');
      setGlobalMult(0);
    } else {
      setFreeSpins((f) => Math.max(0, f - 1));
    }

    onGameStart();
    setIsSpinning(true);
    setZeusMood('casting');
    setSpinTumbleTotal(0);
    setLastWin(0);
    soundEngine.playSpinTick();
    setStatusMsg(usingFreeSpin ? `FREE SPIN OLYMPUS! Pengali global: ${Math.max(1, globalMult)}x` : 'Zeus membuka Gerbang Olympus...');

    let currentGrid: OlyCell[][] = Array.from({ length: COLS }, () =>
      Array.from({ length: ROWS }, () => pickRandomCell(true, true))
    );
    setGrid(currentGrid);
    await sleep(360);
    if (!mountedRef.current) return;

    const hasOrbs = currentGrid.flat().some((c) => c.symId === 'orb');
    if (hasOrbs) {
      setZeusMood('thunder');
      setLightningFlashKey((k) => k + 1);
      soundEngine.playBounce();
    }

    let tumbleBaseWin = 0;
    let spinOrbSum = 0;
    let cascadeCount = 0;

    while (cascadeCount < 8) {
      const counts: Record<string, number> = {};
      let scatterCount = 0;
      for (let c = 0; c < COLS; c++) {
        for (let r = 0; r < ROWS; r++) {
          const cell = currentGrid[c][r];
          if (cell.symId === 'scatter') scatterCount += 1;
          else if (cell.symId !== 'orb') counts[cell.symId] = (counts[cell.symId] || 0) + 1;
        }
      }

      const winningSyms = new Set(Object.keys(counts).filter((id) => counts[id] >= 8));

      if (cascadeCount === 0 && scatterCount >= 4) {
        setFreeSpins((f) => f + 8);
        setZeusMood('thunder');
        setLightningFlashKey((k) => k + 1);
        soundEngine.playJackpot();
        setStatusMsg('4+ SCATTER ZEUS! +8 Free Spins diaktifkan!');
      }

      if (winningSyms.size === 0) break;

      cascadeCount += 1;
      let stepPay = 0;
      winningSyms.forEach((id) => {
        const meta = SYMBOLS.find((s) => s.id === id);
        if (meta) {
          const extraFactor = 1 + (counts[id] - 8) * 0.25;
          stepPay += Math.round(bet * meta.basePay * extraFactor);
        }
      });
      tumbleBaseWin += stepPay;
      setSpinTumbleTotal(tumbleBaseWin);

      const highlighted = currentGrid.map((col) =>
        col.map((cell) => ({
          ...cell,
          isNew: false,
          winning: winningSyms.has(cell.symId),
        }))
      );
      setGrid(highlighted);
      soundEngine.playPop();
      setStatusMsg(`Tumble #${cascadeCount}! +${stepPay.toLocaleString('id-ID')} koin dasar...`);
      await sleep(430);
      if (!mountedRef.current) return;

      const nextGrid: OlyCell[][] = currentGrid.map((col) => {
        const survivors = col
          .filter((cell) => !winningSyms.has(cell.symId))
          .map((cell) => ({ ...cell, isNew: false, winning: false }));
        const missing = ROWS - survivors.length;
        const fresh = Array.from({ length: missing }, () => pickRandomCell(true, true));
        return [...fresh, ...survivors];
      });
      currentGrid = nextGrid;
      setGrid(currentGrid);

      if (currentGrid.flat().some((c) => c.symId === 'orb' && c.isNew)) {
        setZeusMood('thunder');
        setLightningFlashKey((k) => k + 1);
        soundEngine.playBounce();
      }

      await sleep(310);
      if (!mountedRef.current) return;
    }

    for (let c = 0; c < COLS; c++) {
      for (let r = 0; r < ROWS; r++) {
        const cell = currentGrid[c][r];
        if (cell.symId === 'orb' && cell.multVal) {
          spinOrbSum += cell.multVal;
        }
      }
    }

    if (tumbleBaseWin > 0) {
      let appliedMult = 1;
      if (usingFreeSpin) {
        const nextGlobal = globalMult + spinOrbSum;
        setGlobalMult(nextGlobal);
        appliedMult = Math.max(1, nextGlobal);
      } else {
        appliedMult = Math.max(1, spinOrbSum);
      }
      const finalTotal = tumbleBaseWin * appliedMult;
      const nb = balanceRef.current + finalTotal;
      balanceRef.current = nb;
      onBalanceChange(nb, finalTotal, `Gates of Olympus Menang (${appliedMult}x)`);
      const nextScore = sessionScore + finalTotal;
      setSessionScore(nextScore);
      onScoreChange(nextScore);
      setLastWin(finalTotal);
      setZeusMood('win');
      if (appliedMult >= 10 || finalTotal >= bet * 15) {
        setLightningFlashKey((k) => k + 1);
        soundEngine.playJackpot();
      } else {
        soundEngine.playWin();
      }
      setStatusMsg(
        appliedMult > 1
          ? `PETIR ZEUS ${appliedMult}X! Total kemenangan +${finalTotal.toLocaleString('id-ID')} koin!`
          : `Tumble Olympus Menang +${finalTotal.toLocaleString('id-ID')} koin!`
      );
      onGameOver(nextScore, finalTotal);
    } else {
      setZeusMood('idle');
      setStatusMsg('Belum ada 8 simbol kembar. Tekan Putar lagi!');
    }

    setIsSpinning(false);
  };

  return (
    <div className="relative w-full max-w-2xl rounded-2xl border-2 border-amber-400/45 bg-gradient-to-b from-[#173A7A] via-[#132554] to-[#0A132B] p-3.5 sm:p-5 shadow-2xl overflow-hidden space-y-3">
      {/* Marble Temple Pillars & Sky Clouds */}
      <div className="absolute inset-y-0 left-0 w-7 bg-gradient-to-r from-slate-200/15 via-slate-300/10 to-transparent border-r border-amber-300/20 pointer-events-none" />
      <div className="absolute inset-y-0 right-0 w-7 bg-gradient-to-l from-slate-200/15 via-slate-300/10 to-transparent border-l border-amber-300/20 pointer-events-none" />
      {lightningFlashKey > 0 && (
        <div
          key={lightningFlashKey}
          className="absolute inset-0 bg-gradient-to-b from-cyan-300/35 via-amber-200/20 to-transparent pointer-events-none animate-lightning-flash z-10"
        />
      )}

      {/* Top Olympus Header + Zeus Avatar */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 pb-2.5 border-b border-amber-300/25">
        <div className="flex items-center gap-3">
          {/* Illustrated Reactive Zeus Character */}
          <div className="w-14 h-14 rounded-xl border-2 border-amber-300/60 bg-gradient-to-b from-sky-500/30 to-indigo-950 flex items-center justify-center overflow-hidden shadow-lg shrink-0 animate-zeus-float">
            <svg viewBox="0 0 64 64" className="w-13 h-13">
              <circle cx="32" cy="30" r="24" fill={zeusMood === 'thunder' || zeusMood === 'win' ? '#FACC15' : '#38BDF8'} fillOpacity="0.2" />
              {/* Flowing White Hair & Crown */}
              <path d="M14 26 Q14 8 32 7 Q50 8 50 26 Q53 35 46 40 L18 40 Q11 35 14 26 Z" fill="#F8FAFC" />
              <path d="M18 16 L25 10 L32 15 L39 10 L46 16" fill="none" stroke="#FACC15" strokeWidth="3" strokeLinecap="round" />
              {/* Face */}
              <circle cx="32" cy="25" r="11" fill="#FDBA74" />
              {/* Glowing Zeus Eyes */}
              <circle cx="28" cy="23" r="2" fill={zeusMood === 'idle' ? '#0284C7' : '#22D3EE'} />
              <circle cx="36" cy="23" r="2" fill={zeusMood === 'idle' ? '#0284C7' : '#22D3EE'} />
              {/* Flowing Beard */}
              <path d="M18 28 Q20 50 32 56 Q44 50 46 28 Q38 35 32 33 Q26 35 18 28 Z" fill="#E2E8F0" />
              {/* Thunderbolt */}
              <polygon
                points="52,14 44,28 50,28 45,42 58,24 52,24"
                fill="#FACC15"
                stroke="#FEF9C3"
                strokeWidth="1"
              />
            </svg>
          </div>
          <div>
            <h3 className="text-base font-extrabold text-amber-300 tracking-tight">GATES OF OLYMPUS</h3>
            <p className="text-[11px] text-sky-100/85">6×5 Kuil Marmer · Tumble &amp; Bola Petir 2x–100x</p>
          </div>
        </div>

        <div className="flex items-center gap-2 tabular-nums">
          {freeSpins > 0 && (
            <span className="px-2.5 py-1 rounded-lg bg-amber-400/25 border border-amber-300 text-amber-200 text-xs font-extrabold">
              Free Spin: {freeSpins} {globalMult > 0 ? `· ${globalMult}x` : ''}
            </span>
          )}
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/45 border border-amber-300/35 text-amber-300 text-xs font-bold">
            <Coins className="w-3.5 h-3.5" /> {balance.toLocaleString('id-ID')}
          </span>
        </div>
      </div>

      {/* 6x5 Marble & Gold Framed Reel Grid */}
      <div className="relative z-10 rounded-xl border-2 border-amber-300/60 bg-gradient-to-b from-[#0C1D44] to-[#071029] p-2 sm:p-3 shadow-[inset_0_0_24px_rgba(250,204,21,0.12)]">
        <div className="grid grid-cols-6 gap-1.5 sm:gap-2">
          {Array.from({ length: ROWS }).map((_, rIdx) =>
            Array.from({ length: COLS }).map((__, cIdx) => {
              const cell = grid[cIdx][rIdx];
              const isOrb = cell.symId === 'orb';
              const meta = SYMBOLS.find((s) => s.id === cell.symId);
              return (
                <div
                  key={`${cIdx}-${rIdx}-${cell.uid}`}
                  style={{ animationDelay: cell.isNew ? `${cIdx * 35}ms` : '0ms' }}
                  className={`aspect-square rounded-lg border flex items-center justify-center select-none transition-transform duration-200 ${
                    cell.isNew ? 'animate-tumble-drop' : ''
                  } ${
                    cell.winning
                      ? 'animate-tumble-pop border-amber-300 bg-amber-400/30 ring-2 ring-amber-300 shadow-lg shadow-amber-400/35'
                      : isOrb
                        ? 'border-cyan-300 bg-gradient-to-br from-sky-500/35 to-indigo-900/80 shadow-md shadow-cyan-400/25'
                        : `border-amber-200/20 bg-gradient-to-b ${meta?.tileBg || 'from-slate-800 to-slate-950'}`
                  }`}
                >
                  {renderOlympusSymbolSvg(cell.symId, cell.multVal)}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Win Breakdown & Status Banner */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-black/45 border border-amber-300/25 px-3 py-2 text-xs">
        <span className="text-sky-100 flex items-center gap-1.5">
          <Zap className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          {statusMsg}
        </span>
        <div className="flex items-center gap-2 tabular-nums shrink-0">
          {spinTumbleTotal > 0 && isSpinning && (
            <span className="font-bold text-amber-200">Tumble: {spinTumbleTotal.toLocaleString('id-ID')}</span>
          )}
          {lastWin > 0 && (
            <span className="font-black text-emerald-300">+{lastWin.toLocaleString('id-ID')}</span>
          )}
        </div>
      </div>

      {/* Bet & Spin Controls */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-sky-200/80 mr-1">Taruhan:</span>
          {BETS.map((b) => (
            <button
              key={b}
              type="button"
              disabled={isSpinning || freeSpins > 0}
              onClick={() => {
                soundEngine.playClick();
                setBet(b);
              }}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold tabular-nums border cursor-pointer disabled:opacity-50 ${
                bet === b
                  ? 'bg-amber-400 text-slate-950 border-amber-100 shadow'
                  : 'bg-black/35 text-amber-200 border-amber-400/25'
              }`}
            >
              {b}
            </button>
          ))}
        </div>

        <button
          type="button"
          disabled={isSpinning}
          onClick={spin}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-500 hover:brightness-110 disabled:opacity-50 text-slate-950 font-extrabold text-xs shadow-lg shadow-amber-500/25 cursor-pointer whitespace-nowrap shrink-0 ml-auto"
        >
          <Play className="w-4 h-4 fill-current" />
          {isSpinning
            ? 'Tumble Berjalan...'
            : freeSpins > 0
              ? `Putar Free Spin (${freeSpins})`
              : `Putar (${bet})`}
        </button>
      </div>
    </div>
  );
};
