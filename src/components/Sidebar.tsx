import React from 'react';
import { Lang, OnlinePlaylist, Palette } from '../types/music';
import { getDict } from '../i18n/translations';
import {
  Home,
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
    { id: 'explore', label: t.navExplore, icon: <Home className="w-4 h-4" strokeWidth={1.8} /> },
    { id: 'search', label: t.navSearch, icon: <Search className="w-4 h-4" strokeWidth={1.8} /> },
    { id: 'library', label: t.navLibrary, icon: <Library className="w-4 h-4" strokeWidth={1.8} />, badge: localCount },
    { id: 'favorites', label: t.navFavorites, icon: <Heart className="w-4 h-4" strokeWidth={1.8} />, badge: favCount },
    { id: 'settings', label: t.navSettings, icon: <Settings2 className="w-4 h-4" strokeWidth={1.8} /> },
  ];

  const anyLoggedIn = qqLoggedIn || neteaseLoggedIn;

  return (
    <aside className="aura-island w-56 shrink-0 rounded-2xl flex flex-col justify-between p-3 overflow-hidden select-none">
      <div className="flex-1 min-h-0 flex flex-col space-y-5 overflow-hidden">
        <div>
          <div className="px-2.5 pt-1 mb-1.5 text-[11px] font-medium text-white/40">
            {t.navSection}
          </div>
          <nav className="space-y-0.5">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onSelectTab(item.id)}
                  className={`aura-press relative w-full flex items-center justify-between px-2.5 py-2 rounded-[10px] text-[13px] ${
                    active
                      ? 'aura-nav-active font-medium text-white'
                      : 'text-white/65 hover:text-white hover:bg-white/[0.04]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span className="text-[11px] text-white/45 tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* 歌单列表 */}
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className="px-2.5 mb-1.5 flex items-center justify-between">
            <span className="text-[11px] font-medium text-white/40">
              {t.cloudPlaylists}
            </span>
            {anyLoggedIn && (
              <button
                onClick={onRefreshPlaylists}
                disabled={playlistsLoading}
                title={t.refreshPlaylists}
                className="aura-press p-1 -mr-1 rounded-md text-white/40 hover:text-white"
              >
                <RefreshCw className={`w-3 h-3 ${playlistsLoading ? 'animate-spin' : ''}`} />
              </button>
            )}
          </div>

          {!anyLoggedIn ? (
            <button
              onClick={() => onSelectTab('settings')}
              className="aura-card aura-press mx-0.5 px-3 py-2.5 rounded-xl text-left text-xs text-white/65 hover:text-white leading-relaxed"
            >
              {t.loginPromptCard}
            </button>
          ) : (
            <div className="flex-1 overflow-y-auto space-y-0.5 pr-0.5">
              {playlists.map((pl) => {
                const key = `${pl.source}:${pl.id}`;
                const active = activeTab === 'playlist' && activePlaylistKey === key;
                return (
                  <button
                    key={key}
                    onClick={() => onSelectPlaylist(pl)}
                    className={`aura-press w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-[10px] text-[12.5px] ${
                      active
                        ? 'aura-nav-active text-white font-medium'
                        : 'text-white/65 hover:text-white hover:bg-white/[0.04]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      {pl.cover ? (
                        <img
                          src={pl.cover}
                          alt=""
                          className="w-6 h-6 rounded-md object-cover shrink-0 ring-1 ring-white/10"
                        />
                      ) : (
                        <span className="w-6 h-6 rounded-md bg-white/[0.05] flex items-center justify-center shrink-0">
                          <ListMusic className="w-3.5 h-3.5 text-white/45" />
                        </span>
                      )}
                      <span className="truncate">{pl.name}</span>
                    </span>
                    <span
                      style={{ background: 'var(--aura-input-bg)' }}
                      className="text-[10px] px-1.5 py-0.5 rounded text-white/45 font-medium shrink-0"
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

      <div className="pt-2.5 mt-2.5 border-t border-white/[0.07] shrink-0">
        <div className="grid grid-cols-2 gap-1.5">
          <button
            onClick={onImportFolder}
            className="aura-card aura-press flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-[10px] text-[11.5px] font-medium text-white/75 hover:text-white"
          >
            <FolderPlus className="w-3.5 h-3.5 text-white/55" strokeWidth={1.8} />
            {t.importFolderShort}
          </button>
          <button
            onClick={onImportFiles}
            className="aura-card aura-press flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-[10px] text-[11.5px] font-medium text-white/75 hover:text-white"
          >
            <FileAudio className="w-3.5 h-3.5 text-white/55" strokeWidth={1.8} />
            {t.importFilesShort}
          </button>
        </div>
      </div>
    </aside>
  );
};
