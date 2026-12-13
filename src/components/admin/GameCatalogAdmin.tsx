import React, { useState, useMemo } from 'react';
import { Search, Play, Power, Coins, Clock, BarChart2, Lock } from 'lucide-react';
import { GAMES_CATALOG, GAME_CATEGORIES } from '../../data/gamesCatalog';
import { GameCategory, GameMeta, GameSlug } from '../../types/console';
import { GlobalGameStats } from '../../types/admin';
import { GameArtwork } from '../GameArtwork';

interface GameCatalogAdminProps {
  globalGames: Record<GameSlug, GlobalGameStats>;
  highScores: Record<string, number>;
  canManageGames?: boolean;
  onToggleGlobalGame: (slug: GameSlug) => void;
  onPlayTestGame: (game: GameMeta) => void;
}

export const GameCatalogAdmin: React.FC<GameCatalogAdminProps> = ({
  globalGames,
  highScores,
  canManageGames = true,
  onToggleGlobalGame,
  onPlayTestGame,
}) => {
  const [category, setCategory] = useState<GameCategory>('Semua');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return GAMES_CATALOG.filter((g) => {
      const catOk = category === 'Semua' || g.category === category;
      const qOk =
        !q ||
        g.title.toLowerCase().includes(q) ||
        g.slug.toLowerCase().includes(q) ||
        g.shortDesc.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [category, search]);

  const activeCount = GAMES_CATALOG.filter((g) => globalGames[g.slug]?.enabled !== false).length;

  return (
    <div className="space-y-5">
      {/* Header Toolbar */}
      <div className="rounded-xl border border-[#333E59] bg-[#1E2433] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-100">
              Katalog {GAMES_CATALOG.length} Mini Game &amp; Kontrol Status Global
            </h2>
            <p className="text-xs text-slate-400">
              {activeCount} dari {GAMES_CATALOG.length} game aktif secara global. Klik Uji Mainkan untuk membuka game di pemutar interaktif.
            </p>
          </div>
          <div className="relative min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari judul atau slug game..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#333E59] bg-[#141824] text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
            />
          </div>
        </div>

        {!canManageGames && (
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-300 flex items-center gap-2">
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>
              Mode baca: akun admin simulasi saat ini tidak memiliki hak kontrol status global game (Uji Mainkan tetap tersedia).
            </span>
          </div>
        )}

        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#141824] border border-[#333E59] overflow-x-auto">
          {GAME_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === cat
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Game Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((game) => {
          const stats = globalGames[game.slug] || {
            enabled: true,
            totalPlays: 0,
            avgDurationSec: 90,
            totalCoinsVolume: 0,
            conversionRatePct: 20,
          };
          const best = highScores[game.slug] || 0;

          return (
            <article
              key={game.slug}
              className={`group rounded-xl border bg-[#1E2433] overflow-hidden flex flex-col transition-colors ${
                stats.enabled ? 'border-[#333E59]' : 'border-[#333E59] opacity-70'
              }`}
            >
              <div className="aspect-[16/10] w-full overflow-hidden border-b border-[#333E59] relative">
                <GameArtwork game={game} />
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-amber-400 font-semibold">
                      {game.category} · <span className="font-mono text-slate-400">{game.slug}</span>
                    </span>
                    <span className={stats.enabled ? 'text-teal-400 font-semibold' : 'text-rose-400 font-semibold'}>
                      {stats.enabled ? 'Aktif Global' : 'Nonaktif'}
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-slate-100">{game.title}</h3>
                  <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                    {game.shortDesc}
                  </p>

                  <div className="pt-2 border-t border-[#333E59] grid grid-cols-3 gap-2 text-[11px] text-slate-400 tabular-nums">
                    <div className="flex items-center gap-1">
                      <BarChart2 className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                      <span>{stats.totalPlays.toLocaleString('id-ID')}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                      <span>{stats.avgDurationSec}d</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Coins className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span>Rekor {best}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onPlayTestGame(game)}
                    className="flex-1 py-2 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" /> Uji Mainkan
                  </button>
                  <button
                    type="button"
                    disabled={!canManageGames}
                    onClick={() => onToggleGlobalGame(game.slug)}
                    className={`py-2 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer ${
                      stats.enabled
                        ? 'border-[#333E59] bg-[#232A3D] hover:bg-rose-500/15 hover:text-rose-300 hover:border-rose-500/40 text-slate-200'
                        : 'border-teal-500/30 bg-teal-500/15 hover:bg-teal-500/25 text-teal-300'
                    }`}
                    title={
                      !canManageGames
                        ? 'Hak kelola katalog game dinonaktifkan untuk admin ini'
                        : stats.enabled
                          ? 'Nonaktifkan Game Secara Global'
                          : 'Aktifkan Game Secara Global'
                    }
                  >
                    <Power className="w-3.5 h-3.5" />
                    {stats.enabled ? 'Matikan' : 'Aktifkan'}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
