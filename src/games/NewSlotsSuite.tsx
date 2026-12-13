import React, { useState, useEffect, useRef } from 'react';
import { Coins, Sparkles, Play, Swords, Shield, Trophy, Medal, Zap, Bell, Dumbbell } from 'lucide-react';
import { GameProps } from '../types/console';
import { soundEngine } from '../utils/sound';

interface SlotSymbol {
  id: string;
  emoji: string;
  label: string;
  weight: number;
  pay3: number;
  isWild?: boolean;
  isScatter?: boolean;
}

interface SlotThemeCfg {
  title: string;
  subtitle: string;
  borderCls: string;
  bgGradient: string;
  boardBg: string;
  titleColor: string;
  btnGradient: string;
  cols: number;
  colHeights: number[];
  symbols: SlotSymbol[];
}

const ThemedSlotMachine: React.FC<GameProps & { cfg: SlotThemeCfg }> = ({
  cfg,
  balance,
  onBalanceChange,
  onScoreChange,
  onGameStart,
  onGameOver,
  restartSignal,
}) => {
  const spawnSym = (): SlotSymbol => {
    const sum = cfg.symbols.reduce((a, b) => a + b.weight, 0);
    let r = Math.random() * sum;
    for (const s of cfg.symbols) {
      r -= s.weight;
      if (r <= 0) return s;
    }
    return cfg.symbols[cfg.symbols.length - 1];
  };

  const buildGrid = () =>
    cfg.colHeights.map((h) => Array.from({ length: h }, () => spawnSym()));

  const [grid, setGrid] = useState<SlotSymbol[][]>(() => buildGrid());
  const [bet, setBet] = useState(50);
  const [isSpinning, setIsSpinning] = useState(false);
  const [winCells, setWinCells] = useState<Set<string>>(new Set());
  const [lastWin, setLastWin] = useState(0);
  const [statusMsg, setStatusMsg] = useState(`Putar gulungan ${cfg.title} dan susun simbol berurutan dari kiri!`);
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
      setWinCells(new Set());
      setLastWin(0);
      setGrid(buildGrid());
      setStatusMsg(`Mesin ${cfg.title} direset.`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restartSignal]);

  const spin = () => {
    if (isSpinning) return;
    if (balanceRef.current < bet) {
      soundEngine.playHit();
      setStatusMsg('Saldo koin tidak mencukupi!');
      return;
    }

    const nb = balanceRef.current - bet;
    balanceRef.current = nb;
    onBalanceChange(nb, -bet, `${cfg.title} Putaran`);
    onGameStart();

    setIsSpinning(true);
    setWinCells(new Set());
    setLastWin(0);
    soundEngine.playSpinTick();
    setStatusMsg('Memutar gulungan...');

    timerRef.current = window.setTimeout(() => {
      const nextGrid = buildGrid();
      setGrid(nextGrid);
      setIsSpinning(false);

      const matched = new Set<string>();
      let totalWin = 0;

      // Evaluate left-to-right Ways
      for (const sym of cfg.symbols) {
        if (sym.isWild || sym.isScatter) continue;
        let streak = 0;
        let ways = 1;
        const coords: string[] = [];
        for (let c = 0; c < cfg.cols; c++) {
          const hits: string[] = [];
          for (let r = 0; r < cfg.colHeights[c]; r++) {
            const cell = nextGrid[c][r];
            if (cell.id === sym.id || cell.isWild) hits.push(`${c}:${r}`);
          }
          if (hits.length > 0) {
            streak += 1;
            ways *= hits.length;
            coords.push(...hits);
          } else {
            break;
          }
        }
        const minLen = cfg.cols === 3 ? 2 : 3;
        if (streak >= minLen) {
          const factor = streak === 2 ? 0.8 : streak === 3 ? 1 : streak === 4 ? 2.5 : 5;
          totalWin += Math.round(bet * sym.pay3 * factor * Math.min(ways, 6));
          coords.forEach((k) => matched.add(k));
        }
      }

      // Scatter / Cash Prize check
      const scatters: string[] = [];
      nextGrid.forEach((col, c) =>
        col.forEach((cell, r) => {
          if (cell.isScatter) scatters.push(`${c}:${r}`);
        })
      );
      if (scatters.length >= 3) {
        const bonus = bet * scatters.length * 2;
        totalWin += bonus;
        scatters.forEach((k) => matched.add(k));
      }

      setWinCells(matched);
      if (totalWin > 0) {
        const wb = balanceRef.current + totalWin;
        balanceRef.current = wb;
        onBalanceChange(wb, totalWin, `${cfg.title} Menang`);
        const ns = sessionScore + totalWin;
        setSessionScore(ns);
        onScoreChange(ns);
        setLastWin(totalWin);
        if (totalWin >= bet * 8) soundEngine.playJackpot();
        else soundEngine.playWin();
        setStatusMsg(`MENANG! +${totalWin.toLocaleString('id-ID')} koin!`);
        onGameOver(ns, totalWin);
      } else {
        soundEngine.playPop();
        setStatusMsg('Belum cocok kali ini. Putar lagi!');
      }
    }, 420);
  };

  return (
    <div className={`w-full max-w-2xl rounded-2xl border-2 ${cfg.borderCls} bg-gradient-to-b ${cfg.bgGradient} p-4 sm:p-5 shadow-2xl space-y-3.5`}>
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/15">
        <div>
          <h3 className={`text-base sm:text-lg font-black tracking-tight ${cfg.titleColor}`}>{cfg.title}</h3>
          <p className="text-[11px] text-slate-200/80">{cfg.subtitle}</p>
        </div>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/45 border border-amber-300/35 text-amber-300 text-xs font-bold tabular-nums">
          <Coins className="w-3.5 h-3.5" /> {balance.toLocaleString('id-ID')}
        </span>
      </div>

      {/* Reels Grid */}
      <div className={`rounded-2xl border-2 border-amber-400/45 ${cfg.boardBg} p-3 shadow-inner`}>
        <div
          className={`grid gap-2 items-center ${cfg.cols === 3 ? 'grid-cols-3 max-w-sm mx-auto' : 'grid-cols-5'}`}
        >
          {grid.map((col, cIdx) => (
            <div key={cIdx} className="flex flex-col gap-2">
              {col.map((cell, rIdx) => {
                const isWin = winCells.has(`${cIdx}:${rIdx}`);
                return (
                  <div
                    key={`${cIdx}-${rIdx}`}
                    className={`h-14 sm:h-16 rounded-xl border-b-4 flex flex-col items-center justify-center transition-all select-none ${
                      isSpinning ? 'animate-pulse opacity-80' : ''
                    } ${
                      isWin
                        ? 'bg-amber-200 border-amber-500 ring-2 ring-amber-300 scale-105'
                        : cell.isWild
                          ? 'bg-gradient-to-b from-amber-300 to-orange-500 border-amber-700'
                          : cell.isScatter
                            ? 'bg-gradient-to-b from-rose-500 to-red-700 border-rose-900'
                            : 'bg-white/10 border-black/40'
                    }`}
                  >
                    <span className="text-2xl sm:text-3xl leading-none">{cell.emoji}</span>
                    <span className={`text-[9px] font-bold mt-0.5 ${isWin || cell.isWild ? 'text-slate-950' : 'text-slate-200/80'}`}>
                      {cell.label}
                    </span>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-black/40 border border-white/15 px-3 py-2 text-xs">
        <span className="text-slate-100 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          {statusMsg}
        </span>
        {lastWin > 0 && (
          <span className="font-black text-amber-300 tabular-nums">+{lastWin.toLocaleString('id-ID')}</span>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {[20, 50, 100, 250].map((b) => (
            <button
              key={b}
              type="button"
              disabled={isSpinning}
              onClick={() => {
                soundEngine.playClick();
                setBet(b);
              }}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold tabular-nums border cursor-pointer disabled:opacity-50 ${
                bet === b ? 'bg-amber-400 text-slate-950 border-white' : 'bg-black/35 text-amber-200 border-amber-400/30'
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
          className={`inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-gradient-to-r ${cfg.btnGradient} hover:brightness-110 disabled:opacity-50 text-slate-950 font-black text-xs shadow-lg cursor-pointer whitespace-nowrap shrink-0 ml-auto`}
        >
          <Play className="w-4 h-4 fill-current" />
          {isSpinning ? 'Memutar...' : `Putar (${bet})`}
        </button>
      </div>
    </div>
  );
};

export const PirateChestSlot: React.FC<GameProps> = (props) => (
  <ThemedSlotMachine
    {...props}
    cfg={{
      title: 'PIRATE CHEST',
      subtitle: 'Harta Karun Bajak Laut 5×3 · Tengkorak Wild & Peti Emas Scatter',
      borderCls: 'border-amber-500/45',
      bgGradient: 'from-[#2D1A0B] via-[#1B0F06] to-[#0E0703]',
      boardBg: 'bg-[#140B04]',
      titleColor: 'text-amber-300',
      btnGradient: 'from-amber-300 to-orange-500',
      cols: 5,
      colHeights: [3, 3, 3, 3, 3],
      symbols: [
        { id: 'wild', emoji: '🏴‍☠️', label: 'WILD', weight: 6, pay3: 0, isWild: true },
        { id: 'map', emoji: '🗺️', label: 'SCATTER', weight: 6, pay3: 0, isScatter: true },
        { id: 'chest', emoji: '🧰', label: 'Peti Emas', weight: 10, pay3: 1.8 },
        { id: 'compass', emoji: '🧭', label: 'Kompas', weight: 14, pay3: 1.1 },
        { id: 'anchor', emoji: '⚓', label: 'Jangkar', weight: 18, pay3: 0.7 },
        { id: 'sword', emoji: '⚔️', label: 'Pedang', weight: 22, pay3: 0.5 },
        { id: 'coin', emoji: '🪙', label: 'Doubloon', weight: 24, pay3: 0.4 },
      ],
    }}
  />
);

export const FortuneRabbitSlot: React.FC<GameProps> = (props) => (
  <ThemedSlotMachine
    {...props}
    cfg={{
      title: 'FORTUNE RABBIT',
      subtitle: 'Formasi 3-4-3 Kelinci Hoki · Koin Wortel Emas & Simbol Keberuntungan',
      borderCls: 'border-rose-400/45',
      bgGradient: 'from-[#4F0F1C] via-[#310811] to-[#1A0409]',
      boardBg: 'bg-[#22060C]',
      titleColor: 'text-amber-300',
      btnGradient: 'from-rose-400 via-amber-400 to-yellow-400',
      cols: 3,
      colHeights: [3, 4, 3],
      symbols: [
        { id: 'rabbit', emoji: '🐰', label: 'WILD', weight: 7, pay3: 0, isWild: true },
        { id: 'carrot', emoji: '🥕', label: 'BONUS', weight: 8, pay3: 0, isScatter: true },
        { id: 'ingot', emoji: '🥇', label: 'Emas', weight: 12, pay3: 1.6 },
        { id: 'angpao', emoji: '🧧', label: 'Angpao', weight: 16, pay3: 1.0 },
        { id: 'lantern', emoji: '🏮', label: 'Lampion', weight: 20, pay3: 0.7 },
        { id: 'firecracker', emoji: '🧨', label: 'Petasan', weight: 22, pay3: 0.5 },
      ],
    }}
  />
);


interface FightSym {
  id: string;
  label: string;
  weight: number;
  pay3: number;
  isWild?: boolean;
  isScatter?: boolean;
  colorCls: string;
  Icon: React.FC<{ className?: string }>;
}

const FIGHT_SYMS: FightSym[] = [
  { id: 'wild', label: 'WILD', weight: 7, pay3: 0, isWild: true, colorCls: 'text-slate-950', Icon: Swords },
  { id: 'bell', label: 'SCATTER', weight: 6, pay3: 0, isScatter: true, colorCls: 'text-amber-100', Icon: Bell },
  { id: 'belt', label: 'Sabuk', weight: 11, pay3: 1.9, colorCls: 'text-amber-300', Icon: Trophy },
  { id: 'medal', label: 'Medali', weight: 15, pay3: 1.2, colorCls: 'text-yellow-300', Icon: Medal },
  { id: 'bolt', label: 'Kombo', weight: 18, pay3: 0.8, colorCls: 'text-sky-300', Icon: Zap },
  { id: 'guard', label: 'Tameng', weight: 21, pay3: 0.5, colorCls: 'text-emerald-300', Icon: Shield },
  { id: 'gym', label: 'Latihan', weight: 22, pay3: 0.4, colorCls: 'text-rose-200', Icon: Dumbbell },
];

const spawnFightSym = (): FightSym => {
  const sum = FIGHT_SYMS.reduce((a, b) => a + b.weight, 0);
  let r = Math.random() * sum;
  for (const s of FIGHT_SYMS) {
    r -= s.weight;
    if (r <= 0) return s;
  }
  return FIGHT_SYMS[FIGHT_SYMS.length - 1];
};

const buildFightGrid = (): FightSym[][] =>
  Array.from({ length: 5 }, () => Array.from({ length: 3 }, () => spawnFightSym()));

export const FightSlotGame: React.FC<GameProps> = ({
  balance,
  onBalanceChange,
  onScoreChange,
  onGameStart,
  onGameOver,
  restartSignal,
}) => {
  const [grid, setGrid] = useState<FightSym[][]>(() => buildFightGrid());
  const [bet, setBet] = useState(50);
  const [isSpinning, setIsSpinning] = useState(false);
  const [winCells, setWinCells] = useState<Set<string>>(new Set());
  const [lastWin, setLastWin] = useState(0);
  const [history, setHistory] = useState<{ win: number; note: string }[]>([
    { win: 140, note: 'Sabuk 3x' },
    { win: 0, note: 'Putaran' },
    { win: 95, note: 'Kombo Wild' },
  ]);
  const [statusMsg, setStatusMsg] = useState('Atur taruhan & putar gulungan Fight Slot 5×3 untuk meraih kombo juara!');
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
      setWinCells(new Set());
      setLastWin(0);
      setGrid(buildFightGrid());
      setStatusMsg('Arena Fight Slot direset.');
    }
  }, [restartSignal]);

  const spin = () => {
    if (isSpinning) return;
    if (balanceRef.current < bet) {
      soundEngine.playHit();
      setStatusMsg('Saldo koin tidak mencukupi!');
      return;
    }

    const nb = balanceRef.current - bet;
    balanceRef.current = nb;
    onBalanceChange(nb, -bet, 'Fight Slot Putaran');
    onGameStart();

    setIsSpinning(true);
    setWinCells(new Set());
    setLastWin(0);
    soundEngine.playSpinTick();
    setStatusMsg('Memutar ring Fight Slot...');

    timerRef.current = window.setTimeout(() => {
      const nextGrid = buildFightGrid();
      setGrid(nextGrid);
      setIsSpinning(false);

      const matched = new Set<string>();
      let totalWin = 0;
      let winNote = 'Kombo';

      for (const sym of FIGHT_SYMS) {
        if (sym.isWild || sym.isScatter) continue;
        let streak = 0;
        let ways = 1;
        const coords: string[] = [];
        for (let c = 0; c < 5; c++) {
          const hits: string[] = [];
          for (let r = 0; r < 3; r++) {
            const cell = nextGrid[c][r];
            if (cell.id === sym.id || cell.isWild) hits.push(`${c}:${r}`);
          }
          if (hits.length > 0) {
            streak += 1;
            ways *= hits.length;
            coords.push(...hits);
          } else {
            break;
          }
        }
        if (streak >= 3) {
          const factor = streak === 3 ? 1 : streak === 4 ? 2.5 : 5;
          totalWin += Math.round(bet * sym.pay3 * factor * Math.min(ways, 6));
          coords.forEach((k) => matched.add(k));
          winNote = `${sym.label} ${streak}x`;
        }
      }

      const scatters: string[] = [];
      nextGrid.forEach((col, c) =>
        col.forEach((cell, r) => {
          if (cell.isScatter) scatters.push(`${c}:${r}`);
        })
      );
      if (scatters.length >= 3) {
        totalWin += bet * scatters.length * 2;
        scatters.forEach((k) => matched.add(k));
        winNote = `Bel ${scatters.length}x`;
      }

      setWinCells(matched);
      if (totalWin > 0) {
        const wb = balanceRef.current + totalWin;
        balanceRef.current = wb;
        onBalanceChange(wb, totalWin, `Fight Slot Menang (${winNote})`);
        const ns = sessionScore + totalWin;
        setSessionScore(ns);
        onScoreChange(ns);
        setLastWin(totalWin);
        if (totalWin >= bet * 8) soundEngine.playJackpot();
        else soundEngine.playWin();
        setHistory((prev) => [{ win: totalWin, note: winNote }, ...prev.slice(0, 7)]);
        setStatusMsg(`KO MENANG (${winNote})! +${totalWin.toLocaleString('id-ID')} koin!`);
        onGameOver(ns, totalWin);
      } else {
        soundEngine.playPop();
        setHistory((prev) => [{ win: 0, note: 'Putaran' }, ...prev.slice(0, 7)]);
        setStatusMsg('Belum cocok kali ini. Putar ring lagi!');
        onGameOver(sessionScore, 0);
      }
    }, 450);
  };

  return (
    <div className="w-full max-w-2xl rounded-2xl border-2 border-red-500/45 bg-gradient-to-b from-[#3B0A0A] via-[#210607] to-[#100304] p-4 sm:p-5 shadow-2xl space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/15">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-red-500 to-amber-400 flex items-center justify-center shadow">
            <Swords className="w-5 h-5 text-slate-950" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-black tracking-tight text-red-300">FIGHT SLOT</h3>
            <p className="text-[11px] text-slate-200/80">Arena Ring 5×3 · Wild Kombo &amp; Bel Juara Scatter</p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/45 border border-amber-300/35 text-amber-300 text-xs font-bold tabular-nums">
          <Coins className="w-3.5 h-3.5" /> {balance.toLocaleString('id-ID')}
        </span>
      </div>

      {/* History Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <span className="text-[10px] text-rose-200/75 shrink-0">Riwayat Putaran:</span>
        {history.map((h, i) => (
          <span
            key={i}
            className={`px-2 py-0.5 rounded-md text-[10px] font-bold tabular-nums shrink-0 border ${
              h.win > 0
                ? 'bg-amber-400/20 border-amber-300/45 text-amber-200'
                : 'bg-black/35 border-white/10 text-slate-400'
            }`}
          >
            {h.win > 0 ? `${h.note} (+${h.win})` : 'Belum Cocok'}
          </span>
        ))}
      </div>

      {/* Reels Grid */}
      <div className="rounded-2xl border-2 border-amber-400/45 bg-[#170405] p-3 shadow-inner">
        <div className="grid grid-cols-5 gap-2 items-center">
          {grid.map((col, cIdx) => (
            <div key={cIdx} className="flex flex-col gap-2">
              {col.map((cell, rIdx) => {
                const isWin = winCells.has(`${cIdx}:${rIdx}`);
                const IconComp = cell.Icon;
                return (
                  <div
                    key={`${cIdx}-${rIdx}`}
                    className={`h-14 sm:h-16 rounded-xl border-b-4 flex flex-col items-center justify-center transition-all select-none ${
                      isSpinning ? 'animate-pulse opacity-80' : ''
                    } ${
                      isWin
                        ? 'bg-amber-200 border-amber-500 ring-2 ring-amber-300 scale-105'
                        : cell.isWild
                          ? 'bg-gradient-to-b from-amber-300 to-orange-500 border-amber-700'
                          : cell.isScatter
                            ? 'bg-gradient-to-b from-rose-500 to-red-700 border-rose-900'
                            : 'bg-white/10 border-black/40'
                    }`}
                  >
                    <IconComp className={`w-6 h-6 sm:w-7 sm:h-7 ${isWin ? 'text-slate-950' : cell.colorCls}`} />
                    <span className={`text-[9px] font-bold mt-0.5 ${isWin || cell.isWild ? 'text-slate-950' : 'text-slate-200/85'}`}>
                      {cell.label}
                    </span>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-black/40 border border-white/15 px-3 py-2 text-xs">
        <span className="text-slate-100 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          {statusMsg}
        </span>
        {lastWin > 0 && (
          <span className="font-black text-amber-300 tabular-nums">+{lastWin.toLocaleString('id-ID')}</span>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {[20, 50, 100, 250].map((b) => (
            <button
              key={b}
              type="button"
              disabled={isSpinning}
              onClick={() => {
                soundEngine.playClick();
                setBet(b);
              }}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold tabular-nums border cursor-pointer disabled:opacity-50 ${
                bet === b ? 'bg-amber-400 text-slate-950 border-white' : 'bg-black/35 text-amber-200 border-amber-400/30'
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
          className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-gradient-to-r from-red-500 via-amber-400 to-yellow-400 hover:brightness-110 disabled:opacity-50 text-slate-950 font-black text-xs shadow-lg cursor-pointer whitespace-nowrap shrink-0 ml-auto"
        >
          <Play className="w-4 h-4 fill-current" />
          {isSpinning ? 'Memutar...' : `Putar (${bet})`}
        </button>
      </div>
    </div>
  );
};
