import React, { useEffect, useState } from 'react';
import { Lang, Palette, ThemeMode } from '../types/music';
import { withAlpha } from '../utils/colorExtractor';
import { getDict } from '../i18n/translations';
import { Minus, Square, Copy, X, Search, Settings2, Disc3, Sun, Moon, Languages } from 'lucide-react';

interface TitleBarProps {
  palette: Palette;
  theme: ThemeMode;
  lang: Lang;
  ambientChrome: boolean;
  immersiveOpen: boolean;
  stageVisible: boolean;
  onToggleTheme: () => void;
  onToggleLang: () => void;
  onToggleStage: () => void;
  onOpenSearch: () => void;
  onOpenSettings: () => void;
  onReplaySplash?: () => void;
}

export const TitleBar: React.FC<TitleBarProps> = ({
  palette,
  theme,
  lang,
  ambientChrome,
  immersiveOpen,
  stageVisible,
  onToggleTheme,
  onToggleLang,
  onToggleStage,
  onOpenSearch,
  onOpenSettings,
  onReplaySplash,
}) => {
  const [maximized, setMaximized] = useState(false);
  const t = getDict(lang);
  const isLight = theme === 'light' && !immersiveOpen;

  useEffect(() => {
    return window.auraAPI?.onMaximizedChanged((val) => setMaximized(val));
  }, []);

  const barStyle: React.CSSProperties = immersiveOpen
    ? { background: 'transparent' }
    : ambientChrome
      ? {
          background: isLight
            ? `linear-gradient(90deg, ${withAlpha(palette.primary, 0.22)} 0%, ${withAlpha(palette.secondary, 0.16)} 55%, rgba(255, 255, 255, 0.72) 100%)`
            : `linear-gradient(90deg, ${withAlpha(palette.primary, 0.36)} 0%, ${withAlpha(palette.secondary, 0.24)} 55%, rgba(10, 12, 22, 0.68) 100%)`,
          borderBottomColor: withAlpha(palette.primary, isLight ? 0.22 : 0.32),
        }
      : { background: isLight ? 'rgba(255, 255, 255, 0.78)' : 'rgba(12, 14, 22, 0.78)' };

  return (
    <header
      style={barStyle}
      className={`drag-region h-12 px-4 flex items-center justify-between z-30 shrink-0 backdrop-blur-2xl transition-all duration-1000 ${
        immersiveOpen ? '' : 'border-b border-white/10 aura-theme-scope'
      }`}
    >
      <button
        onClick={onReplaySplash}
        title="Aura Music · 点击重播启动动画"
        className="no-drag flex items-center gap-2.5 group"
      >
        <img
          src="./icon.png"
          alt="Aura Music"
          className="w-7 h-7 rounded-lg shadow-lg group-hover:scale-105 transition-transform"
        />
        <div className="flex items-baseline gap-2">
          <span className="font-display text-sm font-bold tracking-[0.22em] text-white">
            AURA
          </span>
          <span className="text-[10px] tracking-[0.2em] uppercase text-white/55">
            {t.appSub}
          </span>
        </div>
      </button>

      {!immersiveOpen && (
        <button
          onClick={onOpenSearch}
          style={
            ambientChrome
              ? {
                  borderColor: withAlpha(palette.primary, 0.32),
                  background: isLight
                    ? 'rgba(255, 255, 255, 0.55)'
                    : withAlpha(palette.primary, 0.14),
                }
              : undefined
          }
          className="no-drag hidden sm:flex items-center gap-2.5 px-4 py-1.5 w-80 rounded-full border text-xs text-white/70 hover:text-white transition shadow-inner"
        >
          <Search className="w-3.5 h-3.5" />
          <span className="truncate">{t.searchPlaceholder}</span>
        </button>
      )}

      <div className="no-drag flex items-center gap-1">
        {/* 中 / EN 一键切换 */}
        <button
          onClick={onToggleLang}
          title={t.toggleLang}
          className="px-2 h-7 rounded-lg flex items-center gap-1 text-[11px] font-semibold text-white/75 hover:text-white hover:bg-black/10 transition"
        >
          <Languages className="w-3.5 h-3.5" />
          <span>{lang === 'zh' ? 'EN' : '中'}</span>
        </button>

        {/* 夜间 / 昼光模式一键切换 */}
        <button
          onClick={onToggleTheme}
          title={theme === 'dark' ? t.toggleThemeLight : t.toggleThemeDark}
          className="w-8 h-7 rounded-lg flex items-center justify-center text-white/75 hover:text-white hover:bg-black/10 transition"
        >
          {theme === 'dark' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
        </button>

        {!immersiveOpen && (
          <button
            onClick={onToggleStage}
            title={stageVisible ? t.toggleStageHide : t.toggleStageShow}
            className={`hidden xl:flex w-8 h-7 rounded-lg items-center justify-center transition ${
              stageVisible ? 'aura-tinted-box text-white' : 'text-white/60 hover:text-white hover:bg-black/10'
            }`}
          >
            <Disc3 className="w-3.5 h-3.5" />
          </button>
        )}

        <button
          onClick={onOpenSettings}
          title={t.settingsTip}
          className="w-8 h-7 rounded-lg flex items-center justify-center text-white/70 hover:text-white hover:bg-black/10 transition mr-1"
        >
          <Settings2 className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={() => window.auraAPI?.minimize()}
          title={t.minimize}
          className="w-8 h-7 rounded-lg flex items-center justify-center text-white/65 hover:text-white hover:bg-black/10 transition"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => window.auraAPI?.toggleMaximize()}
          title={maximized ? t.restore : t.maximize}
          className="w-8 h-7 rounded-lg flex items-center justify-center text-white/65 hover:text-white hover:bg-black/10 transition"
        >
          {maximized ? <Copy className="w-3 h-3" /> : <Square className="w-3 h-3" />}
        </button>
        <button
          onClick={() => window.auraAPI?.close()}
          title={t.close}
          className="w-8 h-7 rounded-lg flex items-center justify-center text-white/65 hover:text-white hover:bg-rose-500 hover:!text-white transition"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
};
