import React, { useState, useEffect, useRef } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import { GameProps } from '../types/console';
import { soundEngine } from '../utils/sound';

interface SeaTarget {
  id: number;
  kind: 'clown' | 'bluetang' | 'needle' | 'turtle' | 'crab88';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  mult: number;
  label: string;
}

interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  power: number;
}

interface NetRing {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
}

interface FloatText {
  x: number;
  y: number;
  text: string;
  alpha: number;
}

const SHOT_VALUES = [5, 10, 25, 50, 100];
const W = 420;
const H = 560;
let seq = 1;

const spawnSeaTarget = (forceEdge = false): SeaTarget => {
  const r = Math.random();
  const fromLeft = Math.random() < 0.5;
  let kind: SeaTarget['kind'] = 'clown';
  let radius = 17;
  let maxHp = 10;
  let mult = 2;
  let speed = 1.15;
  let label = 'Badut 2x';

  if (r > 0.9) {
    kind = 'crab88';
    radius = 44;
    maxHp = 140;
    mult = 88;
    speed = 0.72;
    label = 'Kepiting 88x';
  } else if (r > 0.74) {
    kind = 'turtle';
    radius = 38;
    maxHp = 55;
    mult = 25;
    speed = 0.85;
    label = 'Kura Emas 25x';
  } else if (r > 0.5) {
    kind = 'needle';
    radius = 19;
    maxHp = 20;
    mult = 6;
    speed = 1.3;
    label = 'Ikan Biru 6x';
  } else if (r > 0.25) {
    kind = 'bluetang';
    radius = 17;
    maxHp = 14;
    mult = 4;
    speed = 1.22;
    label = 'Blue Tang 4x';
  }

  const x = forceEdge ? (fromLeft ? -radius - 20 : W + radius + 20) : 45 + Math.random() * (W - 90);
  const y = 85 + Math.random() * (H - 195);
  return {
    id: seq++,
    kind,
    x,
    y,
    vx: (fromLeft ? 1 : -1) * (speed + Math.random() * 0.35),
    vy: (Math.random() - 0.5) * 0.35,
    radius,
    hp: maxHp,
    maxHp,
    mult,
    label,
  };
};

export const TembakIkan: React.FC<GameProps> = ({
  balance,
  onBalanceChange,
  onScoreChange,
  onGameStart,
  onGameOver,
  restartSignal,
}) => {
  const [shotCost, setShotCost] = useState(10);
  const [lockOn, setLockOn] = useState(false);
  const [autoFire, setAutoFire] = useState(false);
  const [energy, setEnergy] = useState(0);
  const [showSettings, setShowSettings] = useState(false);
  const [statusMsg, setStatusMsg] = useState('Ketuk laut untuk menembak · Lock / Laser / Hook / Auto');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgsRef = useRef<Record<string, HTMLImageElement>>({});
  const targetsRef = useRef<SeaTarget[]>(Array.from({ length: 16 }, () => spawnSeaTarget(false)));
  const bulletsRef = useRef<Bullet[]>([]);
  const netsRef = useRef<NetRing[]>([]);
  const fxRef = useRef<FloatText[]>([]);
  const laserBeamRef = useRef<{ x1: number; y1: number; x2: number; y2: number; alpha: number } | null>(null);

  const angleRef = useRef(-Math.PI / 2);
  const holdingRef = useRef(false);
  const aimPosRef = useRef<{ x: number; y: number } | null>(null);
  const lastShotRef = useRef(0);
  const shotCostRef = useRef(shotCost);
  const balanceRef = useRef(balance);
  const lockRef = useRef(lockOn);
  const autoRef = useRef(autoFire);
  const scoreRef = useRef(0);
  const startedRef = useRef(false);

  useEffect(() => {
    shotCostRef.current = shotCost;
  }, [shotCost]);

  useEffect(() => {
    balanceRef.current = balance;
  }, [balance]);

  useEffect(() => {
    lockRef.current = lockOn;
  }, [lockOn]);

  useEffect(() => {
    autoRef.current = autoFire;
  }, [autoFire]);

  // Preload extracted real fish, turtle, crab, cannon, and seabed images
  useEffect(() => {
    const entries: Record<string, string> = {
      seabed: '/assets/game_parts/ti_seabed.jpg',
      crab88: '/assets/game_parts/ti_crab88.png',
      turtle: '/assets/game_parts/ti_turtle.png',
      clown: '/assets/game_parts/ti_clown.png',
      bluetang: '/assets/game_parts/ti_bluetang.png',
      needle: '/assets/game_parts/ti_needle.png',
      cannon: '/assets/game_parts/ti_cannon.png',
    };
    Object.entries(entries).forEach(([k, src]) => {
      const img = new Image();
      img.src = src;
      imgsRef.current[k] = img;
    });
  }, []);

  const resetArena = () => {
    targetsRef.current = Array.from({ length: 16 }, () => spawnSeaTarget(false));
    bulletsRef.current = [];
    netsRef.current = [];
    fxRef.current = [];
    setStatusMsg('Arena disegarkan! Buru Kepiting 88x!');
  };

  useEffect(() => {
    if (restartSignal > 0) resetArena();
  }, [restartSignal]);

  const catchFish = (fIdx: number, power: number) => {
    const f = targetsRef.current[fIdx];
    if (!f) return;
    const prize = power * f.mult;
    const nextBal = balanceRef.current + prize;
    balanceRef.current = nextBal;
    onBalanceChange(nextBal, prize, `Tembak Ikan Tangkap ${f.label}`);
    scoreRef.current += prize;
    onScoreChange(scoreRef.current);
    if (f.kind === 'crab88') {
      soundEngine.playJackpot();
      onGameOver(scoreRef.current, prize);
    } else {
      soundEngine.playCoin();
    }
    fxRef.current.push({ x: f.x, y: f.y, text: `+${prize}`, alpha: 1 });
    setStatusMsg(`Tertangkap ${f.label}! +${prize.toLocaleString('id-ID')} koin`);
    setEnergy((e) => Math.min(100, e + 12));
    targetsRef.current[fIdx] = spawnSeaTarget(true);
  };

  const fireShot = (tx: number, ty: number) => {
    const now = performance.now();
    if (now - lastShotRef.current < 170) return;
    lastShotRef.current = now;

    const cost = shotCostRef.current;
    if (balanceRef.current < cost) {
      holdingRef.current = false;
      setAutoFire(false);
      setStatusMsg('Koin tidak cukup!');
      return;
    }

    if (!startedRef.current) {
      startedRef.current = true;
      onGameStart();
    }

    const cx = W / 2;
    const cy = H - 36;
    let ang = Math.atan2(ty - cy, tx - cx);
    if (ang > -0.12) ang = -0.12;
    if (ang < -Math.PI + 0.12) ang = -Math.PI + 0.12;
    angleRef.current = ang;

    const nb = balanceRef.current - cost;
    balanceRef.current = nb;
    onBalanceChange(nb, -cost, `Tembak Ikan Peluru ${cost}`);
    soundEngine.playPop();

    bulletsRef.current.push({
      x: cx + Math.cos(ang) * 32,
      y: cy + Math.sin(ang) * 32,
      vx: Math.cos(ang) * 8.8,
      vy: Math.sin(ang) * 8.8,
      power: cost,
    });
  };

  const triggerLaserSkill = () => {
    const cost = shotCostRef.current * 4;
    if (balanceRef.current < cost) {
      setStatusMsg(`Laser butuh ${cost} koin!`);
      return;
    }
    if (!startedRef.current) {
      startedRef.current = true;
      onGameStart();
    }
    const nb = balanceRef.current - cost;
    balanceRef.current = nb;
    onBalanceChange(nb, -cost, 'Tembak Ikan Laser Skill');
    soundEngine.playWin();

    const cx = W / 2;
    const cy = H - 36;
    laserBeamRef.current = {
      x1: cx,
      y1: cy,
      x2: cx + Math.cos(angleRef.current) * 500,
      y2: cy + Math.sin(angleRef.current) * 500,
      alpha: 1,
    };

    for (let i = targetsRef.current.length - 1; i >= 0; i--) {
      const f = targetsRef.current[i];
      if (Math.random() < 0.45) {
        f.hp -= cost * 1.4;
        if (f.hp <= 0) catchFish(i, shotCostRef.current);
      }
    }
    setStatusMsg('LASER BEAM! Menembus kawanan ikan!');
  };

  const triggerHookSkill = () => {
    const cost = shotCostRef.current * 3;
    if (balanceRef.current < cost) {
      setStatusMsg(`Hook butuh ${cost} koin!`);
      return;
    }
    const nb = balanceRef.current - cost;
    balanceRef.current = nb;
    onBalanceChange(nb, -cost, 'Tembak Ikan Hook Skill');
    soundEngine.playCoin();

    let caught = 0;
    for (let i = targetsRef.current.length - 1; i >= 0 && caught < 3; i--) {
      const f = targetsRef.current[i];
      if (f.kind === 'clown' || f.kind === 'bluetang' || f.kind === 'needle') {
        netsRef.current.push({ x: f.x, y: f.y, r: 8, maxR: 32, alpha: 1 });
        catchFish(i, shotCostRef.current);
        caught++;
      }
    }
    setStatusMsg(`HOOK! Menarik ${caught} ikan sekaligus!`);
  };

  useEffect(() => {
    let raf = 0;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const loop = (t: number) => {
      if (lockRef.current || autoRef.current) {
        const sorted = [...targetsRef.current].sort((a, b) => b.mult - a.mult);
        const best = sorted[0];
        if (best) {
          aimPosRef.current = { x: best.x, y: best.y };
          angleRef.current = Math.atan2(best.y - (H - 36), best.x - W / 2);
          if (autoRef.current) fireShot(best.x, best.y);
        }
      } else if (holdingRef.current && aimPosRef.current) {
        fireShot(aimPosRef.current.x, aimPosRef.current.y);
      }

      const imgs = imgsRef.current;
      if (imgs.seabed && imgs.seabed.complete) {
        ctx.drawImage(imgs.seabed, 0, 0, W, H);
      } else {
        ctx.fillStyle = '#9a976e';
        ctx.fillRect(0, 0, W, H);
      }

      // Draw real swimming fish/turtle/crab sprites
      const list = targetsRef.current;
      for (let i = list.length - 1; i >= 0; i--) {
        const f = list[i];
        f.x += f.vx;
        f.y += f.vy + Math.sin(t * 0.004 + f.id) * 0.25;
        if (f.y < 80) f.y = 80;
        if (f.y > H - 110) f.y = H - 110;
        if ((f.vx > 0 && f.x > W + 65) || (f.vx < 0 && f.x < -65)) {
          list[i] = spawnSeaTarget(true);
          continue;
        }

        const sprite = imgs[f.kind];
        const drawSize = f.radius * 2.15;
        if (sprite && sprite.complete) {
          ctx.save();
          ctx.translate(f.x, f.y);
          if (f.vx < 0 && f.kind !== 'crab88') ctx.scale(-1, 1);
          ctx.drawImage(sprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
          ctx.restore();
        }
      }

      if (lockRef.current && aimPosRef.current) {
        ctx.strokeStyle = '#22c55e';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(aimPosRef.current.x, aimPosRef.current.y, 22, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (laserBeamRef.current) {
        const lb = laserBeamRef.current;
        ctx.save();
        ctx.globalAlpha = lb.alpha;
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(lb.x1, lb.y1);
        ctx.lineTo(lb.x2, lb.y2);
        ctx.stroke();
        ctx.restore();
        lb.alpha -= 0.08;
        if (lb.alpha <= 0) laserBeamRef.current = null;
      }

      for (let i = bulletsRef.current.length - 1; i >= 0; i--) {
        const b = bulletsRef.current[i];
        b.x += b.vx;
        b.y += b.vy;
        if (b.x < 6 || b.x > W - 6) b.vx *= -1;
        if (b.y < 0 || b.y > H) {
          bulletsRef.current.splice(i, 1);
          continue;
        }
        let hit = false;
        for (let fIdx = list.length - 1; fIdx >= 0; fIdx--) {
          const f = list[fIdx];
          if (Math.hypot(b.x - f.x, b.y - f.y) <= f.radius + 8) {
            hit = true;
            netsRef.current.push({ x: b.x, y: b.y, r: 8, maxR: 30, alpha: 1 });
            f.hp -= b.power;
            if (f.hp <= 0) catchFish(fIdx, b.power);
            else soundEngine.playBounce();
            break;
          }
        }
        if (hit) {
          bulletsRef.current.splice(i, 1);
          continue;
        }
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(b.x, b.y, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(b.x, b.y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      for (let i = netsRef.current.length - 1; i >= 0; i--) {
        const n = netsRef.current[i];
        n.r += (n.maxR - n.r) * 0.25;
        n.alpha -= 0.06;
        if (n.alpha <= 0) {
          netsRef.current.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = n.alpha;
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      for (let i = fxRef.current.length - 1; i >= 0; i--) {
        const fx = fxRef.current[i];
        fx.y -= 0.8;
        fx.alpha -= 0.025;
        if (fx.alpha <= 0) {
          fxRef.current.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = fx.alpha;
        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(fx.text, fx.x, fx.y);
        ctx.restore();
      }

      // Draw real cropped Dual-Prong Cannon
      const cannonImg = imgs.cannon;
      ctx.save();
      ctx.translate(W / 2, H - 30);
      ctx.rotate(angleRef.current + Math.PI / 2);
      if (cannonImg && cannonImg.complete) {
        ctx.drawImage(cannonImg, -30, -34, 60, 56);
      } else {
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(-8, -28, 16, 22);
      }
      ctx.restore();

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toCoords = (cx: number, cy: number) => {
    const c = canvasRef.current;
    if (!c) return null;
    const rect = c.getBoundingClientRect();
    return { x: ((cx - rect.left) / rect.width) * W, y: ((cy - rect.top) / rect.height) * H };
  };

  return (
    <div className="relative w-full max-w-[420px] mx-auto rounded-2xl overflow-hidden border-2 border-cyan-400/50 bg-[#7a7554] text-white shadow-2xl select-none">
      {/* Top Player Slots */}
      <div className="absolute top-2 inset-x-2 z-20 flex items-center justify-between gap-1.5 pointer-events-none">
        <span className="px-2 py-1 rounded bg-black/50 border border-white/20 text-[9px] text-slate-200">
          Wait to join
        </span>
        <div className="flex items-center gap-1.5 bg-black/60 border border-amber-400/60 rounded-lg px-2 py-1">
          <span className="w-5 h-5 rounded bg-amber-400 text-slate-950 text-[10px] font-black flex items-center justify-center">
            P1
          </span>
          <div className="leading-none">
            <div className="text-[9px] font-bold text-white">DEE Player</div>
            <div className="text-[10px] font-black text-amber-300 tabular-nums">
              {balance.toLocaleString('id-ID')}
            </div>
          </div>
        </div>
        <span className="px-2 py-1 rounded bg-black/50 border border-white/20 text-[9px] text-slate-200">
          Wait to join
        </span>
      </div>

      <canvas
        ref={canvasRef}
        width={W}
        height={H}
        onPointerDown={(e) => {
          const p = toCoords(e.clientX, e.clientY);
          if (!p) return;
          holdingRef.current = true;
          aimPosRef.current = p;
          fireShot(p.x, p.y);
        }}
        onPointerMove={(e) => {
          const p = toCoords(e.clientX, e.clientY);
          if (!p) return;
          aimPosRef.current = p;
          angleRef.current = Math.atan2(p.y - (H - 36), p.x - W / 2);
        }}
        onPointerUp={() => {
          holdingRef.current = false;
        }}
        onPointerLeave={() => {
          holdingRef.current = false;
        }}
        className="w-full h-auto block cursor-crosshair touch-none"
      />

      {/* Real Cropped Right Vertical Action Sidebar */}
      <div className="absolute right-1.5 top-28 z-20 flex flex-col gap-1">
        <button type="button" onClick={resetArena} className="w-11 h-12 rounded overflow-hidden cursor-pointer">
          <img src="/assets/game_parts/ti_btn_exit.png" alt="exit" className="w-full h-full object-contain" draggable={false} />
        </button>
        <button type="button" onClick={() => setShowSettings((v) => !v)} className="w-11 h-12 rounded overflow-hidden cursor-pointer">
          <img src="/assets/game_parts/ti_btn_settings.png" alt="settings" className="w-full h-full object-contain" draggable={false} />
        </button>
        <button
          type="button"
          onClick={() => setLockOn((v) => !v)}
          className={`w-11 h-12 rounded overflow-hidden cursor-pointer ${lockOn ? 'ring-2 ring-emerald-400' : ''}`}
        >
          <img src="/assets/game_parts/ti_btn_lock.png" alt="lock" className="w-full h-full object-contain" draggable={false} />
        </button>
        <button type="button" onClick={triggerLaserSkill} className="w-11 h-12 rounded overflow-hidden cursor-pointer">
          <img src="/assets/game_parts/ti_btn_laser.png" alt="laser" className="w-full h-full object-contain" draggable={false} />
        </button>
        <button type="button" onClick={triggerHookSkill} className="w-11 h-12 rounded overflow-hidden cursor-pointer">
          <img src="/assets/game_parts/ti_btn_hook.png" alt="hook" className="w-full h-full object-contain" draggable={false} />
        </button>
        <button
          type="button"
          onClick={() => setAutoFire((v) => !v)}
          className={`w-11 h-12 rounded overflow-hidden cursor-pointer ${autoFire ? 'ring-2 ring-amber-400' : ''}`}
        >
          <img src="/assets/game_parts/ti_btn_auto.png" alt="auto" className="w-full h-full object-contain" draggable={false} />
        </button>
      </div>

      {/* Real Cropped Bottom-Left Skill Jar */}
      <button
        type="button"
        disabled={energy < 100}
        onClick={() => {
          if (energy < 100) return;
          setEnergy(0);
          triggerHookSkill();
        }}
        className={`absolute left-2 bottom-2 z-20 w-11 h-12 rounded overflow-hidden cursor-pointer ${
          energy >= 100 ? 'ring-2 ring-amber-300 animate-pulse' : ''
        }`}
      >
        <img src="/assets/game_parts/ti_jar.png" alt="Skill Jar" className="w-full h-full object-contain" draggable={false} />
        <span className="absolute bottom-0.5 right-0.5 text-[9px] font-black text-cyan-300 bg-black/70 px-1 rounded">
          {energy}%
        </span>
      </button>

      {/* Bottom Center - [Shot Cost] + */}
      <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 bg-cyan-900/90 border-2 border-cyan-300 rounded-full px-1.5 py-0.5 shadow-lg">
        <button
          type="button"
          onClick={() =>
            setShotCost((cur) => {
              const i = SHOT_VALUES.indexOf(cur);
              return SHOT_VALUES[Math.max(0, i - 1)];
            })
          }
          className="w-7 h-7 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center font-black cursor-pointer"
        >
          <Minus className="w-4 h-4 stroke-[3]" />
        </button>
        <span className="px-3 text-xs font-black tabular-nums text-white">{shotCost}</span>
        <button
          type="button"
          onClick={() =>
            setShotCost((cur) => {
              const i = SHOT_VALUES.indexOf(cur);
              return SHOT_VALUES[Math.min(SHOT_VALUES.length - 1, i + 1)];
            })
          }
          className="w-7 h-7 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center font-black cursor-pointer"
        >
          <Plus className="w-4 h-4 stroke-[3]" />
        </button>
      </div>

      <div className="bg-[#091c2b] px-3 py-1 text-center text-[10px] text-cyan-200">{statusMsg}</div>

      {showSettings && (
        <div className="absolute inset-0 z-30 bg-black/85 p-4 flex items-center justify-center">
          <div className="rounded-xl border border-cyan-400 bg-[#0b273b] p-4 space-y-2 text-xs">
            <div className="flex justify-between items-center">
              <strong className="text-cyan-300">Paytable Tembak Ikan</strong>
              <button type="button" onClick={() => setShowSettings(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-slate-200">
              Ikan Badut (2x), Blue Tang (4x), Ikan Biru (6x), Kura-Kura Harta Emas (25x), Bos Kepiting Slot (88x).
              Gunakan Lock, Laser, Hook, dan Auto di sidebar kanan!
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
