import React, { useEffect, useMemo, useState } from 'react';
import { Lang, OnlinePlaylist, Palette, ProviderConfig, Track } from '../types/music';
import { qqMusicProvider } from '../providers/qqMusicProvider';
import { withAlpha } from '../utils/colorExtractor';
import { formatTime } from '../utils/lrcParser';
import { getDict } from '../i18n/translations';
import { Play, Pause, Sparkles, Disc3, Heart, Radio, Maximize2, Loader2, ChevronRight } from 'lucide-react';

interface ExploreViewProps {
  palette: Palette;
  lang: Lang;
  providerConfig: ProviderConfig;
  playlists: OnlinePlaylist[];
  currentTrack: Track | null;
  isPlaying: boolean;
  favorites: Set<string>;
  onPlayTrack: (track: Track, list: Track[]) => void;
  onSelectPlaylist: (pl: OnlinePlaylist) => void;
  onToggleFavorite: (id: string) => void;
  onOpenImmersive: () => void;
  onOpenAccounts: () => void;
}

export const ExploreView: React.FC<ExploreViewProps> = ({
  palette,
  lang,
  providerConfig,
  playlists,
  currentTrack,
  isPlaying,
  favorites,
  onPlayTrack,
  onSelectPlaylist,
  onToggleFavorite,
  onOpenImmersive,
  onOpenAccounts,
}) => {
  const t = getDict(lang);
  const [region, setRegion] = useState<number>(5);
  const [recTracks, setRecTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const regionTabs = [
    { id: 5, label: t.regNew },
    { id: 1, label: t.regMainland },
    { id: 6, label: t.regHKTW },
    { id: 2, label: t.regWest },
    { id: 3, label: t.regJP },
    { id: 4, label: t.regKR },
  ];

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
    () => playlists.find((p) => p.name.includes('喜欢') || p.name.toLowerCase().includes('like')) || playlists[0] || null,
    [playlists]
  );

  const heroCovers = useMemo(() => {
    const urls = [
      ...playlists.map((p) => p.cover).filter(Boolean),
      ...recTracks.slice(0, 6).map((tr) => tr.cover).filter(Boolean),
    ] as string[];
    return Array.from(new Set(urls)).slice(0, 4);
  }, [playlists, recTracks]);

  const handleStartFm = () => {
    if (recTracks.length > 0) {
      const idx = Math.floor(Math.random() * Math.min(8, recTracks.length));
      onPlayTrack(recTracks[idx], recTracks);
    }
  };

  return (
    <div className="h-full overflow-y-auto px-7 py-6 space-y-8">
      <div className="flex items-end justify-between gap-4">
        <div>
          <div className="aura-tinted-box inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold tracking-[0.2em] uppercase text-white/90 mb-2">
            <Sparkles className="w-3 h-3" />
            {t.galleryBadge}
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
            {greeting}
          </h1>
        </div>
      </div>

      {/* 顶部 Bento 艺术双巨卡（保持深色宝石海报光效） */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div
          style={{
            background: `linear-gradient(130deg, ${withAlpha(palette.primary, 0.78)} 0%, ${withAlpha(palette.tertiary, 0.62)} 52%, rgba(16, 18, 32, 0.9) 100%)`,
            borderColor: withAlpha(palette.primary, 0.55),
          }}
          className="aura-keep-dark xl:col-span-7 relative overflow-hidden rounded-3xl border p-6 flex flex-col justify-between min-h-[210px] shadow-[0_22px_55px_rgba(0,0,0,0.32)] transition-all duration-1000 group"
        >
          <div
            className="pointer-events-none absolute -right-14 -bottom-14 w-60 h-60 rounded-full border border-white/25 shadow-2xl flex items-center justify-center transition-transform duration-700 group-hover:scale-105"
            style={{
              background:
                'repeating-radial-gradient(circle at center, #0e0f14 0px, #0e0f14 3px, #1e202b 4px, #0e0f14 6px)',
              animation: 'spin 24s linear infinite',
              animationPlayState: isPlaying ? 'running' : 'paused',
            }}
          >
            <div className="w-24 h-24 rounded-full overflow-hidden border-4 border-black/80 bg-white/10 flex items-center justify-center">
              {(currentTrack?.cover || heroCovers[0]) ? (
                <img
                  src={currentTrack?.cover || heroCovers[0]}
                  alt=""
                  className="w-full h-full object-cover"
                />
              ) : (
                <Disc3 className="w-10 h-10 text-white/40" />
              )}
            </div>
            <div className="absolute w-3.5 h-3.5 rounded-full bg-[#090a10] border border-white/40" />
          </div>

          <div className="relative z-10 max-w-md">
            <div className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.2em] uppercase text-white/80">
              <Radio className="w-3.5 h-3.5" />
              {t.fmBadge}
            </div>
            <h2 className="font-display text-2xl font-bold text-white mt-2 leading-snug">
              {currentTrack ? t.fmListening(currentTrack.title) : t.fmHeadline}
            </h2>
            <p className="text-xs text-white/75 mt-1.5 leading-relaxed">
              {currentTrack ? `${currentTrack.artist} · ${currentTrack.album}` : t.fmDesc}
            </p>
          </div>

          <div className="relative z-10 flex flex-wrap items-center gap-2.5 mt-5">
            <button
              onClick={handleStartFm}
              className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-white !text-black text-xs font-bold hover:scale-105 active:scale-95 transition shadow-xl"
            >
              <Play className="w-3.5 h-3.5 fill-black" />
              {t.fmStartBtn}
            </button>
            {currentTrack && (
              <button
                onClick={onOpenImmersive}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-black/35 hover:bg-black/50 border border-white/25 backdrop-blur-md text-xs font-medium text-white transition"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                {t.enterTheater}
              </button>
            )}
          </div>
        </div>

        <div
          onClick={() => (likedPlaylist ? onSelectPlaylist(likedPlaylist) : onOpenAccounts())}
          style={{
            background: `linear-gradient(145deg, ${withAlpha(palette.secondary, 0.76)} 0%, rgba(18, 22, 38, 0.9) 100%)`,
            borderColor: withAlpha(palette.secondary, 0.5),
          }}
          className="aura-keep-dark xl:col-span-5 relative overflow-hidden rounded-3xl border p-6 flex flex-col justify-between min-h-[210px] cursor-pointer hover:brightness-105 transition-all duration-500 shadow-[0_22px_55px_rgba(0,0,0,0.26)] group"
        >
          <div className="pointer-events-none absolute right-4 bottom-4 flex items-end">
            {heroCovers.slice(0, 3).map((c, idx) => (
              <img
                key={c}
                src={c}
                alt=""
                style={{
                  transform: `translateX(${(2 - idx) * 18}px) rotate(${(idx - 1) * 7}deg)`,
                  zIndex: idx + 1,
                }}
                className="w-20 h-20 rounded-2xl object-cover border-2 border-white/25 shadow-2xl transition-transform duration-500 group-hover:scale-105"
              />
            ))}
          </div>

          <div className="relative z-10">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.18em] uppercase text-white/90">
              <Heart className="w-3.5 h-3.5 fill-rose-400 text-rose-400" />
              {t.cloudFavBadge}
            </div>
            <h3 className="font-display text-xl font-bold text-white mt-2">
              {likedPlaylist ? likedPlaylist.name : t.syncFavTitle}
            </h3>
            <p className="text-xs text-white/75 mt-1 max-w-[210px] leading-relaxed">
              {likedPlaylist ? t.syncedCountDesc(likedPlaylist.trackCount) : t.syncDualDesc}
            </p>
          </div>

          <div className="relative z-10 inline-flex items-center gap-1 text-xs font-semibold text-white group-hover:translate-x-1 transition-transform">
            <span>{likedPlaylist ? t.openPlaylist : t.goBind}</span>
            <ChevronRight className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* 中部：你的云端黑胶收藏架 */}
      {playlists.length > 0 && (
        <section className="space-y-3.5">
          <div>
            <h2 className="font-display text-lg font-semibold text-white tracking-tight">
              {t.vinylShelfTitle}
            </h2>
            <p className="text-xs text-white/50">{t.vinylShelfSub}</p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {playlists.map((pl) => (
              <button
                key={`${pl.source}:${pl.id}`}
                onClick={() => onSelectPlaylist(pl)}
                className="aura-card group relative rounded-2xl p-3.5 text-left hover:-translate-y-1 transition-all duration-300"
              >
                <div className="relative w-full aspect-square mb-3 flex items-center">
                  <div
                    className="absolute right-1 w-[84%] h-[84%] rounded-full border border-white/15 shadow-xl transition-transform duration-500 group-hover:translate-x-3"
                    style={{
                      background:
                        'repeating-radial-gradient(circle at center, #101116 0px, #101116 2px, #232530 3px, #101116 5px)',
                    }}
                  />
                  <div className="aura-tinted-box relative z-10 w-[88%] h-full rounded-xl overflow-hidden shadow-xl flex items-center justify-center">
                    {pl.cover ? (
                      <img
                        src={pl.cover}
                        alt=""
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    ) : (
                      <Disc3 className="w-10 h-10 text-white/45" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end justify-between p-2.5">
                      <span className="aura-accent-btn w-8 h-8 rounded-full flex items-center justify-center shadow-lg">
                        <Play className="w-3.5 h-3.5 fill-white ml-0.5" />
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white truncate">{pl.name}</div>
                    <div className="text-[11px] text-white/50 mt-0.5">
                      {t.tracksCount(pl.trackCount)}
                    </div>
                  </div>
                  <span
                    className={`text-[9px] px-1.5 py-0.5 rounded font-semibold shrink-0 ${
                      pl.source === 'qqmusic'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-rose-500/20 text-rose-300'
                    }`}
                  >
                    {pl.source === 'qqmusic' ? t.badgeQQ : t.badgeNcm}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 下部：全球新声画廊 */}
      <section className="space-y-4 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-white tracking-tight">
              {t.curatedTitle}
            </h2>
            <p className="text-xs text-white/50">{t.curatedSub}</p>
          </div>

          <div className="aura-tinted-box flex flex-wrap items-center gap-1 p-1 rounded-2xl">
            {regionTabs.map((rt) => {
              const active = region === rt.id;
              return (
                <button
                  key={rt.id}
                  onClick={() => setRegion(rt.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs transition ${
                    active ? 'aura-accent-btn font-semibold' : 'text-white/65 hover:text-white'
                  }`}
                >
                  {rt.label}
                </button>
              );
            })}
          </div>
        </div>

        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-2 text-white/55 text-xs">
            <Loader2 className="w-6 h-6 animate-spin" />
            <span>{t.loadingGallery}</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {recTracks.map((track) => {
              const active = currentTrack?.id === track.id;
              const isFav = favorites.has(track.id);
              return (
                <div
                  key={track.id}
                  onClick={() => onPlayTrack(track, recTracks)}
                  style={
                    active
                      ? {
                          background: `linear-gradient(90deg, ${withAlpha(palette.primary, 0.34)}, ${withAlpha(palette.secondary, 0.14)})`,
                          borderColor: withAlpha(palette.primary, 0.55),
                        }
                      : undefined
                  }
                  className={`aura-card group flex items-center justify-between gap-3 p-2.5 rounded-2xl cursor-pointer ${
                    active ? 'shadow-lg' : 'hover:brightness-105'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="aura-tinted-box relative w-[52px] h-[52px] rounded-xl overflow-hidden shrink-0 shadow-md">
                      {track.cover ? (
                        <img
                          src={track.cover}
                          alt=""
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <Disc3 className="w-6 h-6 m-auto text-white/40" />
                      )}
                      <div
                        className={`absolute inset-0 bg-black/45 flex items-center justify-center transition-opacity ${
                          active ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                        }`}
                      >
                        {active && isPlaying ? (
                          <Pause className="w-4 h-4 !text-white fill-white" />
                        ) : (
                          <Play className="w-4 h-4 !text-white fill-white ml-0.5" />
                        )}
                      </div>
                    </div>

                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white truncate">{track.title}</div>
                      <div className="text-xs text-white/55 truncate mt-0.5">
                        {track.artist} · {track.album}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 pr-1 shrink-0 text-xs text-white/50 tabular-nums">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFavorite(track.id);
                      }}
                      className={`transition ${
                        isFav ? 'text-rose-400' : 'text-white/35 opacity-0 group-hover:opacity-100 hover:text-white'
                      }`}
                    >
                      <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-rose-400' : ''}`} />
                    </button>
                    <span>{formatTime(track.duration)}</span>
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
