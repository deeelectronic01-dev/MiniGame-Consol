import {
  AdMode,
  ConsolePostMessageEvent,
  ConsolePostMessageType,
  EmbedLocale,
  EmbedMode,
  EmbedTheme,
  GameSlug,
} from '../types/console';
import { GAMES_CATALOG } from '../data/gamesCatalog';

export interface ParsedEmbedParams {
  isEmbed: boolean;
  partnerId: string;
  appId: string | null;
  tenantKey: string | null;
  mode: EmbedMode;
  gameSlug: GameSlug | null;
  locale: EmbedLocale;
  theme: EmbedTheme;
  adMode: AdMode;
}

export function parseEmbedParams(): ParsedEmbedParams {
  if (typeof window === 'undefined') {
    return {
      isEmbed: false,
      partnerId: 'dee-official',
      appId: null,
      tenantKey: null,
      mode: 'full_console',
      gameSlug: null,
      locale: 'id',
      theme: 'dark',
      adMode: 'both',
    };
  }
  const params = new URLSearchParams(window.location.search);
  const isEmbed = params.get('embed') === '1' || params.get('embed') === 'true';
  const appId = params.get('app_id');
  const tenantKey = params.get('tenant_key');
  const partnerId = params.get('partner_id') || appId || 'dee-official';
  const modeParam = params.get('mode');
  const mode: EmbedMode = modeParam === 'single_game' ? 'single_game' : 'full_console';

  const rawGame = params.get('game');
  const validSlugs = new Set(GAMES_CATALOG.map((g) => g.slug));
  const gameSlug = rawGame && validSlugs.has(rawGame as GameSlug) ? (rawGame as GameSlug) : null;

  const localeParam = params.get('locale');
  const locale: EmbedLocale = localeParam === 'en' ? 'en' : 'id';

  const themeParam = params.get('theme');
  const theme: EmbedTheme =
    themeParam === 'light' || themeParam === 'neon' ? themeParam : 'dark';

  const adParam = params.get('ad_mode');
  const adMode: AdMode =
    adParam === 'none' || adParam === 'interstitial' || adParam === 'rewarded' || adParam === 'both'
      ? adParam
      : 'both';

  return {
    isEmbed,
    partnerId,
    appId,
    tenantKey,
    mode,
    gameSlug,
    locale,
    theme,
    adMode,
  };
}

type EventListener = (event: ConsolePostMessageEvent) => void;
const localListeners = new Set<EventListener>();

export function subscribeConsoleEvents(listener: EventListener): () => void {
  localListeners.add(listener);
  return () => {
    localListeners.delete(listener);
  };
}

export function emitConsoleEvent(
  type: ConsolePostMessageType,
  payload: Record<string, unknown>,
  partnerId: string = 'dee-official'
): ConsolePostMessageEvent {
  const message: ConsolePostMessageEvent = {
    source: 'MINIGAME_CONSOL_BY_DEE',
    type,
    timestamp: new Date().toISOString(),
    partner_id: partnerId,
    payload,
  };

  localListeners.forEach((cb) => {
    try {
      cb(message);
    } catch {
      // ignore listener errors
    }
  });

  if (typeof window !== 'undefined') {
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage(message, '*');
      }
    } catch {
      // ignore cross-origin postMessage restrictions
    }
  }

  return message;
}
