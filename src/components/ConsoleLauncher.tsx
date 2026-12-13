import React, { useState, useMemo } from 'react';
import {
  Search,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  Coins,
  Play,
  Plus,
} from 'lucide-react';
import { GAMES_CATALOG, GAME_CATEGORIES } from '../data/gamesCatalog';
import { GameCategory, GameMeta } from '../types/console';
import { GameArtwork } from './GameArtwork';

interface ConsoleLauncherProps {
  highScores: Record<string, number>;
  balance: number;
  isMuted: boolean;
  isFullscreen: boolean;
  isEmbedView?: boolean;
  allowedSlugs?: GameMeta['slug'][];
  onSelectGame: (game: GameMeta) => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onTopUpBonus: () => void;
}

export const ConsoleLauncher: React.FC<ConsoleLauncherProps> = ({
  highScores,
  balance,
  isMuted,
  isFullscreen,
  isEmbedView = false,
  allowedSlugs,
  onSelectGame,
  onToggleMute,
  onToggleFullscreen,
  onTopUpBonus,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<GameCategory>('Semua');
  const [searchQuery, setSearchQuery] = useState('');

  const availableCatalog = useMemo(() => {
    if (!allowedSlugs) return GAMES_CATALOG;
    const set = new Set(allowedSlugs);
    return GAMES_CATALOG.filter((g) => set.has(g.slug));
  }, [allowedSlugs]);

  const filteredGames = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return availableCatalog.filter((g) => {
      const catMatch = selectedCategory === 'Semua' || g.category === selectedCategory;
      const qMatch =
        !q ||
        g.title.toLowerCase().includes(q) ||
        g.shortDesc.toLowerCase().includes(q) ||
        g.category.toLowerCase().includes(q);
      return catMatch && qMatch;
    });
  }, [availableCatalog, selectedCategory, searchQuery]);

  const greedyBoxGame = availableCatalog.find((g) => g.slug === 'greedy-box') || availableCatalog[0] || GAMES_CATALOG[0];

  return (
    <div className="space-y-8">
      {/* Hero Console Spotlight (Hidden in compact embed mode to go straight to games if desired, or shown sleekly) */}
      {!isEmbedView && (
        <section className="rounded-2xl border border-white/10 bg-[#131A26] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <p className="text-xs font-medium text-amber-400">
                {availableCatalog.length} Mini Game Siap Main · Audio Sintetis · Penyimpanan Lokal &amp; SDK
              </p>
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white text-balance leading-[1.12]">
                Konsol Game Kasual & Arcade untuk Web dan Aplikasi
              </h1>
              <p className="text-sm sm:text-base text-slate-300 max-w-xl leading-relaxed">
                Mainkan langsung koleksi game arcade, slot virtual, hingga puzzle refleks di browser atau sematkan ke platform Anda lewat sistem SDK embed.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onSelectGame(greedyBoxGame)}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" /> Mainkan {greedyBoxGame.title}
              </button>
              <button
                type="button"
                onClick={() => {
                  const randomGame = GAMES_CATALOG[Math.floor(Math.random() * GAMES_CATALOG.length)];
                  onSelectGame(randomGame);
                }}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm border border-white/10 transition-colors cursor-pointer"
              >
                Pilih Game Acak
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 relative min-h-[220px] lg:min-h-full bg-slate-900">
            <img
              src="/src/assets/images/console_hero_arcade_1797103277828.jpg"
              alt="MiniGame Consol By DEE Hardware Showcase"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#131A26] via-transparent to-transparent lg:bg-gradient-to-r lg:from-[#131A26] lg:via-[#131A26]/20 lg:to-transparent" />
          </div>
        </section>
      )}

      {/* Console Workspace Toolbar */}
      <section className="rounded-xl border border-white/10 bg-[#131A26] p-3 sm:p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Category Filter Tabs */}
          <div className="flex items-center gap-1 p-1 bg-[#0B0F17] rounded-lg border border-white/5 overflow-x-auto">
            {GAME_CATEGORIES.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:text-white hover:bg-white/5'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          {/* Search & Utility Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:flex-initial min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari judul game..."
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#0B0F17] border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-500/60"
              />
            </div>

            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#0B0F17] border border-white/10 text-xs tabular-nums">
              <Coins className="w-3.5 h-3.5 text-amber-400" />
              <span className="font-bold text-white">{balance.toLocaleString('id-ID')}</span>
              <button
                type="button"
                onClick={onTopUpBonus}
                className="ml-1 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 font-semibold transition-colors cursor-pointer"
                title="Tambah +500 Koin Virtual"
              >
                <Plus className="w-3 h-3" /> 500
              </button>
            </div>

            <button
              type="button"
              onClick={onToggleMute}
              className="p-2 rounded-lg bg-[#0B0F17] hover:bg-slate-800 border border-white/10 text-slate-200 transition-colors cursor-pointer"
              aria-label={isMuted ? 'Aktifkan Suara' : 'Bisukan Suara'}
              title={isMuted ? 'Aktifkan Suara' : 'Bisukan Suara'}
            >
              {isMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
            </button>

            <button
              type="button"
              onClick={onToggleFullscreen}
              className="p-2 rounded-lg bg-[#0B0F17] hover:bg-slate-800 border border-white/10 text-slate-200 transition-colors cursor-pointer"
              aria-label="Mode Layar Penuh"
              title="Mode Layar Penuh"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </section>

      {/* Game Grid */}
      {filteredGames.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#131A26] p-12 text-center space-y-3">
          <p className="text-base font-semibold text-white">Game tidak ditemukan</p>
          <p className="text-xs text-slate-400">
            Coba ubah kata kunci pencarian atau pilih kategori Semua.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('Semua');
              setSearchQuery('');
            }}
            className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold cursor-pointer"
          >
            Tampilkan Semua Game
          </button>
        </div>
      ) : (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredGames.map((game) => {
            const best = highScores[game.slug] || 0;
            return (
              <article
                key={game.slug}
                onClick={() => onSelectGame(game)}
                className="group rounded-xl border border-white/10 bg-[#131A26] hover:border-amber-500/40 transition-colors overflow-hidden flex flex-col cursor-pointer"
              >
                <div className="aspect-[4/3] w-full overflow-hidden border-b border-white/5">
                  <GameArtwork game={game} />
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-xs text-slate-400 tabular-nums">
                      <span className="text-amber-400 font-medium">{game.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>Rekor: {best.toLocaleString('id-ID')}</span>
                    </div>
                    <h3 className="text-lg font-bold text-white group-hover:text-amber-300 transition-colors">
                      {game.title}
                    </h3>
                    <p className="text-xs text-slate-300 leading-relaxed line-clamp-2">
                      {game.shortDesc}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectGame(game);
                    }}
                    className="w-full py-2.5 px-4 rounded-lg bg-slate-800 group-hover:bg-amber-500 text-white group-hover:text-slate-950 font-semibold text-xs inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" /> Mainkan Sekarang
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
};
