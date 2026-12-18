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
  <div className="flex items-center justify-between gap-4 py-3.5 border-b border-white/10 last:border-b-0">
    <div>
      <div className="text-sm text-white/95 font-medium">{title}</div>
      <div className="text-xs text-white/50 mt-0.5">{desc}</div>
    </div>
    <button
      type="button"
      onClick={() => onChange(!checked)}
      style={checked ? { background: palette.primary } : undefined}
      className={`relative w-11 h-6 rounded-full transition-colors shrink-0 ${
        checked ? '' : 'bg-black/25 border border-white/15'
      }`}
    >
      <span
        className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-5' : 'translate-x-0'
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
    <div className="h-full flex flex-col overflow-hidden">
      <div className="px-7 pt-6 pb-3 border-b border-white/10 shrink-0">
        <h1 className="font-display text-2xl font-semibold text-white">{t.settingsTitle}</h1>
        <div className="flex flex-wrap items-center gap-1.5 mt-4">
          {tabs.map((tb) => {
            const active = tab === tb.id;
            return (
              <button
                key={tb.id}
                onClick={() => setTab(tb.id)}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs transition ${
                  active
                    ? 'aura-accent-btn font-semibold'
                    : 'text-white/60 hover:text-white hover:bg-white/10'
                }`}
              >
                {tb.icon}
                {tb.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-7 py-6">
        <div className="max-w-3xl space-y-6">
          {/* 1. 常规、夜间/昼光模式 & 中英文语言 */}
          {tab === 'general' && (
            <div className="space-y-4">
              <div className="aura-card rounded-2xl p-5 space-y-4">
                <div>
                  <div className="text-sm font-semibold text-white">{t.themeTitle}</div>
                  <div className="text-xs text-white/50 mt-0.5">{t.themeDesc}</div>
                  <div className="grid grid-cols-2 gap-3 mt-3">
                    <button
                      onClick={() => onUpdateSettings({ theme: 'dark' })}
                      className={`flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-semibold transition ${
                        settings.theme === 'dark' ? 'aura-accent-btn' : 'aura-tinted-box text-white/80'
                      }`}
                    >
                      <Moon className="w-4 h-4" />
                      {t.themeDarkBtn}
                    </button>
                    <button
                      onClick={() => onUpdateSettings({ theme: 'light' })}
                      className={`flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-semibold transition ${
                        settings.theme === 'light' ? 'aura-accent-btn' : 'aura-tinted-box text-white/80'
                      }`}
                    >
                      <Sun className="w-4 h-4" />
                      {t.themeLightBtn}
                    </button>
                  </div>
                </div>

                <div className="pt-3 border-t border-white/10">
                  <div className="text-sm font-semibold text-white">{t.langTitle}</div>
                  <div className="text-xs text-white/50 mt-0.5">{t.langDesc}</div>
                  <div className="grid grid-cols-2 gap-3 mt-3">
                    <button
                      onClick={() => onUpdateSettings({ lang: 'zh' })}
                      className={`py-2.5 px-4 rounded-xl text-xs font-semibold transition ${
                        settings.lang === 'zh' ? 'aura-accent-btn' : 'aura-tinted-box text-white/80'
                      }`}
                    >
                      简体中文 (Chinese)
                    </button>
                    <button
                      onClick={() => onUpdateSettings({ lang: 'en' })}
                      className={`py-2.5 px-4 rounded-xl text-xs font-semibold transition ${
                        settings.lang === 'en' ? 'aura-accent-btn' : 'aura-tinted-box text-white/80'
                      }`}
                    >
                      English
                    </button>
                  </div>
                </div>
              </div>

              <div className="aura-card rounded-2xl px-5 py-2">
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

                <div className="flex items-center justify-between py-4">
                  <div>
                    <div className="text-sm text-white/95 font-medium">{t.clearCacheTitle}</div>
                    <div className="text-xs text-white/50 mt-0.5">{t.clearCacheDesc}</div>
                  </div>
                  <button
                    onClick={onClearCache}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/25 text-xs text-rose-300 transition"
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
            <div className="space-y-5">
              <div className="aura-card rounded-2xl px-5 py-2">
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
                  <div className="text-sm font-medium text-white">{t.prefQualityTitle}</div>
                  <div className="text-xs text-white/50 mt-0.5">{t.prefQualityDesc}</div>
                  <div className="grid grid-cols-3 gap-2.5 mt-3">
                    {([
                      { id: 'flac', name: t.qFlac, sub: 'FLAC' },
                      { id: '320', name: t.q320, sub: '320kbps' },
                      { id: '128', name: t.q128, sub: '128kbps' },
                    ] as { id: AudioQuality; name: string; sub: string }[]).map((q) => (
                      <button
                        key={q.id}
                        onClick={() => onUpdateSettings({ quality: q.id })}
                        className={`p-3 rounded-xl text-left transition ${
                          settings.quality === q.id
                            ? 'aura-accent-btn'
                            : 'aura-tinted-box text-white/75 hover:brightness-105'
                        }`}
                      >
                        <div className="text-xs font-semibold">{q.name}</div>
                        <div className="text-[11px] opacity-75 mt-0.5">{q.sub}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-white/10">
                  <div className="text-sm font-medium text-white">{t.outputDeviceTitle}</div>
                  <div className="text-xs text-white/50 mt-0.5">{t.outputDeviceDesc}</div>
                  <select
                    value={settings.outputDeviceId}
                    onChange={(e) => onUpdateSettings({ outputDeviceId: e.target.value })}
                    className="mt-2.5 w-full px-3.5 py-2.5 rounded-xl bg-black/35 border border-white/15 text-xs text-white focus:outline-none"
                  >
                    <option value="">{t.defaultDevice}</option>
                    {devices.map((d) => (
                      <option key={d.deviceId} value={d.deviceId} className="bg-[#12141c] !text-white">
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
                  <div className="text-sm font-semibold text-white">{t.eqTitle}</div>
                  <div className="text-xs text-white/50 mt-0.5">{t.eqDesc}</div>
                </div>
                <button
                  onClick={() => onUpdateSettings({ eq: { ...settings.eq, enabled: !settings.eq.enabled } })}
                  style={settings.eq.enabled ? { background: palette.primary } : undefined}
                  className={`relative w-11 h-6 rounded-full transition-colors ${
                    settings.eq.enabled ? '' : 'bg-black/25 border border-white/15'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                      settings.eq.enabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {Object.entries(EQ_PRESETS).map(([key, preset]) => (
                  <button
                    key={key}
                    onClick={() =>
                      onUpdateSettings({
                        eq: { enabled: true, preset: key, gains: [...preset.gains] },
                      })
                    }
                    className={`px-3 py-1.5 rounded-xl text-xs transition ${
                      settings.eq.preset === key && settings.eq.enabled
                        ? 'aura-accent-btn font-semibold'
                        : 'aura-tinted-box text-white/80 hover:brightness-105'
                    }`}
                  >
                    {eqPresetLabels[key] || preset.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-10 gap-2 pt-2">
                {EQ_FREQUENCIES.map((freq, idx) => {
                  const val = settings.eq.gains[idx] ?? 0;
                  return (
                    <div key={freq} className="flex flex-col items-center gap-2">
                      <span className="text-[10px] font-mono text-white/60 tabular-nums">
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
                      <span className="text-[10px] text-white/50 font-mono">{formatFreq(freq)}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 4. 歌词与光谱 */}
          {tab === 'visual' && (
            <div className="space-y-5">
              <div className="aura-card rounded-2xl px-5 py-2">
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
                    <span className="text-white/55 font-mono">{Math.round(settings.ambientIntensity * 100)}%</span>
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

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-white/10">
                  <div>
                    <div className="text-xs font-medium text-white/90 mb-2">{t.lyricSizeTitle}</div>
                    <div className="flex gap-2">
                      {(['sm', 'md', 'lg'] as const).map((sz) => (
                        <button
                          key={sz}
                          onClick={() => onUpdateSettings({ lyricFontSize: sz })}
                          className={`flex-1 py-2 rounded-xl text-xs transition ${
                            settings.lyricFontSize === sz
                              ? 'aura-accent-btn font-semibold'
                              : 'aura-tinted-box text-white/75'
                          }`}
                        >
                          {sz === 'sm' ? t.lyricSizeSm : sz === 'md' ? t.lyricSizeMd : t.lyricSizeLg}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-medium text-white/90 mb-2">{t.lyricAlignTitle}</div>
                    <div className="flex gap-2">
                      {(['left', 'center'] as const).map((al) => (
                        <button
                          key={al}
                          onClick={() => onUpdateSettings({ lyricAlign: al })}
                          className={`flex-1 py-2 rounded-xl text-xs transition ${
                            settings.lyricAlign === al
                              ? 'aura-accent-btn font-semibold'
                              : 'aura-tinted-box text-white/75'
                          }`}
                        >
                          {al === 'left' ? t.lyricAlignLeft : t.lyricAlignCenter}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-white/10">
                  <div className="text-xs font-medium text-white/90 mb-2">{t.defaultStageTitle}</div>
                  <div className="grid grid-cols-3 gap-2">
                    {([
                      { id: 'cover', name: t.stageCover },
                      { id: 'vinyl', name: t.stageVinyl },
                      { id: 'wave', name: t.stageWave },
                    ] as { id: StageMode; name: string }[]).map((st) => (
                      <button
                        key={st.id}
                        onClick={() => onUpdateSettings({ defaultStage: st.id })}
                        className={`py-2 rounded-xl text-xs transition ${
                          settings.defaultStage === st.id
                            ? 'aura-accent-btn font-semibold'
                            : 'aura-tinted-box text-white/75'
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
            <div className="aura-card rounded-2xl p-5 space-y-4">
              <ToggleRow
                title={t.hotkeysTitle}
                desc={t.hotkeysDesc}
                checked={settings.hotkeysEnabled}
                palette={palette}
                onChange={(v) => onUpdateSettings({ hotkeysEnabled: v })}
              />
              <div className="space-y-2 pt-1">
                {[
                  ['Space', t.hkPlay],
                  ['← / →', t.hkSeek],
                  ['F', t.hkFull],
                  ['Esc', t.hkEsc],
                  ['M', t.hkMute],
                ].map(([k, label]) => (
                  <div
                    key={k}
                    className="aura-tinted-box flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs"
                  >
                    <span className="text-white/85">{label}</span>
                    <kbd className="px-2.5 py-1 rounded-lg bg-black/20 border border-white/15 font-mono text-white">
                      {k}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 6. QQ 音乐 & 网易云账号中心 */}
          {tab === 'accounts' && (
            <div className="space-y-4">
              <div className="aura-card p-5 rounded-2xl space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-semibold text-emerald-300">{t.qqCardTitle}</div>
                    <div className="text-xs text-white/50 mt-0.5">{t.qqCardDesc}</div>
                  </div>
                  <button
                    onClick={() => handleTest('qqmusic')}
                    disabled={testing === 'qqmusic'}
                    className="aura-tinted-box px-3 py-1.5 rounded-xl text-xs text-white flex items-center gap-1.5"
                  >
                    {testing === 'qqmusic' && <Loader2 className="w-3 h-3 animate-spin" />}
                    {t.checkStatus}
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => startQr('qq')}
                    disabled={qrLoading}
                    className="aura-accent-btn flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    {t.qqScanBtn}
                  </button>
                  <button
                    onClick={() => startQr('wx')}
                    disabled={qrLoading}
                    className="aura-tinted-box flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs text-white"
                  >
                    <QrCode className="w-3.5 h-3.5" />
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
                      className="px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-xs text-rose-300 transition"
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
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-semibold text-rose-300">{t.ncmCardTitle}</div>
                    <div className="text-xs text-white/50 mt-0.5">{t.ncmCardDesc}</div>
                  </div>
                  <button
                    onClick={() => handleTest('netease')}
                    disabled={testing === 'netease'}
                    className="aura-tinted-box px-3 py-1.5 rounded-xl text-xs text-white flex items-center gap-1.5"
                  >
                    {testing === 'netease' && <Loader2 className="w-3 h-3 animate-spin" />}
                    {t.checkStatus}
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => startQr('netease')}
                    disabled={qrLoading}
                    className="aura-accent-btn flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold"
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
                      className="px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-xs text-rose-300 transition"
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
                <div className="aura-tinted-box flex flex-col items-center justify-center p-5 rounded-2xl gap-3">
                  {qrLoading ? (
                    <Loader2 className="w-8 h-8 animate-spin text-white/80" />
                  ) : qrImg ? (
                    <img src={qrImg} alt="QR Login" className="w-44 h-44 rounded-2xl bg-white p-2.5 shadow-2xl" />
                  ) : null}
                  <div className="flex items-center gap-2 text-xs text-white/85">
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
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-semibold text-pink-300">{t.appleCardTitle}</div>
                    <div className="text-xs text-white/50 mt-0.5">{t.appleCardDesc}</div>
                  </div>
                  <button
                    onClick={() => handleTest('apple')}
                    disabled={testing === 'apple'}
                    className="aura-tinted-box px-3 py-1.5 rounded-xl text-xs text-white flex items-center gap-1.5 shrink-0"
                  >
                    {testing === 'apple' && <Loader2 className="w-3 h-3 animate-spin" />}
                    {t.checkStatus}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-white/65">{t.appleRegionLabel}</span>
                  {(['HK', 'US', 'CN', 'JP'] as const).map((reg) => (
                    <button
                      key={reg}
                      onClick={() =>
                        onUpdateProviderConfig({
                          ...providerConfig,
                          apple: { ...providerConfig.apple, country: reg },
                        })
                      }
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                        providerConfig.apple.country === reg
                          ? 'aura-accent-btn'
                          : 'aura-tinted-box text-white/75'
                      }`}
                    >
                      {reg === 'HK' ? 'HK 港澳台' : reg === 'US' ? 'US 美区' : reg === 'CN' ? 'CN 国区' : 'JP 日区'}
                    </button>
                  ))}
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
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-semibold text-amber-300">{t.kuwoCardTitle}</div>
                    <div className="text-xs text-white/50 mt-0.5">{t.kuwoCardDesc}</div>
                  </div>
                  <button
                    onClick={() => handleTest('kuwo')}
                    disabled={testing === 'kuwo'}
                    className="aura-tinted-box px-3 py-1.5 rounded-xl text-xs text-white flex items-center gap-1.5 shrink-0"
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
                  className="w-full px-3 py-2 rounded-xl bg-black/25 border border-white/15 text-xs text-white focus:outline-none"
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
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-semibold text-sky-300">{t.kugouCardTitle}</div>
                    <div className="text-xs text-white/50 mt-0.5">{t.kugouCardDesc}</div>
                  </div>
                  <button
                    onClick={() => handleTest('kugou')}
                    disabled={testing === 'kugou'}
                    className="aura-tinted-box px-3 py-1.5 rounded-xl text-xs text-white flex items-center gap-1.5 shrink-0"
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
                  className="w-full px-3 py-2 rounded-xl bg-black/25 border border-white/15 text-xs text-white focus:outline-none"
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
                  className="w-full px-3 py-2 rounded-xl bg-black/25 border border-white/15 text-xs text-white focus:outline-none"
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
                  <div className="aura-card rounded-2xl p-6 flex flex-col sm:flex-row items-center gap-6">
                    <img
                      src="./icon.png"
                      alt="Aura Music"
                      className="w-24 h-24 rounded-[22px] shadow-2xl border border-white/20 shrink-0"
                    />
                    <div className="text-center sm:text-left space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
                        <h2 className="font-display text-2xl font-bold text-white tracking-wider">
                          AURA MUSIC
                        </h2>
                        <span className="aura-tinted-box px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold text-white">
                          v1.0.0
                        </span>
                      </div>
                      <p className="text-xs text-white/60">{t.aboutSubtitle}</p>
                      <div className="pt-2 flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
                        <button
                          onClick={() => window.auraAPI?.openExternal('https://github.com/yanggaofei75-cyber')}
                          className="aura-accent-btn flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold"
                        >
                          <Github className="w-3.5 h-3.5" />
                          {t.aboutOpenGithub}
                          <ExternalLink className="w-3 h-3 opacity-80" />
                        </button>
                        <button
                          onClick={() =>
                            window.auraAPI?.openExternal('https://github.com/yanggaofei75-cyber/aura-music')
                          }
                          className="aura-tinted-box flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium text-white hover:brightness-110 transition"
                        >
                          {t.aboutOpenRepo}
                          <ExternalLink className="w-3 h-3 opacity-75" />
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="aura-card rounded-2xl p-5 space-y-4 border border-amber-400/25 bg-amber-500/[0.06]">
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                      <div className="flex items-center gap-3.5 text-center sm:text-left">
                        <div className="w-11 h-11 rounded-xl bg-amber-400/20 border border-amber-300/30 flex items-center justify-center shrink-0">
                          <Coffee className="w-5 h-5 text-amber-300" />
                        </div>
                        <div>
                          <div className="text-sm font-semibold text-white">{t.aboutSponsorTitle}</div>
                          <div className="text-xs text-white/55 mt-0.5">{t.aboutSponsorDesc}</div>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4 pt-1">
                      <div className="aura-tinted-box rounded-2xl p-3 flex flex-col items-center gap-2">
                        <img
                          src="./sponsor-wechat.png"
                          alt="WeChat Pay"
                          className="w-40 h-52 object-cover rounded-xl shadow-lg bg-white"
                        />
                        <span className="text-xs font-semibold text-emerald-300">
                          {settings.lang === 'en' ? 'WeChat Pay' : '微信扫一扫赞赏'}
                        </span>
                      </div>
                      <div className="aura-tinted-box rounded-2xl p-3 flex flex-col items-center gap-2">
                        <img
                          src="./sponsor-alipay.jpg"
                          alt="Alipay"
                          className="w-40 h-52 object-cover rounded-xl shadow-lg bg-white"
                        />
                        <span className="text-xs font-semibold text-sky-300">
                          {settings.lang === 'en' ? 'Alipay' : '支付宝扫一扫赞赏'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="aura-card rounded-2xl p-5 space-y-3 text-xs">
                    <div className="flex items-center justify-between py-2 border-b border-white/10">
                      <span className="text-white/55">{t.aboutCreator}</span>
                      <span className="font-mono font-semibold text-white">yanggaofei75-cyber</span>
                    </div>
                    <div className="flex items-center justify-between py-2 border-b border-white/10">
                      <span className="text-white/55">{t.aboutRepo}</span>
                      <button
                        onClick={() =>
                          window.auraAPI?.openExternal('https://github.com/yanggaofei75-cyber/aura-music')
                        }
                        className="font-mono text-white/90 hover:underline"
                      >
                        github.com/yanggaofei75-cyber/aura-music
                      </button>
                    </div>
                    <div className="flex items-center justify-between py-2 border-b border-white/10">
                      <span className="text-white/55">{t.aboutLicense}</span>
                      <span className="font-mono text-white/85">MIT License</span>
                    </div>
                    <div className="pt-2">
                      <div className="text-white/55 mb-2">{t.aboutTech}</div>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          'Electron 33',
                          'React 18',
                          'TypeScript',
                          'Tailwind CSS',
                          'Web Audio 10-Band EQ',
                          'QRC / YRC Verbatim Lyrics',
                          '6-Source Engine',
                        ].map((tag) => (
                          <span
                            key={tag}
                            className="aura-tinted-box px-2.5 py-1 rounded-lg text-[11px] text-white/85"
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
