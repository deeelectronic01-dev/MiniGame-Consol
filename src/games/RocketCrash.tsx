import React, { useState, useEffect, useRef } from 'react';
import { Coins, Rocket, TrendingUp } from 'lucide-react';
import { GameProps } from '../types/console';
import { soundEngine } from '../utils/sound';

const BET_CHIPS = [20, 50, 100, 250];
const W = 540;
const H = 250;

interface Star {
  x: number;
  y: number;
  r: number;
  speed: number;
  alpha: number;
}

interface ExhaustParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  color: string;
}

const generateCrashPoint = (): number => {
  const r = Math.random();
  if (r < 0.05) return 1.02;
  const raw = 0.96 / (1 - r);
  return Math.min(45, Math.max(1.05, Number(raw.toFixed(2))));
};

export const RocketCrash: React.FC<GameProps> = ({
  balance,
  onBalanceChange,
  onScoreChange,
  onGameStart,
  onGameOver,
  restartSignal,
}) => {
  const [bet, setBet] = useState(50);
  const [autoCashOut, setAutoCashOut] = useState<string>('2.0');
  const [phase, setPhase] = useState<'idle' | 'flying' | 'cashed' | 'crashed'>('idle');
  const [multiplier, setMultiplier] = useState(1.0);
  const [history, setHistory] = useState<number[]>([2.45, 1.32, 5.8, 1.84, 12.1]);
  const [statusMsg, setStatusMsg] = useState('Pasang taruhan dan luncurkan roket! Ambil sebelum roket meledak.');
  const [sessionScore, setSessionScore] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const balanceRef = useRef(balance);
  const phaseRef = useRef(phase);
  const crashAtRef = useRef(2.0);
  const startTimeRef = useRef(0);
  const betSnapshotRef = useRef(50);
  const autoTargetRef = useRef(0);
  const rafRef = useRef(0);
  const particlesRef = useRef<ExhaustParticle[]>([]);
  const starsRef = useRef<Star[]>(
    Array.from({ length: 45 }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      r: 0.8 + Math.random() * 1.6,
      speed: 0.3 + Math.random() * 0.9,
      alpha: 0.3 + Math.random() * 0.65,
    }))
  );

  useEffect(() => {
    balanceRef.current = balance;
  }, [balance]);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    return () => cancelAnimationFrame(rafRef.current);
  }, []);

  useEffect(() => {
    if (restartSignal > 0) {
      cancelAnimationFrame(rafRef.current);
      particlesRef.current = [];
      setPhase('idle');
      setMultiplier(1.0);
      setStatusMsg('Landasan peluncuran siap! Tekan Luncurkan Roket.');
      drawScene(0, 1.0, 'idle');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restartSignal]);

  const drawScene = (elapsedSec: number, mult: number, currentPhase: 'idle' | 'flying' | 'cashed' | 'crashed') => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // 1. Deep Space Atmosphere Backdrop
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, '#04081A');
    bgGrad.addColorStop(0.6, '#0B1330');
    bgGrad.addColorStop(1, '#162044');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Horizon Planet Glow
    const planetGlow = ctx.createRadialGradient(W * 0.82, H * 0.2, 8, W * 0.82, H * 0.2, 90);
    planetGlow.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
    planetGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = planetGlow;
    ctx.fillRect(0, 0, W, H);

    // 2. Parallax Starfield
    const speedBoost = currentPhase === 'flying' ? 1 + Math.min(4, mult * 0.35) : 0.35;
    for (const st of starsRef.current) {
      st.x -= st.speed * speedBoost * 0.7;
      st.y += st.speed * speedBoost * 0.35;
      if (st.x < 0) st.x = W;
      if (st.y > H) st.y = 0;
      ctx.fillStyle = `rgba(226, 232, 240, ${st.alpha})`;
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Telemetry Grid Lines
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.1)';
    ctx.lineWidth = 1;
    for (let y = 45; y < H - 20; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
    for (let x = 70; x < W; x += 90) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }

    // Launchpad floor bar
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(0, H - 20, W, 20);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.beginPath();
    ctx.moveTo(0, H - 20);
    ctx.lineTo(W, H - 20);
    ctx.stroke();

    // 4. Exponential Curve & Glowing Area Under Curve
    const maxT = Math.max(4, elapsedSec + 0.5);
    const rx = currentPhase === 'idle' ? 44 : Math.min(W - 52, 44 + (elapsedSec / maxT) * (W - 105));
    const progressY = Math.min(1, Math.log(Math.max(1, mult)) / Math.log(12));
    const ry = currentPhase === 'idle' ? H - 30 : H - 30 - progressY * (H - 76);

    if (currentPhase !== 'idle') {
      const areaGrad = ctx.createLinearGradient(0, ry, 0, H - 20);
      if (currentPhase === 'crashed') {
        areaGrad.addColorStop(0, 'rgba(244, 63, 94, 0.32)');
        areaGrad.addColorStop(1, 'rgba(244, 63, 94, 0.02)');
      } else if (currentPhase === 'cashed') {
        areaGrad.addColorStop(0, 'rgba(52, 211, 153, 0.34)');
        areaGrad.addColorStop(1, 'rgba(52, 211, 153, 0.02)');
      } else {
        areaGrad.addColorStop(0, 'rgba(56, 189, 248, 0.36)');
        areaGrad.addColorStop(1, 'rgba(56, 189, 248, 0.02)');
      }
      ctx.fillStyle = areaGrad;
      ctx.beginPath();
      ctx.moveTo(44, H - 20);
      ctx.quadraticCurveTo(rx * 0.55, H - 20, rx, ry);
      ctx.lineTo(rx, H - 20);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = currentPhase === 'crashed' ? '#FB7185' : currentPhase === 'cashed' ? '#34D399' : '#38BDF8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(44, H - 20);
      ctx.quadraticCurveTo(rx * 0.55, H - 20, rx, ry);
      ctx.stroke();
    }

    // 5. Exhaust / Explosion Particles
    if (currentPhase === 'flying') {
      particlesRef.current.push({
        x: rx - 10,
        y: ry + 5,
        vx: -2.2 - Math.random() * 1.8,
        vy: 0.8 + Math.random() * 1.4,
        r: 3 + Math.random() * 3,
        life: 1,
        color: Math.random() > 0.4 ? '#F59E0B' : '#FDE047',
      });
    }
    for (let i = particlesRef.current.length - 1; i >= 0; i--) {
      const p = particlesRef.current[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life -= 0.045;
      if (p.life <= 0) {
        particlesRef.current.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 6. Detailed Rocket / Crash Shockwave
    ctx.save();
    ctx.translate(rx, ry);
    if (currentPhase === 'crashed') {
      ctx.strokeStyle = '#FB7185';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#F43F5E';
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.rotate(currentPhase === 'idle' ? -Math.PI / 2 : -0.45);
      // Flame Plume
      if (currentPhase === 'flying') {
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.moveTo(-10, -5);
        ctx.lineTo(-24 - Math.random() * 8, 0);
        ctx.lineTo(-10, 5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.moveTo(-10, -2.5);
        ctx.lineTo(-18 - Math.random() * 4, 0);
        ctx.lineTo(-10, 2.5);
        ctx.closePath();
        ctx.fill();
      }
      // Fins
      ctx.fillStyle = '#E11D48';
      ctx.beginPath();
      ctx.moveTo(-8, -6);
      ctx.lineTo(-14, -12);
      ctx.lineTo(-3, -6);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-8, 6);
      ctx.lineTo(-14, 12);
      ctx.lineTo(-3, 6);
      ctx.closePath();
      ctx.fill();

      // Rocket Fuselage
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.ellipse(2, 0, 16, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      // Nose Cone
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.moveTo(18, 0);
      ctx.lineTo(10, -5.5);
      ctx.lineTo(10, 5.5);
      ctx.closePath();
      ctx.fill();
      // Glass Porthole
      ctx.fillStyle = '#38BDF8';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(3, 0, 3.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  };

  useEffect(() => {
    drawScene(0, 1.0, 'idle');
  }, []);

  const cashOutInternal = (atMult: number) => {
    if (phaseRef.current !== 'flying') return;
    cancelAnimationFrame(rafRef.current);
    phaseRef.current = 'cashed';
    setPhase('cashed');

    const payout = Math.round(betSnapshotRef.current * atMult);
    const nb = balanceRef.current + payout;
    balanceRef.current = nb;
    onBalanceChange(nb, payout, `Rocket Cash Out ${atMult.toFixed(2)}x`);
    const ns = sessionScore + payout;
    setSessionScore(ns);
    onScoreChange(ns);
    if (atMult >= 4) soundEngine.playJackpot();
    else soundEngine.playWin();
    setHistory((prev) => [crashAtRef.current, ...prev.slice(0, 7)]);
    setStatusMsg(`BERHASIL AMBIL di ${atMult.toFixed(2)}x! +${payout.toLocaleString('id-ID')} koin!`);
    drawScene((performance.now() - startTimeRef.current) / 1000, atMult, 'cashed');
    onGameOver(ns, payout);
  };

  const launchRocket = () => {
    if (phase === 'flying') return;
    if (balanceRef.current < bet) {
      soundEngine.playHit();
      setStatusMsg('Saldo koin tidak mencukupi!');
      return;
    }

    const nb = balanceRef.current - bet;
    balanceRef.current = nb;
    onBalanceChange(nb, -bet, 'Rocket Taruhan Luncur');
    onGameStart();

    particlesRef.current = [];
    betSnapshotRef.current = bet;
    const parsedAuto = parseFloat(autoCashOut);
    autoTargetRef.current = !Number.isNaN(parsedAuto) && parsedAuto >= 1.1 ? parsedAuto : 0;
    crashAtRef.current = generateCrashPoint();
    startTimeRef.current = performance.now();
    phaseRef.current = 'flying';
    setPhase('flying');
    setMultiplier(1.0);
    soundEngine.playPop();
    setStatusMsg('Roket meluncur! Tekan AMBIL sebelum roket meledak!');

    const tick = (now: number) => {
      if (phaseRef.current !== 'flying') return;
      const elapsedSec = (now - startTimeRef.current) / 1000;
      const curMult = Number(Math.exp(0.185 * elapsedSec).toFixed(2));
      setMultiplier(curMult);
      drawScene(elapsedSec, curMult, 'flying');

      if (autoTargetRef.current > 0 && curMult >= autoTargetRef.current && curMult < crashAtRef.current) {
        cashOutInternal(autoTargetRef.current);
        return;
      }

      if (curMult >= crashAtRef.current) {
        phaseRef.current = 'crashed';
        setPhase('crashed');
        setMultiplier(crashAtRef.current);
        // Explosion particles
        for (let k = 0; k < 18; k++) {
          const ang = (Math.PI * 2 * k) / 18;
          particlesRef.current.push({
            x: Math.min(W - 52, 44 + (elapsedSec / Math.max(4, elapsedSec + 0.5)) * (W - 105)),
            y: H - 30 - Math.min(1, Math.log(Math.max(1, crashAtRef.current)) / Math.log(12)) * (H - 76),
            vx: Math.cos(ang) * (2 + Math.random() * 2.5),
            vy: Math.sin(ang) * (2 + Math.random() * 2.5),
            r: 3 + Math.random() * 3,
            life: 1,
            color: k % 2 === 0 ? '#FB7185' : '#FBBF24',
          });
        }
        drawScene(elapsedSec, crashAtRef.current, 'crashed');
        soundEngine.playGameOver();
        setHistory((prev) => [crashAtRef.current, ...prev.slice(0, 7)]);
        setStatusMsg(`MELEDAK di ${crashAtRef.current.toFixed(2)}x! Luncurkan roket baru!`);
        onGameOver(sessionScore, 0);
        return;
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  };

  return (
    <div className="w-full max-w-xl rounded-2xl border-2 border-sky-400/35 bg-gradient-to-b from-[#131D3D] to-[#090E21] p-4 sm:p-5 shadow-2xl space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-sky-400/20">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-sky-400 to-indigo-600 flex items-center justify-center shadow">
            <Rocket className="w-5 h-5 text-slate-950" />
          </div>
          <div>
            <h3 className="text-base font-extrabold text-sky-200 tracking-tight">ROCKET CRASH</h3>
            <p className="text-[11px] text-sky-200/75">Peluncuran Luar Angkasa · Kurva Real-Time & Auto Cash Out</p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/45 border border-amber-300/35 text-amber-300 text-xs font-bold tabular-nums">
          <Coins className="w-3.5 h-3.5" /> {balance.toLocaleString('id-ID')}
        </span>
      </div>

      {/* History Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <span className="text-[10px] text-slate-400 shrink-0">Crash Terakhir:</span>
        {history.map((m, idx) => (
          <span
            key={idx}
            className={`px-2 py-0.5 rounded-md text-[11px] font-bold tabular-nums shrink-0 ${
              m >= 2 ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
            }`}
          >
            {m.toFixed(2)}x
          </span>
        ))}
      </div>

      {/* Space Trajectory Canvas */}
      <div className="relative rounded-xl overflow-hidden border-2 border-sky-400/35 shadow-inner">
        <canvas ref={canvasRef} width={W} height={H} className="w-full h-auto block" />
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span
            className={`text-4xl sm:text-5xl font-black tabular-nums drop-shadow-[0_4px_14px_rgba(0,0,0,0.85)] ${
              phase === 'crashed' ? 'text-rose-400' : phase === 'cashed' ? 'text-emerald-300' : 'text-white'
            }`}
          >
            {multiplier.toFixed(2)}x
          </span>
          {phase === 'flying' && (
            <span className="mt-1 px-2.5 py-0.5 rounded-full bg-emerald-500/25 border border-emerald-300/50 text-[11px] font-bold text-emerald-200 tabular-nums">
              +{Math.round(betSnapshotRef.current * multiplier).toLocaleString('id-ID')} koin
            </span>
          )}
        </div>
      </div>

      <div className="rounded-xl bg-black/40 border border-sky-400/20 px-3 py-2 text-center text-xs text-sky-100">
        {statusMsg}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          {BET_CHIPS.map((b) => (
            <button
              key={b}
              type="button"
              disabled={phase === 'flying'}
              onClick={() => {
                soundEngine.playClick();
                setBet(b);
              }}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold tabular-nums border cursor-pointer disabled:opacity-50 ${
                bet === b ? 'bg-amber-400 text-slate-950 border-white shadow' : 'bg-black/35 text-sky-200 border-sky-400/25'
              }`}
            >
              {b}
            </button>
          ))}

          <label className="inline-flex items-center gap-1.5 ml-1 text-[11px] text-slate-300">
            <span>Auto x:</span>
            <input
              type="number"
              min="1.1"
              step="0.1"
              disabled={phase === 'flying'}
              value={autoCashOut}
              onChange={(e) => setAutoCashOut(e.target.value)}
              className="w-16 px-2 py-1 rounded-lg bg-black/45 border border-sky-400/35 text-white text-xs tabular-nums focus:outline-none"
            />
          </label>
        </div>

        {phase === 'flying' ? (
          <button
            type="button"
            onClick={() => cashOutInternal(multiplier)}
            className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-500 hover:brightness-110 text-slate-950 font-black text-xs shadow-lg border border-white/60 cursor-pointer whitespace-nowrap shrink-0 ml-auto tabular-nums"
          >
            <TrendingUp className="w-4 h-4" />
            AMBIL {Math.round(betSnapshotRef.current * multiplier).toLocaleString('id-ID')}
          </button>
        ) : (
          <button
            type="button"
            onClick={launchRocket}
            className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-gradient-to-r from-sky-400 to-indigo-500 hover:brightness-110 text-slate-950 font-black text-xs shadow-lg border border-white/50 cursor-pointer whitespace-nowrap shrink-0 ml-auto"
          >
            <Rocket className="w-4 h-4" />
            Luncurkan ({bet})
          </button>
        )}
      </div>
    </div>
  );
};
