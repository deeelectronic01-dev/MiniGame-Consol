export type GameCategory =
  | 'Semua'
  | 'Greedy & Party'
  | 'Slot & Lucky'
  | 'Arcade'
  | 'Kasino & Meja';

export type GameSlug =
  | 'greedy-box'
  | 'greedy-baby'
  | 'greedy-lion'
  | 'greedy-soccer'
  | 'greedy-star'
  | 'luxury-car'
  | 'gates-of-olympus'
  | 'starlight-princess'
  | 'mahjong-ways'
  | 'mahjong-ways-2'
  | 'tembak-ikan'
  | 'roulette'
  | 'rocket'
  | 'sweet-bonanza'
  | 'lucky-neko'
  | 'aztec-gems'
  | 'wild-bandito'
  | 'teen-patti'
  | 'sic-bo'
  | 'hilo'
  | 'dragon-tiger'
  | 'hide-or-seek'
  | 'golden-mine'
  | 'pirate-chest'
  | 'fortune-rabbit'
  | 'fight-slot'
  | 'magic-lamps'
  | 'sphinx-fortune'
  | 'lucky-piggy'
  | 'king-of-beasts'
  | 'original-joker'
  | 'asoka-wheel';

export type ConsoleTab = 'console' | 'sdk' | 'monetization' | 'sandbox';

export type EmbedTheme = 'dark' | 'neon' | 'light';
export type EmbedLocale = 'id' | 'en';
export type EmbedMode = 'full_console' | 'single_game';
export type AdMode = 'none' | 'interstitial' | 'rewarded' | 'both';

export interface GameMeta {
  slug: GameSlug;
  title: string;
  category: Exclude<GameCategory, 'Semua'>;
  shortDesc: string;
  instructions: string;
  controlsDesktop: string;
  controlsMobile: string;
  accentColor: string;
  coverImage?: string;
  svgTheme: GameSlug;
}

export interface GameProps {
  onScoreChange: (score: number) => void;
  onGameOver: (finalScore: number, earnedCoins?: number) => void;
  onGameStart: () => void;
  balance: number;
  onBalanceChange: (newBalance: number, delta: number, reason: string) => void;
  highScore: number;
  restartSignal: number;
}

export type ConsolePostMessageType =
  | 'CONSOLE_READY'
  | 'GAME_STARTED'
  | 'SCORE_CHANGED'
  | 'BALANCE_CHANGED'
  | 'GAME_OVER'
  | 'AD_REQUESTED'
  | 'EMBED_RESIZE';

export interface ConsolePostMessageEvent {
  source: 'MINIGAME_CONSOL_BY_DEE';
  type: ConsolePostMessageType;
  timestamp: string;
  partner_id: string;
  payload: Record<string, unknown>;
}

export interface EmbedConfig {
  partner_id: string;
  mode: EmbedMode;
  game_slug: GameSlug;
  locale: EmbedLocale;
  theme: EmbedTheme;
  ad_mode: AdMode;
}

export interface PlayerSession {
  player_id: string;
  session_token: string;
  virtual_balance: number;
}

export interface MonetizationConfig {
  interstitialEnabled: boolean;
  interstitialEveryNGames: number;
  interstitialCooldownSec: number;
  rewardedEnabled: boolean;
  rewardedCoinBonus: number;
  partnerSharePct: number;
  platformSharePct: number;
}
