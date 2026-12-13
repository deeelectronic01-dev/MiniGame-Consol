import React, { useState } from 'react';
import { GameMeta, GameSlug } from '../types/console';

interface GameArtworkProps {
  game: GameMeta;
  className?: string;
}

interface SpriteCrop {
  src: string;
  imgW: number;
  imgH: number;
  x: number;
  y: number;
  size: number;
}

const SHEET_1 = '/assets/aistudio/Picsart_26-12-14_00-50-28-105_ebb1b728.jpg';
const SHEET_2 = '/assets/aistudio/Picsart_26-12-14_00-51-14-845_3a840f0f.jpg';
const SHEET_A = '/assets/aistudio/Picsart_26-12-14_00-53-44-975_f2c9e3cb.jpg';
const SHEET_B = '/assets/aistudio/Picsart_26-12-14_00-51-50-911_2e99d232.jpg';
const SHEET_C = '/assets/aistudio/Picsart_26-12-14_00-52-48-036_61ceedab.jpg';
const SHEET_D = '/assets/aistudio/Picsart_26-12-14_00-52-18-009_bf9571ec.jpg';

const S1_W = 1080;
const S1_H = 1145;
const S2_W = 1080;
const S2_H = 1171;
const SA_W = 1080;
const SA_H = 936;
const SB_W = 1080;
const SB_H = 1173;
const SC_W = 1080;
const SC_H = 1167;
const SD_W = 1080;
const SD_H = 1182;

const ICON_SIZE = 216;

// Exact 216x216 cropped icon coordinates from user-attached catalog grids
const GAME_ICON_CROPS: Record<GameSlug, SpriteCrop> = {
  'greedy-box': { src: SHEET_1, imgW: S1_W, imgH: S1_H, x: 561, y: 263, size: ICON_SIZE },
  'greedy-baby': { src: SHEET_2, imgW: S2_W, imgH: S2_H, x: 303, y: 588, size: ICON_SIZE },
  'greedy-lion': { src: SHEET_2, imgW: S2_W, imgH: S2_H, x: 817, y: 890, size: ICON_SIZE },
  'luxury-car': { src: SHEET_A, imgW: SA_W, imgH: SA_H, x: 560, y: 26, size: ICON_SIZE },
  'greedy-soccer': { src: SHEET_C, imgW: SC_W, imgH: SC_H, x: 303, y: 290, size: ICON_SIZE },
  'greedy-star': { src: SHEET_D, imgW: SD_W, imgH: SD_H, x: 46, y: 295, size: ICON_SIZE },
  'gates-of-olympus': { src: SHEET_1, imgW: S1_W, imgH: S1_H, x: 817, y: 263, size: ICON_SIZE },
  'starlight-princess': { src: SHEET_1, imgW: S1_W, imgH: S1_H, x: 817, y: 868, size: ICON_SIZE },
  'mahjong-ways': { src: SHEET_1, imgW: S1_W, imgH: S1_H, x: 303, y: 868, size: ICON_SIZE },
  'mahjong-ways-2': { src: SHEET_1, imgW: S1_W, imgH: S1_H, x: 303, y: 565, size: ICON_SIZE },
  'tembak-ikan': { src: SHEET_2, imgW: S2_W, imgH: S2_H, x: 303, y: 285, size: ICON_SIZE },
  roulette: { src: SHEET_B, imgW: SB_W, imgH: SB_H, x: 46, y: 894, size: ICON_SIZE },
  rocket: { src: SHEET_1, imgW: S1_W, imgH: S1_H, x: 561, y: 868, size: ICON_SIZE },
  'sweet-bonanza': { src: SHEET_2, imgW: S2_W, imgH: S2_H, x: 560, y: 890, size: ICON_SIZE },
  'lucky-neko': { src: SHEET_2, imgW: S2_W, imgH: S2_H, x: 560, y: 285, size: ICON_SIZE },
  'aztec-gems': { src: SHEET_2, imgW: S2_W, imgH: S2_H, x: 47, y: 890, size: ICON_SIZE },
  'wild-bandito': { src: SHEET_2, imgW: S2_W, imgH: S2_H, x: 817, y: 285, size: ICON_SIZE },
  'teen-patti': { src: SHEET_B, imgW: SB_W, imgH: SB_H, x: 46, y: 593, size: ICON_SIZE },
  'sic-bo': { src: SHEET_B, imgW: SB_W, imgH: SB_H, x: 46, y: 291, size: ICON_SIZE },
  hilo: { src: SHEET_A, imgW: SA_W, imgH: SA_H, x: 303, y: 631, size: ICON_SIZE },
  'dragon-tiger': { src: SHEET_D, imgW: SD_W, imgH: SD_H, x: 817, y: 597, size: ICON_SIZE },
  'hide-or-seek': { src: SHEET_C, imgW: SC_W, imgH: SC_H, x: 46, y: 290, size: ICON_SIZE },
  'golden-mine': { src: SHEET_A, imgW: SA_W, imgH: SA_H, x: 303, y: 26, size: ICON_SIZE },
  'pirate-chest': { src: SHEET_D, imgW: SD_W, imgH: SD_H, x: 560, y: 597, size: ICON_SIZE },
  'fortune-rabbit': { src: SHEET_B, imgW: SB_W, imgH: SB_H, x: 817, y: 593, size: ICON_SIZE },
  'fight-slot': { src: SHEET_A, imgW: SA_W, imgH: SA_H, x: 46, y: 26, size: ICON_SIZE },
  'magic-lamps': { src: SHEET_B, imgW: SB_W, imgH: SB_H, x: 560, y: 894, size: ICON_SIZE },
  'sphinx-fortune': { src: SHEET_B, imgW: SB_W, imgH: SB_H, x: 303, y: 894, size: ICON_SIZE },
  'lucky-piggy': { src: SHEET_B, imgW: SB_W, imgH: SB_H, x: 303, y: 593, size: ICON_SIZE },
  'king-of-beasts': { src: SHEET_B, imgW: SB_W, imgH: SB_H, x: 817, y: 291, size: ICON_SIZE },
  'original-joker': { src: SHEET_B, imgW: SB_W, imgH: SB_H, x: 560, y: 291, size: ICON_SIZE },
  'asoka-wheel': { src: SHEET_B, imgW: SB_W, imgH: SB_H, x: 303, y: 291, size: ICON_SIZE },
};

export const GameArtwork: React.FC<GameArtworkProps> = ({ game, className = '' }) => {
  const [imgError, setImgError] = useState(false);

  if (game.coverImage && !imgError) {
    return (
      <div className={`relative w-full h-full overflow-hidden bg-slate-900 ${className}`}>
        <img
          src={game.coverImage}
          alt={game.title}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-transparent pointer-events-none" />
      </div>
    );
  }

  const crop = GAME_ICON_CROPS[game.svgTheme] || GAME_ICON_CROPS['greedy-box'];
  const viewBoxStr = `${crop.x} ${crop.y} ${crop.size} ${crop.size}`;

  return (
    <div
      className={`relative w-full h-full overflow-hidden bg-[#120A24] flex items-center justify-center p-2.5 ${className}`}
    >
      <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
        <svg viewBox={viewBoxStr} preserveAspectRatio="xMidYMid slice" className="w-full h-full scale-125 blur-lg opacity-50">
          <image href={crop.src} x={0} y={0} width={crop.imgW} height={crop.imgH} />
        </svg>
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-slate-950/30 to-slate-950/35" />
      </div>

      <div className="relative z-10 h-full max-h-full aspect-square rounded-[18%] overflow-hidden shadow-[0_10px_28px_rgba(0,0,0,0.65)] ring-2 ring-amber-300/40 bg-[#1B1033] transition-transform duration-300 group-hover:scale-105">
        <svg
          viewBox={viewBoxStr}
          preserveAspectRatio="xMidYMid slice"
          className="w-full h-full block"
          role="img"
          aria-label={game.title}
        >
          <image href={crop.src} x={0} y={0} width={crop.imgW} height={crop.imgH} />
        </svg>
      </div>
    </div>
  );
};
