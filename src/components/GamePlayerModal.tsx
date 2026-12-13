import React, { useState, useRef, useEffect } from 'react';
import {
  ArrowLeft,
  RotateCcw,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  Coins,
  Gift,
  Monitor,
  Smartphone,
} from 'lucide-react';
import { GameMeta, GameProps, MonetizationConfig } from '../types/console';
import { GreedyBox } from '../games/GreedyBox';
import { GreedyBaby } from '../games/GreedyBaby';
import { GreedyLion } from '../games/GreedyLion';
import { GatesOfOlympus } from '../games/GatesOfOlympus';
import { StarlightPrincess } from '../games/StarlightPrincess';
import { MahjongWays } from '../games/MahjongWays';
import { MahjongWays2 } from '../games/MahjongWays2';
import { TembakIkan } from '../games/TembakIkan';
import { RouletteGame } from '../games/RouletteGame';
import { RocketCrash } from '../games/RocketCrash';
import { SweetBonanza } from '../games/SweetBonanza';
import { LuckyNeko } from '../games/LuckyNeko';
import { AztecGems } from '../games/AztecGems';
import { WildBandito } from '../games/WildBandito';
import { LuxuryCar } from '../games/GreedyPartySuite';
import { GreedySoccerGame } from '../games/GreedySoccerGame';
import { GreedyStarGame } from '../games/GreedyStarGame';
import { TeenPattiGame } from '../games/TeenPattiGame';
import { SicBoDice } from '../games/SicBoDice';
import { HiLoGame } from '../games/HiLoGame';
import { DragonTigerGame } from '../games/DragonTigerGame';
import { HideOrSeekGame } from '../games/HideOrSeekGame';
import { GoldenMineGame } from '../games/GoldenMineGame';
import { PirateChestGame } from '../games/PirateChestGame';
import { FightSlotGame } from '../games/NewSlotsSuite';
import { MagicLamps } from '../games/MagicLampsGame';
import { SphinxFortuneGame } from '../games/SphinxFortuneGame';
import { AsokaWheelGame } from '../games/AsokaWheelGame';
import { FortuneRabbitGame } from '../games/FortuneRabbitGame';
import { LuckyPiggyGame } from '../games/LuckyPiggyGame';
import { OriginalJokerGame } from '../games/OriginalJokerGame';
import { KingOfBeastsGame } from '../games/KingOfBeastsGame';
import { soundEngine } from '../utils/sound';

interface GamePlayerModalProps {
  game: GameMeta;
  balance: number;
  highScore: number;
  isMuted: boolean;
  isFullscreen: boolean;
  monetization: MonetizationConfig;
  standaloneSingleEmbed?: boolean;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onClose: () => void;
  onScoreChange: (score: number) => void;
  onGameStart: () => void;
  onGameOver: (finalScore: number, earnedCoins?: number) => void;
  onBalanceChange: (newBalance: number, delta: number, reason: string) => void;
  onTriggerAdRequest: (adType: 'interstitial' | 'rewarded') => void;
}

export const GamePlayerModal: React.FC<GamePlayerModalProps> = ({
  game,
  balance,
  highScore,
  isMuted,
  isFullscreen,
  monetization,
  standaloneSingleEmbed = false,
  onToggleMute,
  onToggleFullscreen,
  onClose,
  onScoreChange,
  onGameStart,
  onGameOver,
  onBalanceChange,
  onTriggerAdRequest,
}) => {
  const [restartSignal, setRestartSignal] = useState(0);
  const [sessionScore, setSessionScore] = useState(0);
  const [adOverlay, setAdOverlay] = useState<{ type: 'interstitial' | 'rewarded'; countdown: number } | null>(null);
  const gamesPlayedRef = useRef(0);
  const lastInterstitialAtRef = useRef(0);

  useEffect(() => {
    if (!adOverlay) return;
    if (adOverlay.countdown <= 0) return;
    const t = window.setTimeout(() => {
      setAdOverlay((prev) => (prev ? { ...prev, countdown: prev.countdown - 1 } : null));
    }, 1000);
    return () => clearTimeout(t);
  }, [adOverlay]);

  const handleGameOverInternal = (finalScore: number, earnedCoins?: number) => {
    onGameOver(finalScore, earnedCoins);
    gamesPlayedRef.current += 1;

    const now = Date.now();
    const cooldownMs = monetization.interstitialCooldownSec * 1000;
    if (
      monetization.interstitialEnabled &&
      gamesPlayedRef.current % Math.max(1, monetization.interstitialEveryNGames) === 0 &&
      now - lastInterstitialAtRef.current >= cooldownMs
    ) {
      lastInterstitialAtRef.current = now;
      onTriggerAdRequest('interstitial');
      setAdOverlay({ type: 'interstitial', countdown: 3 });
    }
  };

  const handleRewardedAd = () => {
    onTriggerAdRequest('rewarded');
    setAdOverlay({ type: 'rewarded', countdown: 3 });
  };

  const completeAdOverlay = () => {
    if (!adOverlay) return;
    if (adOverlay.type === 'rewarded') {
      const bonus = monetization.rewardedCoinBonus;
      onBalanceChange(balance + bonus, bonus, 'Rewarded Ad Bonus');
      soundEngine.playCoin();
    }
    setAdOverlay(null);
  };

  const gameProps: GameProps = {
    onScoreChange: (s) => {
      setSessionScore(s);
      onScoreChange(s);
    },
    onGameStart,
    onGameOver: handleGameOverInternal,
    balance,
    onBalanceChange,
    highScore,
    restartSignal,
  };

  const renderGame = () => {
    switch (game.slug) {
      case 'greedy-box':
        return <GreedyBox {...gameProps} />;
      case 'greedy-baby':
        return <GreedyBaby {...gameProps} />;
      case 'greedy-lion':
        return <GreedyLion {...gameProps} />;
      case 'gates-of-olympus':
        return <GatesOfOlympus {...gameProps} />;
      case 'starlight-princess':
        return <StarlightPrincess {...gameProps} />;
      case 'mahjong-ways':
        return <MahjongWays {...gameProps} />;
      case 'mahjong-ways-2':
        return <MahjongWays2 {...gameProps} />;
      case 'tembak-ikan':
        return <TembakIkan {...gameProps} />;
      case 'roulette':
        return <RouletteGame {...gameProps} />;
      case 'rocket':
        return <RocketCrash {...gameProps} />;
      case 'sweet-bonanza':
        return <SweetBonanza {...gameProps} />;
      case 'lucky-neko':
        return <LuckyNeko {...gameProps} />;
      case 'aztec-gems':
        return <AztecGems {...gameProps} />;
      case 'wild-bandito':
        return <WildBandito {...gameProps} />;
      case 'luxury-car':
        return <LuxuryCar {...gameProps} />;
      case 'greedy-soccer':
        return <GreedySoccerGame {...gameProps} />;
      case 'greedy-star':
        return <GreedyStarGame {...gameProps} />;
      case 'teen-patti':
        return <TeenPattiGame {...gameProps} />;
      case 'sic-bo':
        return <SicBoDice {...gameProps} />;
      case 'hilo':
        return <HiLoGame {...gameProps} />;
      case 'dragon-tiger':
        return <DragonTigerGame {...gameProps} />;
      case 'hide-or-seek':
        return <HideOrSeekGame {...gameProps} />;
      case 'golden-mine':
        return <GoldenMineGame {...gameProps} />;
      case 'pirate-chest':
        return <PirateChestGame {...gameProps} />;
      case 'fortune-rabbit':
        return <FortuneRabbitGame {...gameProps} />;
      case 'fight-slot':
        return <FightSlotGame {...gameProps} />;
      case 'magic-lamps':
        return <MagicLamps {...gameProps} />;
      case 'sphinx-fortune':
        return <SphinxFortuneGame {...gameProps} />;
      case 'lucky-piggy':
        return <LuckyPiggyGame {...gameProps} />;
      case 'king-of-beasts':
        return <KingOfBeastsGame {...gameProps} />;
      case 'original-joker':
        return <OriginalJokerGame {...gameProps} />;
      case 'asoka-wheel':
        return <AsokaWheelGame {...gameProps} />;
    }
  };

  return (
    <div
      className={
        standaloneSingleEmbed
          ? 'min-h-screen w-full bg-[#0B0F17] text-slate-100 flex flex-col'
          : 'fixed inset-0 z-50 bg-[#060911]/92 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 overflow-y-auto'
      }
    >
      <div
        className={
          standaloneSingleEmbed
            ? 'w-full max-w-4xl mx-auto flex-1 flex flex-col p-3 sm:p-5'
            : 'relative w-full max-w-4xl rounded-2xl border border-white/10 bg-[#111827] shadow-2xl overflow-hidden flex flex-col max-h-[96vh]'
        }
      >
        {/* Modal / Player Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-white/10 bg-[#0D1320]">
          <div className="flex items-center gap-3 min-w-0">
            {!standaloneSingleEmbed && (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-medium transition-colors cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Kembali ke Katalog
              </button>
            )}
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-white truncate">{game.title}</h2>
              <p className="text-xs text-slate-400 truncate">
                {game.category} · Rekor: {highScore.toLocaleString('id-ID')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:flex items-center gap-3 px-3 py-1.5 rounded-lg bg-slate-900 border border-white/10 text-xs tabular-nums">
              <span className="text-slate-400">
                Skor Sesi: <strong className="text-white">{sessionScore.toLocaleString('id-ID')}</strong>
              </span>
              <span className="text-slate-600">|</span>
              <span className="inline-flex items-center gap-1 text-amber-400 font-semibold">
                <Coins className="w-3.5 h-3.5" /> {balance.toLocaleString('id-ID')}
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setRestartSignal((n) => n + 1);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-medium transition-colors cursor-pointer"
              title="Mulai Ulang Cepat"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Restart</span>
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 transition-colors cursor-pointer"
              aria-label={isMuted ? 'Aktifkan Suara' : 'Bisukan Suara'}
            >
              {isMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
            </button>

            <button
              type="button"
              onClick={onToggleFullscreen}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 transition-colors cursor-pointer"
              aria-label="Layar Penuh"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Game Arena & Side Guide */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 flex flex-col items-center justify-center">
            {renderGame()}
          </div>

          <aside className="lg:col-span-4 space-y-4">
            <div className="rounded-xl border border-white/10 bg-slate-900/70 p-4 space-y-3">
              <h3 className="text-sm font-semibold text-white">Cara Bermain</h3>
              <p className="text-xs leading-relaxed text-slate-300">{game.instructions}</p>

              <div className="pt-2 border-t border-white/10 space-y-2 text-xs">
                <div className="flex items-start gap-2 text-slate-300">
                  <Monitor className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                  <span><strong className="text-white">Desktop:</strong> {game.controlsDesktop}</span>
                </div>
                <div className="flex items-start gap-2 text-slate-300">
                  <Smartphone className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span><strong className="text-white">Mobile:</strong> {game.controlsMobile}</span>
                </div>
              </div>
            </div>

            {/* Session Stats for Mobile */}
            <div className="rounded-xl border border-white/10 bg-slate-900/70 p-4 flex items-center justify-between text-xs tabular-nums sm:hidden">
              <span className="text-slate-300">Skor Sesi: <strong className="text-white">{sessionScore}</strong></span>
              <span className="inline-flex items-center gap-1 text-amber-400 font-semibold">
                <Coins className="w-3.5 h-3.5" /> {balance.toLocaleString('id-ID')} Koin
              </span>
            </div>

            {monetization.rewardedEnabled && (
              <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-amber-300 text-xs font-semibold">
                  <Gift className="w-4 h-4" />
                  <span>Hook Iklan Berhadiah (Rewarded Ad)</span>
                </div>
                <p className="text-xs text-slate-300">
                  Tonton tayangan singkat mitra untuk memperoleh tambahan saldo koin virtual.
                </p>
                <button
                  type="button"
                  onClick={handleRewardedAd}
                  className="w-full py-2 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs transition-colors cursor-pointer"
                >
                  Klaim +{monetization.rewardedCoinBonus} Koin (Simulasi Ad)
                </button>
              </div>
            )}
          </aside>
        </div>

        {/* Simulated Ad Hook Overlay */}
        {adOverlay && (
          <div className="absolute inset-0 z-30 bg-[#060911]/95 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center">
            <div className="max-w-sm w-full rounded-2xl border border-white/15 bg-slate-900 p-6 space-y-4">
              <p className="text-xs font-semibold text-amber-400">
                {adOverlay.type === 'rewarded' ? 'Slot Rewarded Ad Mitra' : 'Slot Interstitial Ad Mitra'}
              </p>
              <h4 className="text-lg font-bold text-white">
                {adOverlay.type === 'rewarded'
                  ? `Menyiapkan Hadiah +${monetization.rewardedCoinBonus} Koin`
                  : 'Jeda Iklan Antar Putaran'}
              </h4>
              <p className="text-xs text-slate-300">
                Event <code className="text-sky-300">AD_REQUESTED</code> telah dikirim melalui{' '}
                <code className="text-sky-300">window.postMessage()</code> ke aplikasi induk / SDK iklan.
              </p>
              <button
                type="button"
                disabled={adOverlay.countdown > 0}
                onClick={completeAdOverlay}
                className="w-full py-2.5 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 font-semibold text-xs transition-colors cursor-pointer"
              >
                {adOverlay.countdown > 0
                  ? `Tunggu ${adOverlay.countdown} detik...`
                  : adOverlay.type === 'rewarded'
                    ? `Ambil +${monetization.rewardedCoinBonus} Koin & Lanjutkan`
                    : 'Tutup & Lanjutkan Bermain'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
