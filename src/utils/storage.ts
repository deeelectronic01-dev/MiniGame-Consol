import { GameSlug, MonetizationConfig } from '../types/console';

const BALANCE_KEY = 'dee_console_virtual_balance';
const HIGH_SCORES_KEY = 'dee_console_high_scores';
const MONETIZATION_KEY = 'dee_console_monetization_cfg';
const FREE_SPINS_KEY = 'dee_console_wheel_free_spins';

const DEFAULT_BALANCE = 1000;

export const DEFAULT_MONETIZATION_CONFIG: MonetizationConfig = {
  interstitialEnabled: true,
  interstitialEveryNGames: 3,
  interstitialCooldownSec: 45,
  rewardedEnabled: true,
  rewardedCoinBonus: 150,
  partnerSharePct: 70,
  platformSharePct: 30,
};

export function getStoredBalance(): number {
  try {
    const raw = localStorage.getItem(BALANCE_KEY);
    if (raw === null) {
      localStorage.setItem(BALANCE_KEY, String(DEFAULT_BALANCE));
      return DEFAULT_BALANCE;
    }
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : DEFAULT_BALANCE;
  } catch {
    return DEFAULT_BALANCE;
  }
}

export function setStoredBalance(balance: number): number {
  const safe = Math.max(0, Math.floor(balance));
  try {
    localStorage.setItem(BALANCE_KEY, String(safe));
  } catch {
    // ignore storage errors
  }
  return safe;
}

export function getStoredHighScores(): Record<string, number> {
  try {
    const raw = localStorage.getItem(HIGH_SCORES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function updateHighScoreIfBetter(slug: GameSlug, score: number): { highScores: Record<string, number>; isNewRecord: boolean } {
  const scores = getStoredHighScores();
  const prev = scores[slug] || 0;
  const cleanScore = Math.max(0, Math.floor(score));
  const isNewRecord = cleanScore > prev;
  if (isNewRecord) {
    scores[slug] = cleanScore;
    try {
      localStorage.setItem(HIGH_SCORES_KEY, JSON.stringify(scores));
    } catch {
      // ignore
    }
  }
  return { highScores: scores, isNewRecord };
}

export function getStoredFreeSpins(): number {
  try {
    const raw = localStorage.getItem(FREE_SPINS_KEY);
    if (raw === null) return 2;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : 2;
  } catch {
    return 2;
  }
}

export function setStoredFreeSpins(count: number): number {
  const safe = Math.max(0, Math.floor(count));
  try {
    localStorage.setItem(FREE_SPINS_KEY, String(safe));
  } catch {
    // ignore
  }
  return safe;
}

export function getMonetizationConfig(): MonetizationConfig {
  try {
    const raw = localStorage.getItem(MONETIZATION_KEY);
    if (!raw) return DEFAULT_MONETIZATION_CONFIG;
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_MONETIZATION_CONFIG, ...parsed };
  } catch {
    return DEFAULT_MONETIZATION_CONFIG;
  }
}

export function saveMonetizationConfig(cfg: MonetizationConfig): void {
  try {
    localStorage.setItem(MONETIZATION_KEY, JSON.stringify(cfg));
  } catch {
    // ignore
  }
}
