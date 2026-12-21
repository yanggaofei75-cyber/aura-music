import React, { useEffect, useMemo, useState } from 'react';
import { Lang, OnlinePlaylist, Palette, ProviderConfig, Track } from '../types/music';
import { qqMusicProvider } from '../providers/qqMusicProvider';
import { withAlpha } from '../utils/colorExtractor';
import { formatTime } from '../utils/lrcParser';
import { getDict } from '../i18n/translations';
import { SegmentedControl } from './SegmentedControl';
import { Play, Pause, Disc3, Heart, Maximize2, ChevronRight, ListMusic, ListPlus } from 'lucide-react';

interface ExploreViewProps {
  palette: Palette;
  lang: Lang;
  providerConfig: ProviderConfig;
  playlists: OnlinePlaylist[];
  currentTrack: Track | null;
  isPlaying: boolean;
  favorites: Set<string>;
  onPlayTrack: (track: Track, list: Track[]) => void;
  onPlayNext: (track: Track) => void;
  onTrackContextMenu: (e: React.MouseEvent, track: Track, list?: Track[]) => void;
  onSelectPlaylist: (pl: OnlinePlaylist) => void;
  onToggleFavorite: (id: string) => void;
  onOpenImmersive: () => void;
  onOpenAccounts: () => void;
}

const onSpotlightMove = (e: React.MouseEvent<HTMLElement>) => {
  const rect = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--sx', `${e.clientX - rect.left}px`);
  e.currentTarget.style.setProperty('--sy', `${e.clientY - rect.top}px`);
};

export const ExploreView: React.FC<ExploreViewProps> = ({
  palette,
  lang,
  providerConfig,
  playlists,
  currentTrack,
  isPlaying,
  favorites,
  onPlayTrack,
  onPlayNext,
  onTrackContextMenu,
  onSelectPlaylist,
  onToggleFavorite,
  onOpenImmersive,
  onOpenAccounts,
}) => {
  const t = getDict(lang);
  const [region, setRegion] = useState<number>(5);
  const [recTracks, setRecTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const regionTabs = useMemo(
    () => [
      { id: 5, label: t.regNew },
      { id: 1, label: t.regMainland },
      { id: 6, label: t.regHKTW },
      { id: 2, label: t.regWest },
      { id: 3, label: t.regJP },
      { id: 4, label: t.regKR },
    ],
    [t]
  );

  useEffect(() => {
    let alive = true;
    setLoading(true);
    qqMusicProvider
      .getRecommendTracks(region, providerConfig)
      .then((list) => {
        if (alive) setRecTracks(list.slice(0, 24));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [region, providerConfig.qqmusic.cookie]);

  const greeting = useMemo(() => {
    const h = new Date().getHours();
    if (h < 6) return t.greetNight;
    if (h < 12) return t.greetMorning;
    if (h < 18) return t.greetAfternoon;
    return t.greetEvening;
  }, [t]);

  const likedPlaylist = useMemo(
    () =>
      playlists.find((p) => p.name.includes('喜欢') || p.name.toLowerCase().includes('like')) ||
      playlists[0] ||
      null,
    [playlists]
  );

  const heroCovers = useMemo(() => {
    const urls = [
      ...playlists.map((p) => p.cover).filter(Boolean),
      ...recTracks.slice(0, 6).map((tr) => tr.cover).filter(Boolean),
    ] as string[];
    return Array.from(new Set(urls)).slice(0, 4);
  }, [playlists, recTracks]);

  const primaryCover = currentTrack?.cover || recTracks[0]?.cover || heroCovers[0];

  const handleStartFm = () => {
    if (recTracks.length > 0) {
      const idx = Math.floor(Math.random() * Math.min(8, recTracks.length));
      onPlayTrack(recTracks[idx], recTracks);
    }
  };

  return (
    <div className="h-full overflow-y-auto px-6 py-5 space-y-7 select-none">
      {/* 顶部简洁标题栏 */}
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-display text-[22px] font-semibold tracking-tight text-white">
          {greeting}
        </h1>
      </div>

      {/* 首屏精选双卡（带鼠标跟随微光） */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
        <div
          onMouseMove={onSpotlightMove}
          style={{
            background: `linear-gradient(135deg, ${withAlpha(palette.primary, 0.22)} 0%, rgba(20, 20, 25, 0.94) 100%)`,
          }}
          className="aura-keep-dark aura-spotlight sm:col-span-7 relative overflow-hidden rounded-2xl border border-white/[0.08] p-5 flex items-center justify-between gap-4 min-h-[152px] shadow-[0_12px_32px_rgba(0,0,0,0.24)] group"
        >
          {primaryCover && (
            <img
              src={primaryCover}
              alt=""
              className="pointer-events-none absolute inset-0 w-full h-full object-cover scale-150 blur-3xl opacity-35 transition-opacity duration-700"
            />
          )}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/55 via-black/35 to-black/20" />

          <div className="relative z-10 flex-1 min-w-0 flex flex-col justify-between h-full space-y-3">
            <div>
              <div className="text-[11px] font-medium text-white/60">
                {t.fmBadge}
              </div>
              <h2 className="font-display text-lg font-semibold text-white mt-1 truncate">
                {currentTrack ? currentTrack.title : t.fmHeadline}
              </h2>
              <p className="text-xs text-white/65 mt-0.5 line-clamp-1">
                {currentTrack ? `${currentTrack.artist} · ${currentTrack.album}` : t.fmDesc}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                onClick={handleStartFm}
                className="aura-press flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white !text-[#111216] text-xs font-semibold hover:bg-white/90 shadow-sm"
              >
                <Play className="w-3 h-3 fill-[#111216]" />
                {t.fmStartBtn}
              </button>
              {currentTrack && (
                <button
                  onClick={onOpenImmersive}
                  className="aura-press flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 backdrop-blur-md text-xs font-medium text-white"
                >
                  <Maximize2 className="w-3 h-3" />
                  {t.enterTheater}
                </button>
              )}
            </div>
          </div>

          <div className="relative z-10 w-24 h-24 rounded-xl overflow-hidden shrink-0 bg-white/[0.06] ring-1 ring-white/15 shadow-xl hidden md:flex items-center justify-center">
            {primaryCover ? (
              <img
                src={primaryCover}
                alt=""
                className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500"
              />
            ) : (
              <Disc3 className="w-8 h-8 text-white/35" />
            )}
          </div>
        </div>

        <div
          onMouseMove={onSpotlightMove}
          onClick={() => (likedPlaylist ? onSelectPlaylist(likedPlaylist) : onOpenAccounts())}
          style={{
            background: `linear-gradient(145deg, ${withAlpha(palette.secondary, 0.2)} 0%, rgba(20, 20, 25, 0.94) 100%)`,
          }}
          className="aura-keep-dark aura-spotlight sm:col-span-5 relative overflow-hidden rounded-2xl border border-white/[0.08] p-5 flex items-center justify-between gap-3 min-h-[152px] cursor-pointer hover:border-white/15 transition-colors shadow-[0_12px_32px_rgba(0,0,0,0.2)] group"
        >
          {likedPlaylist?.cover && (
            <img
              src={likedPlaylist.cover}
              alt=""
              className="pointer-events-none absolute inset-0 w-full h-full object-cover scale-150 blur-3xl opacity-25"
            />
          )}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/55 to-black/25" />

          <div className="relative z-10 flex-1 min-w-0 flex flex-col justify-between h-full space-y-3">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-white/60">
                <Heart className="w-3 h-3 fill-rose-400 text-rose-400" />
                <span>{t.cloudFavBadge}</span>
              </div>
              <h3 className="font-display text-lg font-semibold text-white mt-1 truncate">
                {likedPlaylist ? likedPlaylist.name : t.syncFavTitle}
              </h3>
              <p className="text-xs text-white/60 mt-0.5 line-clamp-1">
                {likedPlaylist ? t.syncedCountDesc(likedPlaylist.trackCount) : t.syncDualDesc}
              </p>
            </div>

            <div className="inline-flex items-center gap-0.5 text-xs font-medium text-white/85 group-hover:text-white">
              <span>{likedPlaylist ? t.openPlaylist : t.goBind}</span>
              <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </div>

          {heroCovers.length > 0 && (
            <div className="relative z-10 w-24 h-20 shrink-0 hidden md:flex items-center justify-end">
              {heroCovers.slice(0, 3).reverse().map((c, idx, arr) => {
                const depth = arr.length - 1 - idx;
                return (
                  <img
                    key={c}
                    src={c}
                    alt=""
                    style={{
                      transform: `translateX(-${depth * 13}px) scale(${1 - depth * 0.08})`,
                      opacity: 1 - depth * 0.18,
                      zIndex: idx + 1,
                    }}
                    className="absolute right-0 w-20 h-20 rounded-xl object-cover ring-1 ring-black/30 shadow-lg transition-transform duration-500 group-hover:translate-x-0"
                  />
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* 中部：大封面歌单网格 */}
      {playlists.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-baseline justify-between">
            <h2 className="aura-section-title text-white">{t.vinylShelfTitle}</h2>
            <span className="text-xs text-white/40 tabular-nums">{playlists.length}</span>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 gap-4">
            {playlists.map((pl) => (
              <button
                key={`${pl.source}:${pl.id}`}
                onClick={() => onSelectPlaylist(pl)}
                className="aura-press group text-left focus:outline-none"
              >
                <div className="relative w-full aspect-square rounded-xl overflow-hidden bg-white/[0.04] ring-1 ring-white/[0.08] shadow-sm">
                  {pl.cover ? (
                    <img
                      src={pl.cover}
                      alt=""
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <ListMusic className="w-8 h-8 text-white/30" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-end justify-end p-2.5">
                    <span className="w-8 h-8 rounded-full bg-white/95 !text-[#111216] flex items-center justify-center shadow-lg opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200">
                      <Play className="w-3.5 h-3.5 fill-[#111216] ml-0.5" />
                    </span>
                  </div>
                </div>

                <div className="mt-2 min-w-0">
                  <div className="text-[13px] font-medium text-white/90 group-hover:text-white truncate">
                    {pl.name}
                  </div>
                  <div className="text-[11.5px] text-white/45 mt-0.5 tabular-nums truncate">
                    {t.tracksCount(pl.trackCount)} · {pl.source === 'qqmusic' ? t.badgeQQ : t.badgeNcm}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 下部：新歌推荐（滑动分段控件 + 骨架屏 + 右键/快捷按钮） */}
      <section className="space-y-3 pb-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="aura-section-title text-white">{t.curatedTitle}</h2>
          <SegmentedControl
            options={regionTabs}
            value={region}
            onChange={setRegion}
          />
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-3 gap-y-1.5">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 px-2.5 py-2 rounded-xl">
                <div className="aura-skeleton w-11 h-11 rounded-lg shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="aura-skeleton h-3.5 w-3/5 rounded-md" />
                  <div className="aura-skeleton h-3 w-2/5 rounded-md" />
                </div>
                <div className="aura-skeleton h-3 w-9 rounded-md shrink-0" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-3 gap-y-0.5">
            {recTracks.map((track) => {
              const active = currentTrack?.id === track.id;
              const isFav = favorites.has(track.id);
              return (
                <div
                  key={track.id}
                  onClick={() => onPlayTrack(track, recTracks)}
                  onContextMenu={(e) => onTrackContextMenu(e, track, recTracks)}
                  className={`group flex items-center justify-between gap-3 px-2.5 py-2 rounded-xl cursor-pointer transition-colors ${
                    active ? 'aura-nav-active' : 'hover:bg-white/[0.04]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative w-11 h-11 rounded-lg overflow-hidden shrink-0 bg-white/[0.04] ring-1 ring-white/[0.08]">
                      {track.cover ? (
                        <img
                          src={track.cover}
                          alt=""
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Disc3 className="w-5 h-5 m-auto text-white/35" />
                      )}
                      <div
                        className={`absolute inset-0 bg-black/45 flex items-center justify-center transition-opacity ${
                          active ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                        }`}
                      >
                        {active && isPlaying ? (
                          <Pause className="w-3.5 h-3.5 !text-white fill-white" />
                        ) : (
                          <Play className="w-3.5 h-3.5 !text-white fill-white ml-0.5" />
                        )}
                      </div>
                    </div>

                    <div className="min-w-0">
                      <div
                        className="text-[13px] font-medium truncate text-white"
                        style={active ? { color: palette.primary } : undefined}
                      >
                        {track.title}
                      </div>
                      <div className="text-xs text-white/45 truncate mt-0.5">
                        {track.artist}
                        {track.album ? ` · ${track.album}` : ''}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 pr-0.5 shrink-0 text-xs text-white/40 tabular-nums">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onPlayNext(track);
                      }}
                      title={lang === 'en' ? 'Play next' : '下一首播放'}
                      className="aura-press p-1 rounded-md text-white/35 opacity-0 group-hover:opacity-100 hover:text-white"
                    >
                      <ListPlus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFavorite(track.id);
                      }}
                      className={`aura-press p-1 rounded-md ${
                        isFav ? 'text-rose-400' : 'text-white/35 opacity-0 group-hover:opacity-100 hover:text-white'
                      }`}
                    >
                      <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-rose-400' : ''}`} />
                    </button>
                    <span className="w-9 text-right">{formatTime(track.duration)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
