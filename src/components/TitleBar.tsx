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
  const isMac = window.auraAPI?.platform === 'darwin' || /Mac/i.test(navigator.platform);

  useEffect(() => {
    return window.auraAPI?.onMaximizedChanged((val) => setMaximized(val));
  }, []);

  const barStyle: React.CSSProperties = immersiveOpen
    ? { background: 'transparent' }
    : {
        background: ambientChrome
          ? isLight
            ? `linear-gradient(90deg, ${withAlpha(palette.primary, 0.06)} 0%, rgba(245, 245, 247, 0.76) 60%)`
            : `linear-gradient(90deg, ${withAlpha(palette.primary, 0.08)} 0%, rgba(12, 12, 15, 0.72) 60%)`
          : isLight
            ? 'rgba(245, 245, 247, 0.8)'
            : 'rgba(12, 12, 15, 0.76)',
      };

  return (
    <header
      style={barStyle}
      className={`drag-region h-11 ${isMac ? 'pl-[78px] pr-4' : 'px-4'} flex items-center justify-between z-30 shrink-0 backdrop-blur-2xl transition-colors duration-700 select-none ${
        immersiveOpen ? '' : 'border-b border-white/[0.06] aura-theme-scope'
      }`}
    >
      <button
        onClick={onReplaySplash}
        title="Aura Music"
        className="no-drag aura-press flex items-center gap-2.5 group"
      >
        <img
          src="./icon.png"
          alt="Aura Music"
          className="w-6 h-6 rounded-md ring-1 ring-white/15 shadow-sm"
        />
        <span className="font-display text-[13px] font-semibold tracking-tight text-white/95">
          Aura Music
        </span>
      </button>

      {!immersiveOpen && (
        <button
          onClick={onOpenSearch}
          style={{
            background: 'var(--aura-input-bg)',
            borderColor: 'var(--aura-border-base)',
          }}
          className="no-drag aura-press hidden sm:flex items-center justify-between gap-2 pl-3 pr-1.5 h-7 w-72 rounded-lg border text-xs text-white/50 hover:text-white/80 hover:border-white/15"
        >
          <span className="flex items-center gap-2 min-w-0">
            <Search className="w-3.5 h-3.5 shrink-0 opacity-75" strokeWidth={1.8} />
            <span className="truncate">{t.searchPlaceholder}</span>
          </span>
          <kbd
            style={{ borderColor: 'var(--aura-border-base)' }}
            className="hidden md:inline-flex items-center px-1.5 h-[18px] rounded border text-[10px] font-mono text-white/40 shrink-0"
          >
            Ctrl K
          </kbd>
        </button>
      )}

      <div className="no-drag flex items-center gap-0.5">
        <button
          onClick={onToggleLang}
          title={t.toggleLang}
          className="aura-press px-2 h-7 rounded-md flex items-center gap-1 text-[11px] font-medium text-white/60 hover:text-white hover:bg-black/10"
        >
          <Languages className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span>{lang === 'zh' ? 'EN' : '中'}</span>
        </button>

        <button
          onClick={onToggleTheme}
          title={theme === 'dark' ? t.toggleThemeLight : t.toggleThemeDark}
          className="aura-press w-7 h-7 rounded-md flex items-center justify-center text-white/60 hover:text-white hover:bg-black/10"
        >
          {theme === 'dark' ? (
            <Moon className="w-3.5 h-3.5" strokeWidth={1.75} />
          ) : (
            <Sun className="w-3.5 h-3.5" strokeWidth={1.75} />
          )}
        </button>

        {!immersiveOpen && (
          <button
            onClick={onToggleStage}
            title={stageVisible ? t.toggleStageHide : t.toggleStageShow}
            className={`aura-press hidden xl:flex w-7 h-7 rounded-md items-center justify-center ${
              stageVisible ? 'aura-nav-active text-white' : 'text-white/55 hover:text-white hover:bg-black/10'
            }`}
          >
            <Disc3 className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
        )}

        <button
          onClick={onOpenSettings}
          title={t.settingsTip}
          className={`aura-press w-7 h-7 rounded-md flex items-center justify-center text-white/60 hover:text-white hover:bg-black/10 ${isMac ? '' : 'mr-1.5'}`}
        >
          <Settings2 className="w-3.5 h-3.5" strokeWidth={1.75} />
        </button>

        {!isMac && (
          <>
            <button
              onClick={() => window.auraAPI?.minimize()}
              title={t.minimize}
              className="w-8 h-7 rounded-md flex items-center justify-center text-white/55 hover:text-white hover:bg-black/10 transition-colors"
            >
              <Minus className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
            <button
              onClick={() => window.auraAPI?.toggleMaximize()}
              title={maximized ? t.restore : t.maximize}
              className="w-8 h-7 rounded-md flex items-center justify-center text-white/55 hover:text-white hover:bg-black/10 transition-colors"
            >
              {maximized ? <Copy className="w-3 h-3" strokeWidth={1.75} /> : <Square className="w-3 h-3" strokeWidth={1.75} />}
            </button>
            <button
              onClick={() => window.auraAPI?.close()}
              title={t.close}
              className="w-8 h-7 rounded-md flex items-center justify-center text-white/55 hover:bg-rose-500 hover:!text-white transition-colors"
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          </>
        )}
      </div>
    </header>
  );
};
