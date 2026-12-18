import React from 'react';
import { Lang, OnlinePlaylist, Palette } from '../types/music';
import { withAlpha } from '../utils/colorExtractor';
import { getDict } from '../i18n/translations';
import {
  Sparkles,
  Library,
  Heart,
  Search,
  FolderPlus,
  FileAudio,
  Settings2,
  ListMusic,
  RefreshCw,
} from 'lucide-react';

export type NavTab = 'explore' | 'library' | 'favorites' | 'search' | 'playlist' | 'settings';

interface SidebarProps {
  activeTab: NavTab;
  activePlaylistKey: string | null;
  palette: Palette;
  lang: Lang;
  onSelectTab: (tab: NavTab) => void;
  onSelectPlaylist: (pl: OnlinePlaylist) => void;
  localCount: number;
  favCount: number;
  qqLoggedIn: boolean;
  neteaseLoggedIn: boolean;
  playlists: OnlinePlaylist[];
  playlistsLoading: boolean;
  onRefreshPlaylists: () => void;
  onImportFolder: () => void;
  onImportFiles: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  activePlaylistKey,
  palette,
  lang,
  onSelectTab,
  onSelectPlaylist,
  localCount,
  favCount,
  qqLoggedIn,
  neteaseLoggedIn,
  playlists,
  playlistsLoading,
  onRefreshPlaylists,
  onImportFolder,
  onImportFiles,
}) => {
  const t = getDict(lang);

  const navItems: {
    id: 'explore' | 'search' | 'library' | 'favorites' | 'settings';
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }[] = [
    { id: 'explore', label: t.navExplore, icon: <Sparkles className="w-4 h-4" /> },
    { id: 'search', label: t.navSearch, icon: <Search className="w-4 h-4" /> },
    { id: 'library', label: t.navLibrary, icon: <Library className="w-4 h-4" />, badge: localCount },
    { id: 'favorites', label: t.navFavorites, icon: <Heart className="w-4 h-4" />, badge: favCount },
    { id: 'settings', label: t.navSettings, icon: <Settings2 className="w-4 h-4" /> },
  ];

  const anyLoggedIn = qqLoggedIn || neteaseLoggedIn;

  return (
    <aside className="aura-island w-56 shrink-0 rounded-2xl flex flex-col justify-between p-3.5 overflow-hidden">
      <div className="flex-1 min-h-0 flex flex-col space-y-5 overflow-hidden">
        <div>
          <div className="px-2.5 mb-2 text-[10px] font-bold tracking-[0.2em] uppercase text-white/45">
            {t.navSection}
          </div>
          <nav className="space-y-1">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onSelectTab(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-[13px] border transition-all duration-300 ${
                    active
                      ? 'aura-accent-btn font-semibold'
                      : 'border-transparent text-white/70 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    {item.icon}
                    {item.label}
                  </span>
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-black/20 text-white/90 tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* 云端歌单同步区 */}
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className="px-2.5 mb-2 flex items-center justify-between">
            <span className="text-[10px] font-bold tracking-[0.18em] uppercase text-white/45">
              {t.cloudPlaylists}
            </span>
            {anyLoggedIn && (
              <button
                onClick={onRefreshPlaylists}
                disabled={playlistsLoading}
                title={t.refreshPlaylists}
                className="text-white/50 hover:text-white transition"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${playlistsLoading ? 'animate-spin' : ''}`} />
              </button>
            )}
          </div>

          {!anyLoggedIn ? (
            <button
              onClick={() => onSelectTab('settings')}
              className="aura-tinted-box mx-0.5 px-3 py-2.5 rounded-xl text-left text-xs text-white/85 hover:brightness-110 transition leading-relaxed"
            >
              {t.loginPromptCard}
            </button>
          ) : (
            <div className="flex-1 overflow-y-auto space-y-1 pr-1">
              {playlists.map((pl) => {
                const key = `${pl.source}:${pl.id}`;
                const active = activeTab === 'playlist' && activePlaylistKey === key;
                return (
                  <button
                    key={key}
                    onClick={() => onSelectPlaylist(pl)}
                    style={
                      active
                        ? {
                            background: `linear-gradient(90deg, ${withAlpha(palette.primary, 0.36)}, ${withAlpha(palette.secondary, 0.16)})`,
                            borderColor: withAlpha(palette.primary, 0.5),
                          }
                        : undefined
                    }
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs border transition ${
                      active
                        ? 'text-white font-semibold shadow'
                        : 'border-transparent text-white/70 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      {pl.cover ? (
                        <img src={pl.cover} alt="" className="w-6 h-6 rounded-lg object-cover shrink-0 shadow" />
                      ) : (
                        <ListMusic className="w-4 h-4 shrink-0 text-white/45" />
                      )}
                      <span className="truncate">{pl.name}</span>
                    </span>
                    <span
                      className={`text-[9px] px-1.5 py-0.5 rounded font-semibold shrink-0 ${
                        pl.source === 'qqmusic'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-rose-500/20 text-rose-300'
                      }`}
                    >
                      {pl.source === 'qqmusic' ? t.badgeQQ : t.badgeNcm}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="pt-3 mt-3 border-t border-white/10 shrink-0">
        <div className="grid grid-cols-2 gap-1.5">
          <button
            onClick={onImportFolder}
            className="aura-tinted-box flex items-center justify-center gap-1.5 px-2 py-2 rounded-xl text-[11px] font-medium text-white/90 hover:brightness-110 transition"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            {t.importFolderShort}
          </button>
          <button
            onClick={onImportFiles}
            className="aura-tinted-box flex items-center justify-center gap-1.5 px-2 py-2 rounded-xl text-[11px] font-medium text-white/90 hover:brightness-110 transition"
          >
            <FileAudio className="w-3.5 h-3.5" />
            {t.importFilesShort}
          </button>
        </div>
      </div>
    </aside>
  );
};
