import React, { useEffect, useRef, useState } from 'react';
import { AppSettings, AudioQuality, Palette, ProviderConfig, StageMode } from '../types/music';
import { EQ_FREQUENCIES, EQ_PRESETS } from '../store/playerStore';
import { qqMusicProvider } from '../providers/qqMusicProvider';
import { neteaseProvider } from '../providers/neteaseProvider';
import { appleProvider } from '../providers/appleProvider';
import { kugouProvider } from '../providers/kugouProvider';
import { kuwoProvider } from '../providers/kuwoProvider';
import { getDict } from '../i18n/translations';
import {
  Power,
  Volume2,
  Sliders,
  Sparkles,
  Keyboard,
  Radio,
  QrCode,
  Loader2,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Trash2,
  Moon,
  Sun,
  Info,
  ExternalLink,
  Github,
  Coffee,
} from 'lucide-react';

export type SettingsTab = 'general' | 'audio' | 'eq' | 'visual' | 'hotkeys' | 'accounts' | 'about';

interface SettingsViewProps {
  initialTab?: SettingsTab;
  settings: AppSettings;
  providerConfig: ProviderConfig;
  palette: Palette;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onUpdateProviderConfig: (cfg: ProviderConfig) => void;
  onClearCache: () => void;
}

const ToggleRow: React.FC<{
  title: string;
  desc: string;
  checked: boolean;
  palette: Palette;
  onChange: (val: boolean) => void;
}> = ({ title, desc, checked, palette, onChange }) => (
  <div className="flex items-center justify-between gap-4 py-3.5 border-b border-white/[0.06] last:border-b-0">
    <div>
      <div className="text-[13px] text-white/95 font-medium">{title}</div>
      <div className="text-xs text-white/45 mt-0.5">{desc}</div>
    </div>
    <button
      type="button"
      onClick={() => onChange(!checked)}
      style={
        checked
          ? { background: palette.primary }
          : { background: 'var(--aura-input-bg)', borderColor: 'var(--aura-border-strong)' }
      }
      className={`aura-press relative w-10 h-[22px] rounded-full transition-colors shrink-0 ${
        checked ? '' : 'border'
      }`}
    >
      <span
        className={`absolute top-[2px] left-[2px] w-[18px] h-[18px] rounded-full bg-white shadow-sm transition-transform duration-200 ${
          checked ? 'translate-x-[18px]' : 'translate-x-0'
        }`}
      />
    </button>
  </div>
);

export const SettingsView: React.FC<SettingsViewProps> = ({
  initialTab = 'accounts',
  settings,
  providerConfig,
  palette,
  onUpdateSettings,
  onUpdateProviderConfig,
  onClearCache,
}) => {
  const t = getDict(settings.lang);
  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);

  const [qrTarget, setQrTarget] = useState<'qq' | 'wx' | 'netease' | null>(null);
  const [qrLoading, setQrLoading] = useState(false);
  const [qrImg, setQrImg] = useState<string | null>(null);
  const [qrTip, setQrTip] = useState('');
  const [testing, setTesting] = useState<'qqmusic' | 'netease' | 'apple' | 'kugou' | 'kuwo' | null>(null);
  const [statusMap, setStatusMap] = useState<Record<string, { ok: boolean; msg: string }>>({});
  const pollRef = useRef<number | null>(null);

  const tabs: { id: SettingsTab; label: string; icon: React.ReactNode }[] = [
    { id: 'general', label: t.tabGeneral, icon: <Power className="w-3.5 h-3.5" /> },
    { id: 'audio', label: t.tabAudio, icon: <Volume2 className="w-3.5 h-3.5" /> },
    { id: 'eq', label: t.tabEq, icon: <Sliders className="w-3.5 h-3.5" /> },
    { id: 'visual', label: t.tabVisual, icon: <Sparkles className="w-3.5 h-3.5" /> },
    { id: 'hotkeys', label: t.tabHotkeys, icon: <Keyboard className="w-3.5 h-3.5" /> },
    { id: 'accounts', label: t.tabAccounts, icon: <Radio className="w-3.5 h-3.5" /> },
    { id: 'about', label: t.tabAbout, icon: <Info className="w-3.5 h-3.5" /> },
  ];

  const eqPresetLabels: Record<string, string> = {
    flat: t.eqFlat,
    bass: t.eqBass,
    vocal: t.eqVocal,
    night: t.eqNight,
    electronic: t.eqElec,
    cinema: t.eqCinema,
  };

  const stopPoll = () => {
    if (pollRef.current !== null) {
      window.clearInterval(pollRef.current);
      pollRef.current = null;
    }
  };

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => () => stopPoll(), []);

  useEffect(() => {
    if (tab !== 'audio' || !navigator.mediaDevices?.enumerateDevices) return;
    navigator.mediaDevices
      .enumerateDevices()
      .then((list) => setDevices(list.filter((d) => d.kind === 'audiooutput')))
      .catch(() => {});
  }, [tab]);

  const startQr = async (target: 'qq' | 'wx' | 'netease') => {
    stopPoll();
    setQrTarget(target);
    setQrLoading(true);
    setQrImg(null);
    setQrTip(settings.lang === 'en' ? 'Generating QR code...' : '正在生成登录二维码...');

    try {
      if (target === 'netease') {
        const res = await window.auraAPI?.netease.qrCreate();
        if (!res?.ok || !res.qrimg || !res.key) {
          setQrTip(res?.message || 'Failed');
          setQrLoading(false);
          return;
        }
        setQrImg(res.qrimg);
        setQrTip(
          settings.lang === 'en'
            ? 'Scan with NetEase Cloud Music mobile app'
            : '请使用手机「网易云音乐」扫描二维码确认登录'
        );
        setQrLoading(false);

        const key = res.key;
        pollRef.current = window.setInterval(async () => {
          const chk = await window.auraAPI?.netease.qrCheck(key);
          if (!chk?.ok) return;
          if (chk.code === 803 && chk.cookie) {
            stopPoll();
            onUpdateProviderConfig({
              ...providerConfig,
              netease: { ...providerConfig.netease, cookie: chk.cookie },
            });
            setQrImg(null);
            setQrTarget(null);
            setQrTip('');
            setStatusMap((p) => ({
              ...p,
              netease: { ok: true, msg: 'NetEase Connected!' },
            }));
          } else if (chk.code === 800) {
            stopPoll();
            setQrTip(settings.lang === 'en' ? 'QR expired, please refresh' : '二维码已过期，请重新获取');
          } else if (chk.code === 802) {
            setQrTip(settings.lang === 'en' ? 'Scanned! Confirm on phone' : '已扫码，请在手机上确认登录');
          }
        }, 2000);
        return;
      }

      const res = await window.auraAPI?.qq.qrCreate(target);
      if (!res?.ok || !res.data?.qrimg) {
        setQrTip(res?.message || 'Failed');
        setQrLoading(false);
        return;
      }
      const d = res.data;
      setQrImg(d.qrimg);
      setQrTip(
        target === 'qq'
          ? settings.lang === 'en'
            ? 'Scan with Mobile QQ'
            : '请使用手机 QQ 扫描二维码登录'
          : settings.lang === 'en'
            ? 'Scan with WeChat'
            : '请使用手机微信扫描二维码登录'
      );
      setQrLoading(false);

      pollRef.current = window.setInterval(async () => {
        const chk = await window.auraAPI?.qq.qrCheck({
          type: target,
          qrsig: d.qrsig,
          ptqrtoken: d.ptqrtoken,
          uuid: d.uuid,
          guid: d.guid,
        });
        if (!chk?.ok || !chk.data) return;
        if (chk.data.code === 200 && chk.data.cookieStr) {
          stopPoll();
          onUpdateProviderConfig({
            ...providerConfig,
            qqmusic: { ...providerConfig.qqmusic, cookie: chk.data.cookieStr },
          });
          setQrImg(null);
          setQrTarget(null);
          setQrTip('');
          setStatusMap((p) => ({
            ...p,
            qqmusic: {
              ok: true,
              msg: `QQ Music Connected (${chk.data.uin || 'OK'})`,
            },
          }));
        } else if (chk.data.code === 800) {
          stopPoll();
          setQrTip(settings.lang === 'en' ? 'QR expired' : '二维码已过期，请重新获取');
        }
      }, 2000);
    } catch {
      setQrTip('QR Error');
      setQrLoading(false);
    }
  };

  const handleTest = async (target: 'qqmusic' | 'netease' | 'apple' | 'kugou' | 'kuwo') => {
    setTesting(target);
    try {
      const providerMap = {
        qqmusic: qqMusicProvider,
        netease: neteaseProvider,
        apple: appleProvider,
        kugou: kugouProvider,
        kuwo: kuwoProvider,
      };
      const res = await providerMap[target].testConnection(providerConfig);
      setStatusMap((p) => ({ ...p, [target]: { ok: res.ok, msg: res.message } }));
    } finally {
      setTesting(null);
    }
  };

  const formatFreq = (hz: number) => (hz >= 1000 ? `${hz / 1000}k` : `${hz}`);

  return (
    <div className="h-full flex flex-col overflow-hidden select-none">
      <div className="px-6 pt-5 pb-3.5 border-b border-white/[0.06] shrink-0">
        <h1 className="font-display text-[22px] font-semibold tracking-tight text-white">
          {t.settingsTitle}
        </h1>
        <div
          style={{ background: 'var(--aura-input-bg)', borderColor: 'var(--aura-border-base)' }}
          className="inline-flex flex-wrap items-center gap-0.5 p-0.5 rounded-xl border mt-3.5"
        >
          {tabs.map((tb) => {
            const active = tab === tb.id;
            return (
              <button
                key={tb.id}
                onClick={() => setTab(tb.id)}
                className={`aura-press flex items-center gap-1.5 px-3 py-1.5 rounded-[9px] text-xs ${
                  active
                    ? 'aura-seg-active font-medium text-white'
                    : 'text-white/55 hover:text-white'
                }`}
              >
                {tb.icon}
                {tb.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-5">
        <div className="max-w-3xl space-y-5">
          {/* 1. 常规与外观 */}
          {tab === 'general' && (
            <div className="space-y-4">
              <div className="aura-card rounded-2xl p-5 space-y-4">
                <div>
                  <div className="text-[13px] font-medium text-white">{t.themeTitle}</div>
                  <div className="text-xs text-white/45 mt-0.5">{t.themeDesc}</div>
                  <div
                    style={{ background: 'var(--aura-input-bg)', borderColor: 'var(--aura-border-base)' }}
                    className="grid grid-cols-2 gap-1 p-1 rounded-xl border mt-3"
                  >
                    <button
                      onClick={() => onUpdateSettings({ theme: 'dark' })}
                      className={`aura-press flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs ${
                        settings.theme === 'dark' ? 'aura-seg-active font-medium text-white' : 'text-white/55 hover:text-white'
                      }`}
                    >
                      <Moon className="w-3.5 h-3.5" />
                      {t.themeDarkBtn}
                    </button>
                    <button
                      onClick={() => onUpdateSettings({ theme: 'light' })}
                      className={`aura-press flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs ${
                        settings.theme === 'light' ? 'aura-seg-active font-medium text-white' : 'text-white/55 hover:text-white'
                      }`}
                    >
                      <Sun className="w-3.5 h-3.5" />
                      {t.themeLightBtn}
                    </button>
                  </div>
                </div>

                <div className="pt-3.5 border-t border-white/[0.06]">
                  <div className="text-[13px] font-medium text-white">{t.langTitle}</div>
                  <div className="text-xs text-white/45 mt-0.5">{t.langDesc}</div>
                  <div
                    style={{ background: 'var(--aura-input-bg)', borderColor: 'var(--aura-border-base)' }}
                    className="grid grid-cols-2 gap-1 p-1 rounded-xl border mt-3"
                  >
                    <button
                      onClick={() => onUpdateSettings({ lang: 'zh' })}
                      className={`aura-press py-2 px-3 rounded-lg text-xs ${
                        settings.lang === 'zh' ? 'aura-seg-active font-medium text-white' : 'text-white/55 hover:text-white'
                      }`}
                    >
                      简体中文
                    </button>
                    <button
                      onClick={() => onUpdateSettings({ lang: 'en' })}
                      className={`aura-press py-2 px-3 rounded-lg text-xs ${
                        settings.lang === 'en' ? 'aura-seg-active font-medium text-white' : 'text-white/55 hover:text-white'
                      }`}
                    >
                      English
                    </button>
                  </div>
                </div>
              </div>

              <div className="aura-card rounded-2xl px-5 py-1.5">
                <ToggleRow
                  title={t.autoLaunchTitle}
                  desc={t.autoLaunchDesc}
                  checked={settings.autoLaunch}
                  palette={palette}
                  onChange={(v) => {
                    window.auraAPI?.setAutoLaunch(v);
                    onUpdateSettings({ autoLaunch: v });
                  }}
                />
                <ToggleRow
                  title={t.preventSleepTitle}
                  desc={t.preventSleepDesc}
                  checked={settings.preventSleep}
                  palette={palette}
                  onChange={(v) => {
                    window.auraAPI?.setPreventSleep(v);
                    onUpdateSettings({ preventSleep: v });
                  }}
                />
                <ToggleRow
                  title={t.autoResumeTitle}
                  desc={t.autoResumeDesc}
                  checked={settings.autoResume}
                  palette={palette}
                  onChange={(v) => onUpdateSettings({ autoResume: v })}
                />

                <div className="flex items-center justify-between py-3.5">
                  <div>
                    <div className="text-[13px] text-white/95 font-medium">{t.clearCacheTitle}</div>
                    <div className="text-xs text-white/45 mt-0.5">{t.clearCacheDesc}</div>
                  </div>
                  <button
                    onClick={onClearCache}
                    className="aura-press flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 text-xs font-medium text-rose-300"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {t.clearCacheBtn}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 2. 播放与音频 */}
          {tab === 'audio' && (
            <div className="space-y-4">
              <div className="aura-card rounded-2xl px-5 py-1.5">
                <ToggleRow
                  title={t.fadeTitle}
                  desc={t.fadeDesc}
                  checked={settings.fadeEnabled}
                  palette={palette}
                  onChange={(v) => onUpdateSettings({ fadeEnabled: v })}
                />
                <ToggleRow
                  title={t.replayGainTitle}
                  desc={t.replayGainDesc}
                  checked={settings.replayGain}
                  palette={palette}
                  onChange={(v) => onUpdateSettings({ replayGain: v })}
                />
              </div>

              <div className="aura-card rounded-2xl p-5 space-y-4">
                <div>
                  <div className="text-[13px] font-medium text-white">{t.prefQualityTitle}</div>
                  <div className="text-xs text-white/45 mt-0.5">{t.prefQualityDesc}</div>
                  <div className="grid grid-cols-3 gap-2 mt-3">
                    {([
                      { id: 'flac', name: t.qFlac, sub: 'FLAC' },
                      { id: '320', name: t.q320, sub: '320kbps' },
                      { id: '128', name: t.q128, sub: '128kbps' },
                    ] as { id: AudioQuality; name: string; sub: string }[]).map((q) => {
                      const active = settings.quality === q.id;
                      return (
                        <button
                          key={q.id}
                          onClick={() => onUpdateSettings({ quality: q.id })}
                          style={active ? { borderColor: palette.primary } : undefined}
                          className={`aura-press p-3 rounded-xl text-left border transition-colors ${
                            active
                              ? 'aura-nav-active text-white'
                              : 'border-white/[0.07] bg-white/[0.02] text-white/65 hover:text-white hover:bg-white/[0.04]'
                          }`}
                        >
                          <div className="text-xs font-medium">{q.name}</div>
                          <div className="text-[11px] text-white/45 mt-0.5 tabular-nums">{q.sub}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-3.5 border-t border-white/[0.06]">
                  <div className="text-[13px] font-medium text-white">{t.outputDeviceTitle}</div>
                  <div className="text-xs text-white/45 mt-0.5">{t.outputDeviceDesc}</div>
                  <select
                    value={settings.outputDeviceId}
                    onChange={(e) => onUpdateSettings({ outputDeviceId: e.target.value })}
                    style={{ background: 'var(--aura-input-bg)', borderColor: 'var(--aura-border-base)' }}
                    className="mt-2.5 w-full px-3 py-2 rounded-xl border text-xs text-white focus:outline-none"
                  >
                    <option value="">{t.defaultDevice}</option>
                    {devices.map((d) => (
                      <option key={d.deviceId} value={d.deviceId} className="bg-[#141418] !text-white">
                        {d.label || `Device (${d.deviceId.slice(0, 8)})`}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* 3. 10 段均衡器 EQ */}
          {tab === 'eq' && (
            <div className="aura-card rounded-2xl p-5 space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[13px] font-medium text-white">{t.eqTitle}</div>
                  <div className="text-xs text-white/45 mt-0.5">{t.eqDesc}</div>
                </div>
                <button
                  onClick={() => onUpdateSettings({ eq: { ...settings.eq, enabled: !settings.eq.enabled } })}
                  style={
                    settings.eq.enabled
                      ? { background: palette.primary }
                      : { background: 'var(--aura-input-bg)', borderColor: 'var(--aura-border-strong)' }
                  }
                  className={`aura-press relative w-10 h-[22px] rounded-full transition-colors ${
                    settings.eq.enabled ? '' : 'border'
                  }`}
                >
                  <span
                    className={`absolute top-[2px] left-[2px] w-[18px] h-[18px] rounded-full bg-white shadow-sm transition-transform duration-200 ${
                      settings.eq.enabled ? 'translate-x-[18px]' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div
                style={{ background: 'var(--aura-input-bg)', borderColor: 'var(--aura-border-base)' }}
                className="inline-flex flex-wrap gap-0.5 p-0.5 rounded-xl border"
              >
                {Object.entries(EQ_PRESETS).map(([key, preset]) => {
                  const active = settings.eq.preset === key && settings.eq.enabled;
                  return (
                    <button
                      key={key}
                      onClick={() =>
                        onUpdateSettings({
                          eq: { enabled: true, preset: key, gains: [...preset.gains] },
                        })
                      }
                      className={`aura-press px-3 py-1.5 rounded-[9px] text-xs ${
                        active ? 'aura-seg-active font-medium text-white' : 'text-white/55 hover:text-white'
                      }`}
                    >
                      {eqPresetLabels[key] || preset.label}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-10 gap-2 pt-2">
                {EQ_FREQUENCIES.map((freq, idx) => {
                  const val = settings.eq.gains[idx] ?? 0;
                  return (
                    <div key={freq} className="flex flex-col items-center gap-2">
                      <span className="text-[10px] font-mono text-white/55 tabular-nums">
                        {val > 0 ? `+${val}` : val}
                      </span>
                      <div className="h-36 flex items-center justify-center">
                        <input
                          type="range"
                          min={-12}
                          max={12}
                          step={1}
                          value={val}
                          onChange={(e) => {
                            const next = [...settings.eq.gains];
                            next[idx] = Number(e.target.value);
                            onUpdateSettings({
                              eq: { enabled: true, preset: 'custom', gains: next },
                            });
                          }}
                          style={{ writingMode: 'vertical-lr' as any, direction: 'rtl', accentColor: palette.primary }}
                          className="h-32 cursor-pointer"
                        />
                      </div>
                      <span className="text-[10px] text-white/45 font-mono tabular-nums">{formatFreq(freq)}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 4. 歌词与外观 */}
          {tab === 'visual' && (
            <div className="space-y-4">
              <div className="aura-card rounded-2xl px-5 py-1.5">
                <ToggleRow
                  title={t.ambientTitle}
                  desc={t.ambientDesc}
                  checked={settings.ambientChrome}
                  palette={palette}
                  onChange={(v) => onUpdateSettings({ ambientChrome: v })}
                />
              </div>

              <div className="aura-card rounded-2xl p-5 space-y-5">
                <div>
                  <div className="flex justify-between text-xs mb-2">
                    <span className="text-white/95 font-medium">{t.ambientStrength}</span>
                    <span className="text-white/45 font-mono tabular-nums">
                      {Math.round(settings.ambientIntensity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.25}
                    max={1}
                    step={0.05}
                    value={settings.ambientIntensity}
                    onChange={(e) => onUpdateSettings({ ambientIntensity: parseFloat(e.target.value) })}
                    style={{ accentColor: palette.primary }}
                    className="w-full cursor-pointer"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-white/[0.06]">
                  <div>
                    <div className="text-xs font-medium text-white/85 mb-2">{t.lyricSizeTitle}</div>
                    <div
                      style={{ background: 'var(--aura-input-bg)', borderColor: 'var(--aura-border-base)' }}
                      className="flex gap-0.5 p-0.5 rounded-xl border"
                    >
                      {(['sm', 'md', 'lg'] as const).map((sz) => (
                        <button
                          key={sz}
                          onClick={() => onUpdateSettings({ lyricFontSize: sz })}
                          className={`aura-press flex-1 py-1.5 rounded-[9px] text-xs ${
                            settings.lyricFontSize === sz
                              ? 'aura-seg-active font-medium text-white'
                              : 'text-white/55 hover:text-white'
                          }`}
                        >
                          {sz === 'sm' ? t.lyricSizeSm : sz === 'md' ? t.lyricSizeMd : t.lyricSizeLg}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-medium text-white/85 mb-2">{t.lyricAlignTitle}</div>
                    <div
                      style={{ background: 'var(--aura-input-bg)', borderColor: 'var(--aura-border-base)' }}
                      className="flex gap-0.5 p-0.5 rounded-xl border"
                    >
                      {(['left', 'center'] as const).map((al) => (
                        <button
                          key={al}
                          onClick={() => onUpdateSettings({ lyricAlign: al })}
                          className={`aura-press flex-1 py-1.5 rounded-[9px] text-xs ${
                            settings.lyricAlign === al
                              ? 'aura-seg-active font-medium text-white'
                              : 'text-white/55 hover:text-white'
                          }`}
                        >
                          {al === 'left' ? t.lyricAlignLeft : t.lyricAlignCenter}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-white/[0.06]">
                  <div className="text-xs font-medium text-white/85 mb-2">{t.defaultStageTitle}</div>
                  <div
                    style={{ background: 'var(--aura-input-bg)', borderColor: 'var(--aura-border-base)' }}
                    className="grid grid-cols-3 gap-0.5 p-0.5 rounded-xl border"
                  >
                    {([
                      { id: 'cover', name: t.stageCover },
                      { id: 'vinyl', name: t.stageVinyl },
                      { id: 'wave', name: t.stageWave },
                    ] as { id: StageMode; name: string }[]).map((st) => (
                      <button
                        key={st.id}
                        onClick={() => onUpdateSettings({ defaultStage: st.id })}
                        className={`aura-press py-1.5 rounded-[9px] text-xs ${
                          settings.defaultStage === st.id
                            ? 'aura-seg-active font-medium text-white'
                            : 'text-white/55 hover:text-white'
                        }`}
                      >
                        {st.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 5. 快捷键 */}
          {tab === 'hotkeys' && (
            <div className="aura-card rounded-2xl p-5 space-y-3">
              <ToggleRow
                title={t.hotkeysTitle}
                desc={t.hotkeysDesc}
                checked={settings.hotkeysEnabled}
                palette={palette}
                onChange={(v) => onUpdateSettings({ hotkeysEnabled: v })}
              />
              <div className="divide-y divide-white/[0.06]">
                {[
                  ['Space', t.hkPlay],
                  ['← / →', t.hkSeek],
                  ['F', t.hkFull],
                  ['Esc', t.hkEsc],
                  ['M', t.hkMute],
                ].map(([k, label]) => (
                  <div
                    key={k}
                    className="flex items-center justify-between py-2.5 text-xs"
                  >
                    <span className="text-white/75">{label}</span>
                    <kbd
                      style={{ background: 'var(--aura-input-bg)', borderColor: 'var(--aura-border-base)' }}
                      className="px-2 py-0.5 rounded-md border font-mono text-[11px] text-white/85"
                    >
                      {k}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 6. 多平台音源账号 */}
          {tab === 'accounts' && (
            <div className="space-y-3.5">
              <div className="aura-card p-5 rounded-2xl space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[13.5px] font-semibold text-white">{t.qqCardTitle}</div>
                    <div className="text-xs text-white/45 mt-0.5">{t.qqCardDesc}</div>
                  </div>
                  <button
                    onClick={() => handleTest('qqmusic')}
                    disabled={testing === 'qqmusic'}
                    className="aura-card aura-press px-3 py-1.5 rounded-lg text-xs text-white/80 hover:text-white flex items-center gap-1.5 shrink-0"
                  >
                    {testing === 'qqmusic' && <Loader2 className="w-3 h-3 animate-spin" />}
                    {t.checkStatus}
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => startQr('qq')}
                    disabled={qrLoading}
                    className="aura-accent-btn aura-press flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    {t.qqScanBtn}
                  </button>
                  <button
                    onClick={() => startQr('wx')}
                    disabled={qrLoading}
                    className="aura-card aura-press flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs text-white/85 hover:text-white"
                  >
                    <QrCode className="w-3.5 h-3.5 text-white/55" />
                    {t.wxScanBtn}
                  </button>
                  {providerConfig.qqmusic.cookie && (
                    <button
                      onClick={() =>
                        onUpdateProviderConfig({
                          ...providerConfig,
                          qqmusic: { ...providerConfig.qqmusic, cookie: '' },
                        })
                      }
                      className="aura-press px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 text-xs text-rose-300"
                    >
                      {t.logoutBtn}
                    </button>
                  )}
                </div>

                {statusMap.qqmusic && (
                  <div
                    className={`flex items-center gap-1.5 text-xs ${
                      statusMap.qqmusic.ok ? 'text-emerald-300' : 'text-amber-300'
                    }`}
                  >
                    {statusMap.qqmusic.ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
                    <span>{statusMap.qqmusic.msg}</span>
                  </div>
                )}
              </div>

              <div className="aura-card p-5 rounded-2xl space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[13.5px] font-semibold text-white">{t.ncmCardTitle}</div>
                    <div className="text-xs text-white/45 mt-0.5">{t.ncmCardDesc}</div>
                  </div>
                  <button
                    onClick={() => handleTest('netease')}
                    disabled={testing === 'netease'}
                    className="aura-card aura-press px-3 py-1.5 rounded-lg text-xs text-white/80 hover:text-white flex items-center gap-1.5 shrink-0"
                  >
                    {testing === 'netease' && <Loader2 className="w-3 h-3 animate-spin" />}
                    {t.checkStatus}
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => startQr('netease')}
                    disabled={qrLoading}
                    className="aura-accent-btn aura-press flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    {t.ncmScanBtn}
                  </button>
                  {providerConfig.netease.cookie && (
                    <button
                      onClick={() =>
                        onUpdateProviderConfig({
                          ...providerConfig,
                          netease: { ...providerConfig.netease, cookie: '' },
                        })
                      }
                      className="aura-press px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 text-xs text-rose-300"
                    >
                      {t.logoutBtn}
                    </button>
                  )}
                </div>

                {statusMap.netease && (
                  <div
                    className={`flex items-center gap-1.5 text-xs ${
                      statusMap.netease.ok ? 'text-emerald-300' : 'text-amber-300'
                    }`}
                  >
                    {statusMap.netease.ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
                    <span>{statusMap.netease.msg}</span>
                  </div>
                )}
              </div>

              {(qrLoading || qrImg || qrTip) && (
                <div className="aura-card flex flex-col items-center justify-center p-5 rounded-2xl gap-3">
                  {qrLoading ? (
                    <Loader2 className="w-7 h-7 animate-spin text-white/70" />
                  ) : qrImg ? (
                    <img src={qrImg} alt="QR Login" className="w-40 h-40 rounded-xl bg-white p-2 shadow-lg" />
                  ) : null}
                  <div className="flex items-center gap-2 text-xs text-white/75">
                    <span>{qrTip}</span>
                    {qrImg && qrTarget && (
                      <button onClick={() => startQr(qrTarget)} className="text-white hover:opacity-80">
                        <RefreshCw className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Apple Music */}
              <div className="aura-card p-5 rounded-2xl space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[13.5px] font-semibold text-white">{t.appleCardTitle}</div>
                    <div className="text-xs text-white/45 mt-0.5">{t.appleCardDesc}</div>
                  </div>
                  <button
                    onClick={() => handleTest('apple')}
                    disabled={testing === 'apple'}
                    className="aura-card aura-press px-3 py-1.5 rounded-lg text-xs text-white/80 hover:text-white flex items-center gap-1.5 shrink-0"
                  >
                    {testing === 'apple' && <Loader2 className="w-3 h-3 animate-spin" />}
                    {t.checkStatus}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-xs text-white/50">{t.appleRegionLabel}</span>
                  <div
                    style={{ background: 'var(--aura-input-bg)', borderColor: 'var(--aura-border-base)' }}
                    className="inline-flex items-center gap-0.5 p-0.5 rounded-lg border"
                  >
                    {(['HK', 'US', 'CN', 'JP'] as const).map((reg) => (
                      <button
                        key={reg}
                        onClick={() =>
                          onUpdateProviderConfig({
                            ...providerConfig,
                            apple: { ...providerConfig.apple, country: reg },
                          })
                        }
                        className={`aura-press px-2.5 py-1 rounded-[6px] text-xs ${
                          providerConfig.apple.country === reg
                            ? 'aura-seg-active font-medium text-white'
                            : 'text-white/55 hover:text-white'
                        }`}
                      >
                        {reg === 'HK' ? 'HK 港澳台' : reg === 'US' ? 'US 美区' : reg === 'CN' ? 'CN 国区' : 'JP 日区'}
                      </button>
                    ))}
                  </div>
                </div>

                {statusMap.apple && (
                  <div
                    className={`flex items-center gap-1.5 text-xs ${
                      statusMap.apple.ok ? 'text-emerald-300' : 'text-amber-300'
                    }`}
                  >
                    {statusMap.apple.ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
                    <span>{statusMap.apple.msg}</span>
                  </div>
                )}
              </div>

              {/* 酷我音乐 */}
              <div className="aura-card p-5 rounded-2xl space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[13.5px] font-semibold text-white">{t.kuwoCardTitle}</div>
                    <div className="text-xs text-white/45 mt-0.5">{t.kuwoCardDesc}</div>
                  </div>
                  <button
                    onClick={() => handleTest('kuwo')}
                    disabled={testing === 'kuwo'}
                    className="aura-card aura-press px-3 py-1.5 rounded-lg text-xs text-white/80 hover:text-white flex items-center gap-1.5 shrink-0"
                  >
                    {testing === 'kuwo' && <Loader2 className="w-3 h-3 animate-spin" />}
                    {t.checkStatus}
                  </button>
                </div>

                <input
                  type="password"
                  value={providerConfig.kuwo.cookie}
                  onChange={(e) =>
                    onUpdateProviderConfig({
                      ...providerConfig,
                      kuwo: { ...providerConfig.kuwo, cookie: e.target.value },
                    })
                  }
                  placeholder={t.kuwoCookiePh}
                  style={{ background: 'var(--aura-input-bg)', borderColor: 'var(--aura-border-base)' }}
                  className="w-full px-3 py-2 rounded-xl border text-xs text-white placeholder:text-white/35 focus:outline-none"
                />

                {statusMap.kuwo && (
                  <div
                    className={`flex items-center gap-1.5 text-xs ${
                      statusMap.kuwo.ok ? 'text-emerald-300' : 'text-amber-300'
                    }`}
                  >
                    {statusMap.kuwo.ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
                    <span>{statusMap.kuwo.msg}</span>
                  </div>
                )}
              </div>

              {/* 酷狗音乐 */}
              <div className="aura-card p-5 rounded-2xl space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[13.5px] font-semibold text-white">{t.kugouCardTitle}</div>
                    <div className="text-xs text-white/45 mt-0.5">{t.kugouCardDesc}</div>
                  </div>
                  <button
                    onClick={() => handleTest('kugou')}
                    disabled={testing === 'kugou'}
                    className="aura-card aura-press px-3 py-1.5 rounded-lg text-xs text-white/80 hover:text-white flex items-center gap-1.5 shrink-0"
                  >
                    {testing === 'kugou' && <Loader2 className="w-3 h-3 animate-spin" />}
                    {t.checkStatus}
                  </button>
                </div>

                <input
                  value={providerConfig.kugou.apiBaseUrl}
                  onChange={(e) =>
                    onUpdateProviderConfig({
                      ...providerConfig,
                      kugou: { ...providerConfig.kugou, apiBaseUrl: e.target.value },
                    })
                  }
                  placeholder={t.kugouApiPh}
                  style={{ background: 'var(--aura-input-bg)', borderColor: 'var(--aura-border-base)' }}
                  className="w-full px-3 py-2 rounded-xl border text-xs text-white placeholder:text-white/35 focus:outline-none"
                />
                <input
                  type="password"
                  value={providerConfig.kugou.cookie}
                  onChange={(e) =>
                    onUpdateProviderConfig({
                      ...providerConfig,
                      kugou: { ...providerConfig.kugou, cookie: e.target.value },
                    })
                  }
                  placeholder={t.kugouCookiePh}
                  style={{ background: 'var(--aura-input-bg)', borderColor: 'var(--aura-border-base)' }}
                  className="w-full px-3 py-2 rounded-xl border text-xs text-white placeholder:text-white/35 focus:outline-none"
                />

                {statusMap.kugou && (
                  <div
                    className={`flex items-center gap-1.5 text-xs ${
                      statusMap.kugou.ok ? 'text-emerald-300' : 'text-amber-300'
                    }`}
                  >
                    {statusMap.kugou.ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
                    <span>{statusMap.kugou.msg}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 7. 关于与作者署名 */}
          {tab === 'about' && (
            <div className="space-y-4">
              <div className="aura-card rounded-2xl p-6 flex flex-col sm:flex-row items-center gap-5">
                <img
                  src="./icon.png"
                  alt="Aura Music"
                  className="w-20 h-20 rounded-2xl shadow-md ring-1 ring-white/10 shrink-0"
                />
                <div className="text-center sm:text-left space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                    <h2 className="font-display text-xl font-semibold text-white tracking-tight">
                      Aura Music
                    </h2>
                    <span
                      style={{ background: 'var(--aura-input-bg)', borderColor: 'var(--aura-border-base)' }}
                      className="px-2 py-0.5 rounded-md border text-[11px] font-mono text-white/65"
                    >
                      v1.1.0
                    </span>
                  </div>
                  <p className="text-xs text-white/50">{t.aboutSubtitle}</p>
                  <div className="pt-2 flex flex-wrap items-center justify-center sm:justify-start gap-2">
                    <button
                      onClick={() => window.auraAPI?.openExternal('https://github.com/yanggaofei75-cyber')}
                      className="aura-accent-btn aura-press flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium"
                    >
                      <Github className="w-3.5 h-3.5" />
                      {t.aboutOpenGithub}
                      <ExternalLink className="w-3 h-3 opacity-80" />
                    </button>
                    <button
                      onClick={() =>
                        window.auraAPI?.openExternal('https://github.com/yanggaofei75-cyber/aura-music')
                      }
                      className="aura-card aura-press flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium text-white/85 hover:text-white"
                    >
                      {t.aboutOpenRepo}
                      <ExternalLink className="w-3 h-3 opacity-65" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="aura-card rounded-2xl p-5 space-y-4">
                <div className="flex items-center gap-3">
                  <div
                    style={{ background: 'var(--aura-input-bg)', borderColor: 'var(--aura-border-base)' }}
                    className="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0"
                  >
                    <Coffee className="w-4 h-4 text-white/75" />
                  </div>
                  <div>
                    <div className="text-[13.5px] font-semibold text-white">{t.aboutSponsorTitle}</div>
                    <div className="text-xs text-white/45 mt-0.5">{t.aboutSponsorDesc}</div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 pt-1">
                  <div
                    style={{ background: 'var(--aura-input-bg)', borderColor: 'var(--aura-border-base)' }}
                    className="rounded-xl border p-3.5 flex flex-col items-center gap-2.5"
                  >
                    <img
                      src="./sponsor-wechat.png"
                      alt="WeChat Pay"
                      className="w-40 h-52 object-cover rounded-xl shadow-sm bg-white"
                    />
                    <span className="text-xs font-medium text-white/70">
                      {settings.lang === 'en' ? 'WeChat Pay' : '微信赞赏'}
                    </span>
                  </div>
                  <div
                    style={{ background: 'var(--aura-input-bg)', borderColor: 'var(--aura-border-base)' }}
                    className="rounded-xl border p-3.5 flex flex-col items-center gap-2.5"
                  >
                    <img
                      src="./sponsor-alipay.jpg"
                      alt="Alipay"
                      className="w-40 h-52 object-cover rounded-xl shadow-sm bg-white"
                    />
                    <span className="text-xs font-medium text-white/70">
                      {settings.lang === 'en' ? 'Alipay' : '支付宝赞赏'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="aura-card rounded-2xl px-5 py-2 text-xs divide-y divide-white/[0.06]">
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-white/45">{t.aboutCreator}</span>
                  <span className="font-mono text-white/90">yanggaofei75-cyber</span>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-white/45">{t.aboutRepo}</span>
                  <button
                    onClick={() =>
                      window.auraAPI?.openExternal('https://github.com/yanggaofei75-cyber/aura-music')
                    }
                    className="font-mono text-white/85 hover:underline"
                  >
                    github.com/yanggaofei75-cyber/aura-music
                  </button>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-white/45">{t.aboutLicense}</span>
                  <span className="font-mono text-white/80">MIT License</span>
                </div>
                <div className="py-3">
                  <div className="text-white/45 mb-2">{t.aboutTech}</div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      'Electron 33',
                      'React 18',
                      'TypeScript',
                      'Tailwind CSS',
                      'Web Audio 10-Band EQ',
                      'QRC / YRC Lyrics',
                      '6-Source Engine',
                    ].map((tag) => (
                      <span
                        key={tag}
                        style={{ background: 'var(--aura-input-bg)', borderColor: 'var(--aura-border-base)' }}
                        className="px-2 py-0.5 rounded-md border text-[11px] text-white/65"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
