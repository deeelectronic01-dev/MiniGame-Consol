import React, { useState, useEffect, useRef, useCallback } from 'react';
import { HelpCircle, Volume2, Trash2, Wifi, Play, RotateCcw, X } from 'lucide-react';
import { GameProps } from '../types/console';
import { soundEngine } from '../utils/sound';

const WHEEL_ORDER = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10,
  5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
];

const RED_NUMBERS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

const CHIPS = [
  { value: 10, label: '10', bg: 'from-blue-400 to-blue-700 border-blue-100' },
  { value: 30, label: '30', bg: 'from-pink-400 to-rose-600 border-pink-100' },
  { value: 100, label: '100', bg: 'from-orange-400 to-orange-700 border-orange-100' },
  { value: 300, label: '300', bg: 'from-cyan-400 to-sky-700 border-cyan-100' },
];

type BetBoxKey = '0' | '1-12' | '13-24' | '25-36' | 'merah' | 'hitam' | 'lajang' | 'dobel';

const BET_BOXES: { key: BetBoxKey; title: string; multLabel: string; cap: number }[] = [
  { key: '0', title: '0', multLabel: 'x36', cap: 600 },
  { key: '1-12', title: '1-12', multLabel: 'x3', cap: 300 },
  { key: '13-24', title: '13-24', multLabel: 'x3', cap: 300 },
  { key: '25-36', title: '25-36', multLabel: 'x3', cap: 300 },
  { key: 'merah', title: 'Merah', multLabel: 'x2', cap: 600 },
  { key: 'hitam', title: 'Hitam', multLabel: 'x2', cap: 600 },
  { key: 'lajang', title: 'Lajang', multLabel: 'x2', cap: 600 },
  { key: 'dobel', title: 'Dobel', multLabel: 'x2', cap: 600 },
];

export const RouletteGame: React.FC<GameProps> = ({
  balance,
  onBalanceChange,
  onScoreChange,
  onGameStart,
  onGameOver,
  restartSignal,
}) => {
  const [selectedChip, setSelectedChip] = useState(10);
  const [bets, setBets] = useState<Partial<Record<BetBoxKey, number>>>({});
  const [lastBets, setLastBets] = useState<Partial<Record<BetBoxKey, number>>>({});
  const [isSpinning, setIsSpinning] = useState(false);
  const [wheelDeg, setWheelDeg] = useState(0);
  const [ballDeg, setBallDeg] = useState(0);
  const [ballInset, setBallInset] = useState(22);
  const [latestNum, setLatestNum] = useState<number>(13);
  const [roundNo, setRoundNo] = useState(1213000536);
  const [countdown, setCountdown] = useState(10);
  const [statusMsg, setStatusMsg] = useState('Pilih chip & pasang di kotak taruhan!');
  const [showHelp, setShowHelp] = useState(false);

  const balanceRef = useRef(balance);
  const betsRef = useRef(bets);
  const spinningRef = useRef(false);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    balanceRef.current = balance;
  }, [balance]);

  useEffect(() => {
    betsRef.current = bets;
  }, [bets]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  useEffect(() => {
    if (restartSignal > 0) {
      clearTimers();
      spinningRef.current = false;
      setIsSpinning(false);
      setBets({});
      setCountdown(10);
      setStatusMsg('Pilih chip & pasang di kotak taruhan!');
    }
  }, [restartSignal, clearTimers]);

  const totalBet = Object.values(bets).reduce((s, v) => s + (v || 0), 0);

  const evaluate = (num: number, placed: Partial<Record<BetBoxKey, number>>): number => {
    let win = 0;
    const isRed = RED_NUMBERS.has(num);
    const isBlack = num !== 0 && !isRed;
    if (placed['0'] && num === 0) win += placed['0'] * 36;
    if (placed['1-12'] && num >= 1 && num <= 12) win += placed['1-12'] * 3;
    if (placed['13-24'] && num >= 13 && num <= 24) win += placed['13-24'] * 3;
    if (placed['25-36'] && num >= 25 && num <= 36) win += placed['25-36'] * 3;
    if (placed.merah && isRed) win += placed.merah * 2;
    if (placed.hitam && isBlack) win += placed.hitam * 2;
    if (placed.lajang && num !== 0 && num % 2 === 1) win += placed.lajang * 2;
    if (placed.dobel && num !== 0 && num % 2 === 0) win += placed.dobel * 2;
    return win;
  };

  const spinWheel = useCallback(() => {
    if (spinningRef.current) return;
    const snap = { ...betsRef.current };
    const stake = Object.values(snap).reduce((s, v) => s + (v || 0), 0);
    if (stake <= 0) {
      setCountdown(10);
      return;
    }
    if (balanceRef.current < stake) {
      setStatusMsg('Saldo koin tidak cukup!');
      return;
    }

    onGameStart();
    setLastBets(snap);
    const afterBet = balanceRef.current - stake;
    balanceRef.current = afterBet;
    onBalanceChange(afterBet, -stake, 'Roulette Taruhan Meja');

    spinningRef.current = true;
    setIsSpinning(true);
    setBallInset(12);
    setStatusMsg('Bola berputar...');

    const pocketIdx = Math.floor(Math.random() * 37);
    const resultNum = WHEEL_ORDER[pocketIdx];
    const sliceDeg = 360 / 37;
    const newWheelDeg = wheelDeg + 720 + Math.random() * 140;
    const targetScreenDeg = (newWheelDeg + pocketIdx * sliceDeg) % 360;
    const newBallDeg = ballDeg - 1080 + (targetScreenDeg - (ballDeg % 360));

    setWheelDeg(newWheelDeg);
    setBallDeg(newBallDeg);
    soundEngine.playSpinTick();

    const tDrop = window.setTimeout(() => setBallInset(30), 1300);
    const tEnd = window.setTimeout(() => {
      spinningRef.current = false;
      setIsSpinning(false);
      setLatestNum(resultNum);
      setRoundNo((r) => r + 1);
      setCountdown(10);

      const payout = evaluate(resultNum, snap);
      if (payout > 0) {
        const nextBal = balanceRef.current + payout;
        balanceRef.current = nextBal;
        onBalanceChange(nextBal, payout, `Roulette Menang Angka ${resultNum}`);
        onScoreChange(payout);
        onGameOver(payout, payout);
        soundEngine.playWin();
        setStatusMsg(`Hasil ${resultNum}! Menang +${payout.toLocaleString('id-ID')} Koin!`);
      } else {
        soundEngine.playPop();
        onGameOver(0, 0);
        setStatusMsg(`Hasil ${resultNum}. Pasang lagi!`);
      }
      setBets({});
    }, 2300);

    timersRef.current.push(tDrop, tEnd);
  }, [ballDeg, onBalanceChange, onGameOver, onGameStart, onScoreChange, wheelDeg]);

  useEffect(() => {
    const iv = window.setInterval(() => {
      if (spinningRef.current) return;
      setCountdown((prev) => {
        if (prev <= 1) {
          const stake = Object.values(betsRef.current).reduce((s, v) => s + (v || 0), 0);
          if (stake > 0) window.setTimeout(() => spinWheel(), 0);
          return 10;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(iv);
  }, [spinWheel]);

  const addBet = (key: BetBoxKey) => {
    if (isSpinning) return;
    if (balanceRef.current - totalBet < selectedChip) {
      soundEngine.playHit();
      setStatusMsg('Koin tidak cukup!');
      return;
    }
    soundEngine.playClick();
    setBets((prev) => ({ ...prev, [key]: (prev[key] || 0) + selectedChip }));
  };

  return (
    <div className="relative w-full max-w-[420px] mx-auto rounded-2xl overflow-hidden border-2 border-amber-500/50 bg-[#1a1210] text-white shadow-2xl select-none">
      {/* Upper Casino Terrace Backdrop + Real Cropped Roulette Wheel */}
      <div className="relative px-3 pt-2 pb-2 flex flex-col items-center overflow-hidden bg-[#1e1a4a]">
        <img
          src="/assets/game_parts/rl_bg.jpg"
          alt=""
          className="pointer-events-none absolute inset-0 w-full h-full object-cover object-top opacity-75"
          draggable={false}
        />

        <div className="relative z-10 w-full flex items-center justify-between">
          <button
            type="button"
            disabled={isSpinning || totalBet === 0}
            onClick={() => setBets({})}
            className="w-8 h-8 rounded-full bg-emerald-700 border border-amber-300 flex items-center justify-center disabled:opacity-50 cursor-pointer"
            title="Hapus Taruhan"
          >
            <Trash2 className="w-4 h-4 text-white" />
          </button>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400">
              <Wifi className="w-3.5 h-3.5" /> 84ms
            </span>
            <button
              type="button"
              onClick={() => setShowHelp((v) => !v)}
              className="w-7 h-7 rounded-full bg-emerald-700 border border-amber-300 flex items-center justify-center cursor-pointer"
            >
              <HelpCircle className="w-4 h-4 text-white" />
            </button>
            <span className="w-7 h-7 rounded-full bg-emerald-700 border border-amber-300 flex items-center justify-center">
              <Volume2 className="w-4 h-4 text-white" />
            </span>
          </div>
        </div>

        {/* Real Cropped European Wheel Rotating */}
        <div className="relative z-10 w-46 h-46 -mt-3 rounded-full shadow-2xl">
          <img
            src="/assets/game_parts/rl_wheel.png"
            alt="Roulette Wheel"
            className="w-full h-full object-contain rounded-full"
            style={{
              transform: `rotate(${wheelDeg}deg)`,
              transition: isSpinning ? 'transform 2.2s cubic-bezier(0.12, 0.85, 0.22, 1)' : 'none',
            }}
            draggable={false}
          />
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              transform: `rotate(${ballDeg}deg)`,
              transition: isSpinning ? 'transform 2.2s cubic-bezier(0.15, 0.9, 0.25, 1)' : 'none',
            }}
          >
            <div
              className="w-3.5 h-3.5 rounded-full bg-white shadow-[0_0_8px_#fff] border border-slate-400 mx-auto transition-all duration-700"
              style={{ marginTop: `${ballInset}px` }}
            />
          </div>
        </div>
      </div>

      {/* Green Felt 2x4 Grid */}
      <div className="bg-gradient-to-b from-[#0b7a3b] to-[#064d24] border-t-2 border-amber-400 px-3 pt-1.5 pb-2.5 space-y-2">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[10px] font-mono text-emerald-100/80">NO.{roundNo}</div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <div className="rounded-md bg-black/50 border border-emerald-300/40 px-2 py-0.5 text-center">
                <div className="text-[8px] font-black text-emerald-300">NEW</div>
                <div
                  className={`text-sm font-black px-1.5 rounded ${
                    latestNum === 0
                      ? 'bg-emerald-600'
                      : RED_NUMBERS.has(latestNum)
                        ? 'bg-red-600'
                        : 'bg-slate-900'
                  }`}
                >
                  {latestNum}
                </div>
              </div>
              <div className="w-10 h-10 rounded-full bg-white border-[3px] border-emerald-500 flex items-center justify-center text-base font-black text-orange-500 shadow">
                {countdown}
              </div>
            </div>
          </div>

          <div className="flex flex-col items-end gap-1">
            <span className="px-2.5 py-1 rounded-full bg-black/30 border border-emerald-300/40 text-[11px] font-bold text-white">
              Player
            </span>
            {totalBet > 0 && (
              <button
                type="button"
                disabled={isSpinning}
                onClick={spinWheel}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-400 text-slate-950 text-[11px] font-black shadow hover:brightness-110 cursor-pointer"
              >
                <Play className="w-3 h-3 fill-current" /> Putar Sekarang
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-4 gap-1.5">
          {BET_BOXES.map((box) => {
            const placed = bets[box.key] || 0;
            return (
              <button
                key={box.key}
                type="button"
                disabled={isSpinning}
                onClick={() => addBet(box.key)}
                className={`relative rounded-lg border p-1.5 min-h-[70px] flex flex-col items-center justify-between transition-all cursor-pointer ${
                  placed > 0
                    ? 'bg-emerald-600/80 border-amber-300 ring-1 ring-amber-300'
                    : 'bg-[#0b6832] hover:bg-[#0e7c3c] border-emerald-300/35'
                }`}
              >
                <span className="text-[9px] font-bold tabular-nums text-amber-200">
                  {placed}/{box.cap}
                </span>
                <div className="text-center leading-tight">
                  <div className="text-sm font-black text-white">{box.title}</div>
                  <div className="text-xs font-extrabold text-emerald-100">{box.multLabel}</div>
                </div>
                {placed > 0 && (
                  <span className="px-1.5 rounded-full bg-blue-600 border border-white text-[9px] font-black text-white shadow">
                    {placed}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <p className="text-center text-[11px] font-semibold text-amber-200">{statusMsg}</p>
      </div>

      {/* Bottom Leather Rail */}
      <div className="bg-[#1b110e] px-2.5 py-2 flex items-center justify-between gap-1.5 border-t border-amber-500/40">
        <div className="flex items-center gap-1 bg-black/60 border border-amber-400/40 rounded-full px-2 py-1 shrink-0">
          <span className="w-3.5 h-3.5 rounded-full bg-amber-400 text-slate-950 font-black text-[8px] flex items-center justify-center">
            D
          </span>
          <span className="text-[11px] font-bold tabular-nums text-amber-100">
            {balance.toLocaleString('id-ID')}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {CHIPS.map((c) => (
            <button
              key={c.value}
              type="button"
              disabled={isSpinning}
              onClick={() => {
                soundEngine.playClick();
                setSelectedChip(c.value);
              }}
              className={`w-9 h-9 rounded-full border-[3px] border-dashed bg-gradient-to-b ${c.bg} text-[10px] font-black text-white shadow cursor-pointer transition-transform ${
                selectedChip === c.value ? 'scale-110 ring-2 ring-amber-300' : 'opacity-80'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          disabled={isSpinning || Object.keys(lastBets).length === 0}
          onClick={() => {
            const sum = Object.values(lastBets).reduce((s, v) => s + (v || 0), 0);
            if (sum > 0 && balanceRef.current >= sum) {
              soundEngine.playClick();
              setBets({ ...lastBets });
            }
          }}
          className="px-2.5 py-2 rounded-lg bg-slate-200 hover:bg-white disabled:opacity-45 text-slate-900 font-black text-[11px] inline-flex items-center gap-1 cursor-pointer shrink-0"
        >
          <RotateCcw className="w-3 h-3" /> Repeat
        </button>
      </div>

      {showHelp && (
        <div className="absolute inset-0 z-30 bg-black/85 p-4 flex items-center justify-center">
          <div className="rounded-xl border border-amber-400 bg-[#093c20] p-4 space-y-2 text-xs">
            <div className="flex justify-between items-center">
              <strong className="text-amber-300">European Roulette</strong>
              <button type="button" onClick={() => setShowHelp(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-emerald-100">
              Pilih chip, ketuk kotak taruhan (0 x36, 1-12/13-24/25-36 x3, Merah/Hitam/Lajang/Dobel x2), lalu Putar
              Sekarang atau tunggu hitungan mundur habis.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
