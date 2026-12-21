import { app, BrowserWindow, ipcMain, dialog, protocol, net, powerSaveBlocker, nativeImage, shell } from 'electron';
import * as path from 'path';
import * as fs from 'fs';
import { pathToFileURL } from 'url';
import { parseBuffer } from 'music-metadata';
import * as qqmusic from 'qqmusic-api-enhanced';

// QQ 音乐包零外部依赖极轻量，静态打包兼容 ESM；网易云包体较大保持按需懒加载确保窗口秒开
function getQQMusic() {
  return qqmusic;
}

let _neteaseApi: any = null;
function getNeteaseApi() {
  if (!_neteaseApi) {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    _neteaseApi = require('@neteasecloudmusicapienhanced/api');
  }
  return _neteaseApi;
}

const AUDIO_EXTENSIONS = new Set(['.mp3', '.flac', '.wav', '.m4a', '.ogg', '.aac', '.opus', '.wma']);

let mainWindow: BrowserWindow | null = null;
let sleepBlockerId: number | null = null;

// 用 BGRA 位图直接绘制高清 32x32 纯白透明底任务栏媒体按钮图标（零外部图片依赖）
function createMediaIcon(kind: 'prev' | 'next' | 'play' | 'pause') {
  const size = 32;
  const buf = Buffer.alloc(size * size * 4, 0);
  const setPx = (x: number, y: number, alpha = 255) => {
    if (x < 0 || x >= size || y < 0 || y >= size) return;
    const i = (y * size + x) * 4;
    buf[i] = 255;     // B
    buf[i + 1] = 255; // G
    buf[i + 2] = 255; // R
    buf[i + 3] = alpha;
  };
  const fillRect = (x0: number, y0: number, w: number, h: number) => {
    for (let y = y0; y < y0 + h; y++) {
      for (let x = x0; x < x0 + w; x++) setPx(x, y);
    }
  };
  const fillTriRight = (x0: number, yMid: number, width: number, halfH: number) => {
    for (let dx = 0; dx < width; dx++) {
      const h = Math.round(((width - dx) / width) * halfH);
      for (let y = yMid - h; y <= yMid + h; y++) setPx(x0 + dx, y);
    }
  };
  const fillTriLeft = (xRight: number, yMid: number, width: number, halfH: number) => {
    for (let dx = 0; dx < width; dx++) {
      const h = Math.round(((width - dx) / width) * halfH);
      for (let y = yMid - h; y <= yMid + h; y++) setPx(xRight - dx, y);
    }
  };

  if (kind === 'play') {
    fillTriRight(10, 16, 15, 10);
  } else if (kind === 'pause') {
    fillRect(9, 7, 5, 18);
    fillRect(18, 7, 5, 18);
  } else if (kind === 'prev') {
    fillRect(8, 8, 3, 16);
    fillTriLeft(23, 16, 11, 8);
  } else if (kind === 'next') {
    fillTriRight(9, 16, 11, 8);
    fillRect(21, 8, 3, 16);
  }
  return nativeImage.createFromBitmap(buf, { width: size, height: size });
}

let thumbarIcons: {
  prev: Electron.NativeImage;
  next: Electron.NativeImage;
  play: Electron.NativeImage;
  pause: Electron.NativeImage;
} | null = null;

function updateThumbar(isPlaying: boolean) {
  if (!mainWindow || process.platform !== 'win32') return;
  if (!thumbarIcons) {
    thumbarIcons = {
      prev: createMediaIcon('prev'),
      next: createMediaIcon('next'),
      play: createMediaIcon('play'),
      pause: createMediaIcon('pause'),
    };
  }
  mainWindow.setThumbarButtons([
    {
      tooltip: '上一首',
      icon: thumbarIcons.prev,
      click: () => mainWindow?.webContents.send('media:control', 'prev'),
    },
    {
      tooltip: isPlaying ? '暂停' : '播放',
      icon: isPlaying ? thumbarIcons.pause : thumbarIcons.play,
      click: () => mainWindow?.webContents.send('media:control', 'toggle'),
    },
    {
      tooltip: '下一首',
      icon: thumbarIcons.next,
      click: () => mainWindow?.webContents.send('media:control', 'next'),
    },
  ]);
}

// 注册自定义 aura-media:// 协议，安全流式加载本地音频文件（支持 Range 拖动进度）
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'aura-media',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true,
      bypassCSP: true,
    },
  },
]);

function createWindow() {
  const isMac = process.platform === 'darwin';
  mainWindow = new BrowserWindow({
    width: 1240,
    height: 800,
    minWidth: 960,
    minHeight: 640,
    frame: isMac,
    titleBarStyle: isMac ? 'hiddenInset' : 'hidden',
    ...(isMac ? { trafficLightPosition: { x: 14, y: 14 } } : {}),
    ...(!isMac ? { icon: path.join(__dirname, '..', 'build', 'icon.ico') } : {}),
    backgroundColor: '#0a0a0c',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
    updateThumbar(false);
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.on('maximize', () => {
    mainWindow?.webContents.send('window:maximized-changed', true);
  });
  mainWindow.on('unmaximize', () => {
    mainWindow?.webContents.send('window:maximized-changed', false);
  });
  mainWindow.on('enter-full-screen', () => {
    mainWindow?.webContents.send('window:fullscreen-changed', true);
  });
  mainWindow.on('leave-full-screen', () => {
    mainWindow?.webContents.send('window:fullscreen-changed', false);
  });
}

// 递归收集目录内的音频文件
function collectAudioFiles(dir: string, acc: string[] = []): string[] {
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return acc;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectAudioFiles(full, acc);
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (AUDIO_EXTENSIONS.has(ext)) {
        acc.push(full);
      }
    }
  }
  return acc;
}

// 解析单首本地音频的标签、内嵌封面与同名 .lrc 歌词
async function parseLocalTrack(filePath: string) {
  const baseName = path.basename(filePath, path.extname(filePath));
  let title = baseName;
  let artist = '未知艺术家';
  let album = '本地音乐';
  let duration = 0;
  let coverDataUrl: string | undefined;
  let formatLabel = path.extname(filePath).replace('.', '').toUpperCase();
  let bitrate: number | undefined;
  let lossless = formatLabel === 'FLAC' || formatLabel === 'WAV';

  // 若文件名符合 "歌手 - 歌名" 格式，作为兜底
  if (baseName.includes(' - ')) {
    const parts = baseName.split(' - ');
    if (parts.length >= 2) {
      artist = parts[0].trim() || artist;
      title = parts.slice(1).join(' - ').trim() || title;
    }
  }

  try {
    const buf = await fs.promises.readFile(filePath);
    const meta = await parseBuffer(buf, undefined, { duration: true });
    if (meta.common.title) title = meta.common.title;
    if (meta.common.artist) artist = meta.common.artist;
    if (meta.common.album) album = meta.common.album;
    if (meta.format.duration) duration = meta.format.duration;
    if (meta.format.bitrate) bitrate = Math.round(meta.format.bitrate / 1000);
    if (typeof meta.format.lossless === 'boolean') lossless = meta.format.lossless;

    const pic = meta.common.picture?.[0];
    if (pic && pic.data) {
      const mime = pic.format || 'image/jpeg';
      const base64 = Buffer.from(pic.data).toString('base64');
      coverDataUrl = `data:${mime};base64,${base64}`;
    }
  } catch {
    // 解析失败时使用文件名兜底
  }

  // 查找同目录同名 .lrc 歌词文件
  let lrcContent: string | undefined;
  const lrcPath = filePath.replace(/\.[^.]+$/, '.lrc');
  if (fs.existsSync(lrcPath)) {
    try {
      lrcContent = fs.readFileSync(lrcPath, 'utf-8');
    } catch {
      // 忽略读取失败
    }
  }

  const encodedPath = encodeURIComponent(filePath);
  return {
    id: `local:${Buffer.from(filePath).toString('base64url')}`,
    source: 'local',
    title,
    artist,
    album,
    duration,
    cover: coverDataUrl,
    audioUrl: `aura-media://local/?path=${encodedPath}`,
    filePath,
    lrc: lrcContent,
    format: formatLabel,
    bitrate,
    lossless,
  };
}

app.whenReady().then(() => {
  // 处理本地音频流请求
  protocol.handle('aura-media', (request) => {
    const u = new URL(request.url);
    const filePath = u.searchParams.get('path');
    if (!filePath || !fs.existsSync(filePath)) {
      return new Response('Not Found', { status: 404 });
    }
    return net.fetch(pathToFileURL(filePath).toString());
  });

  // 窗口控制 IPC
  ipcMain.on('window:minimize', () => mainWindow?.minimize());
  ipcMain.on('window:toggle-maximize', () => {
    if (!mainWindow) return;
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    else mainWindow.maximize();
  });
  ipcMain.on('window:close', () => mainWindow?.close());
  ipcMain.on('window:set-fullscreen', (_e, flag: boolean) => {
    mainWindow?.setFullScreen(Boolean(flag));
  });
  ipcMain.on(
    'media:playback-state',
    (_e, payload: { isPlaying: boolean; title?: string; artist?: string }) => {
      updateThumbar(Boolean(payload.isPlaying));
      if (mainWindow) {
        mainWindow.setTitle(
          payload.title
            ? `${payload.title}${payload.artist ? ' - ' + payload.artist : ''} · Aura Music`
            : 'Aura Music'
        );
      }
    }
  );

  // 系统设置 IPC：开机自启与防息屏
  ipcMain.handle('app:set-auto-launch', (_e, enabled: boolean) => {
    try {
      app.setLoginItemSettings({ openAtLogin: Boolean(enabled) });
      return app.getLoginItemSettings().openAtLogin;
    } catch {
      return false;
    }
  });
  ipcMain.handle('app:get-auto-launch', () => {
    try {
      return app.getLoginItemSettings().openAtLogin;
    } catch {
      return false;
    }
  });
  ipcMain.handle('app:set-prevent-sleep', (_e, enabled: boolean) => {
    if (enabled) {
      if (sleepBlockerId === null || !powerSaveBlocker.isStarted(sleepBlockerId)) {
        sleepBlockerId = powerSaveBlocker.start('prevent-display-sleep');
      }
      return true;
    } else {
      if (sleepBlockerId !== null && powerSaveBlocker.isStarted(sleepBlockerId)) {
        powerSaveBlocker.stop(sleepBlockerId);
      }
      sleepBlockerId = null;
      return false;
    }
  });
  ipcMain.handle('app:open-external', (_e, url: string) => {
    if (typeof url === 'string' && /^https?:\/\//i.test(url)) {
      return shell.openExternal(url);
    }
  });

  // 选择本地音乐文件夹并扫描
  ipcMain.handle('local:pick-folder', async () => {
    if (!mainWindow) return { folder: null, tracks: [] };
    const res = await dialog.showOpenDialog(mainWindow, {
      title: '选择本地音乐文件夹',
      properties: ['openDirectory'],
    });
    if (res.canceled || res.filePaths.length === 0) {
      return { folder: null, tracks: [] };
    }
    const folder = res.filePaths[0];
    const files = collectAudioFiles(folder);
    const tracks = [];
    for (const file of files) {
      tracks.push(await parseLocalTrack(file));
    }
    return { folder, tracks };
  });

  // 拖拽文件/文件夹直接导入
  ipcMain.handle('local:import-paths', async (_e, inputPaths: string[]) => {
    if (!Array.isArray(inputPaths) || inputPaths.length === 0) return [];
    const allowed = new Set(['.mp3', '.flac', '.wav', '.m4a', '.ogg', '.aac', '.opus']);
    const collected: string[] = [];
    for (const p of inputPaths) {
      if (typeof p !== 'string' || !fs.existsSync(p)) continue;
      try {
        const st = fs.statSync(p);
        if (st.isDirectory()) {
          collected.push(...collectAudioFiles(p));
        } else if (st.isFile() && allowed.has(path.extname(p).toLowerCase())) {
          collected.push(p);
        }
      } catch {}
    }
    const unique = Array.from(new Set(collected));
    const tracks = [];
    for (const file of unique) {
      tracks.push(await parseLocalTrack(file));
    }
    return tracks;
  });

  // 选择单个或多个本地音频文件
  ipcMain.handle('local:pick-files', async () => {
    if (!mainWindow) return [];
    const res = await dialog.showOpenDialog(mainWindow, {
      title: '添加本地音乐文件',
      properties: ['openFile', 'multiSelections'],
      filters: [
        {
          name: '音频文件',
          extensions: ['mp3', 'flac', 'wav', 'm4a', 'ogg', 'aac', 'opus'],
        },
      ],
    });
    if (res.canceled || res.filePaths.length === 0) return [];
    const tracks = [];
    for (const file of res.filePaths) {
      tracks.push(await parseLocalTrack(file));
    }
    return tracks;
  });

  // 通用代理网络请求（供自托管网易云 / QQ 音乐 API 绕过渲染进程 CORS 限制）
  ipcMain.handle(
    'net:request',
    async (
      _event,
      payload: { url: string; method?: string; headers?: Record<string, string>; body?: string }
    ) => {
      try {
        const resp = await fetch(payload.url, {
          method: payload.method || 'GET',
          headers: payload.headers,
          body: payload.body,
        });
        const text = await resp.text();
        let json: unknown = null;
        try {
          json = JSON.parse(text);
        } catch {
          // 非 JSON 响应
        }
        return {
          ok: resp.ok,
          status: resp.status,
          json,
          text,
        };
      } catch (err) {
        return {
          ok: false,
          status: 0,
          json: null,
          text: err instanceof Error ? err.message : String(err),
        };
      }
    }
  );

  // 内置 QQ 音乐增强引擎 IPC（无需外部服务，原生支持扫码登录/搜索/直链/歌词）
  ipcMain.handle('qq:recommend', async (_e, payload: { type?: number; cookie?: string }) => {
    try {
      const res = await getQQMusic().recommend_songs({
        type: (payload.type ?? 5) as any,
        cookie: payload.cookie || undefined,
      });
      const bodyAny: any = res.body || {};
      const raw: any = bodyAny.data || bodyAny;
      const songs = Array.isArray(raw.songlist) ? raw.songlist : [];
      return { ok: true, songs };
    } catch (err) {
      return { ok: false, songs: [], message: err instanceof Error ? err.message : String(err) };
    }
  });

  ipcMain.handle('qq:search', async (_e, payload: { keyword: string; cookie?: string }) => {
    try {
      const res = await getQQMusic().search({
        keywords: payload.keyword,
        type: 0,
        limit: 30,
        cookie: payload.cookie || undefined,
      });
      const b = res.body?.data?.body || {};
      const list = Array.isArray(b.item_song)
        ? b.item_song
        : Array.isArray(b.song?.list)
          ? b.song.list
          : [];
      return { ok: true, list };
    } catch (err) {
      return { ok: false, list: [], message: err instanceof Error ? err.message : String(err) };
    }
  });

  ipcMain.handle(
    'qq:song-url',
    async (_e, payload: { mid: string; cookie?: string; quality?: 'flac' | '320' | '128' }) => {
      const pref = payload.quality || 'flac';
      const ladder: Record<'flac' | '320' | '128', Array<'flac' | '320' | '128' | 'try'>> = {
        flac: ['flac', '320', '128', 'try'],
        '320': ['320', '128', 'try'],
        '128': ['128', 'try'],
      };
      const qualities = payload.cookie ? ladder[pref] : (['128', 'try'] as const);
      for (const q of qualities) {
        try {
          const res = await getQQMusic().song_url({
            id: payload.mid,
            type: q,
            cookie: payload.cookie || undefined,
          });
          const item = res.body?.data?.[0];
          if (item?.url && typeof item.url === 'string' && item.url.startsWith('http')) {
            return { ok: true, url: item.url, quality: q };
          }
        } catch {
          // 尝试降级音质
        }
      }
      return { ok: false, url: null, quality: null };
    }
  );

  ipcMain.handle('qq:user-playlists', async (_e, payload: { cookie?: string }) => {
    try {
      if (!payload.cookie) {
        return { ok: false, playlists: [], message: '请先扫码登录 QQ 音乐' };
      }
      const res = await getQQMusic().user_playlist({ cookie: payload.cookie });
      const rawBody: any = res.body || {};
      const rawData = rawBody.data || {};
      const candidates =
        rawBody.playlists ||
        rawData.v_playlist ||
        rawData.data?.v_playlist ||
        rawData.disslist ||
        rawData.playlists ||
        [];
      const list = Array.isArray(candidates)
        ? candidates
            .map((p: any) => {
              const id = String(p.tid || p.dissid || p.id || '');
              return {
                id,
                source: 'qqmusic',
                name: p.dirName || p.diss_name || p.name || '未命名歌单',
                cover: p.picUrl || p.diss_cover || p.cover || undefined,
                trackCount: Number(p.songNum ?? p.song_cnt ?? p.song_num ?? 0),
              };
            })
            .filter((p: any) => p.id && p.id !== '0')
        : [];
      return { ok: true, playlists: list };
    } catch (err) {
      return {
        ok: false,
        playlists: [],
        message: err instanceof Error ? err.message : String(err),
      };
    }
  });

  ipcMain.handle('qq:playlist-tracks', async (_e, payload: { id: string; cookie?: string }) => {
    try {
      const res = await getQQMusic().playlist_track_all({
        id: payload.id,
        limit: 300,
        offset: 0,
        cookie: payload.cookie || undefined,
      });
      const songs = Array.isArray(res.body?.songs) ? res.body.songs : [];
      return { ok: true, songs };
    } catch (err) {
      return { ok: false, songs: [], message: err instanceof Error ? err.message : String(err) };
    }
  });

  ipcMain.handle('qq:lyric', async (_e, payload: { mid: string; cookie?: string }) => {
    try {
      let res = await getQQMusic().lyric({
        id: payload.mid,
        qrc: true,
        trans: true,
        cookie: payload.cookie || undefined,
      });
      let mainLyric = res.body?.lyric || '';
      const transLyric = res.body?.trans || '';
      if (!mainLyric) {
        res = await getQQMusic().lyric({
          id: payload.mid,
          qrc: false,
          trans: true,
          cookie: payload.cookie || undefined,
        });
        mainLyric = res.body?.lyric || '';
      }
      if (!mainLyric) return { ok: false, lyric: null };
      const combined = transLyric ? `${mainLyric}\n---AURA_TRANS---\n${transLyric}` : mainLyric;
      return { ok: true, lyric: combined };
    } catch {
      return { ok: false, lyric: null };
    }
  });

  ipcMain.handle('qq:qr-create', async (_e, payload: { type: 'qq' | 'wx' }) => {
    try {
      const res = await getQQMusic().login_qr_create({ type: payload.type });
      return { ok: true, data: res.body };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : String(err) };
    }
  });

  ipcMain.handle(
    'qq:qr-check',
    async (
      _e,
      payload: { type: 'qq' | 'wx'; qrsig?: string; ptqrtoken?: string | number; uuid?: string; guid?: string }
    ) => {
      try {
        const res = await getQQMusic().login_qr_check(payload);
        return { ok: true, data: res.body };
      } catch (err) {
        return { ok: false, message: err instanceof Error ? err.message : String(err) };
      }
    }
  );

  ipcMain.handle('qq:login-status', async (_e, payload: { cookie?: string }) => {
    try {
      const res = await getQQMusic().login_status({ cookie: payload.cookie || undefined });
      return { ok: true, data: res.body };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : String(err) };
    }
  });

  // 内置网易云音乐引擎 IPC（支持扫码登录、个人歌单同步、搜索、音质分级与歌词）
  ipcMain.handle('netease:qr-create', async () => {
    try {
      const keyRes = await getNeteaseApi().login_qr_key({ timestamp: Date.now() });
      const key = keyRes.body?.data?.unikey;
      if (!key) return { ok: false, message: '获取网易云二维码 Key 失败' };
      const qrRes = await getNeteaseApi().login_qr_create({ key, qrimg: true, timestamp: Date.now() });
      const qrimg = qrRes.body?.data?.qrimg;
      return { ok: Boolean(qrimg), key, qrimg };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : String(err) };
    }
  });

  ipcMain.handle('netease:qr-check', async (_e, payload: { key: string }) => {
    try {
      const res = await getNeteaseApi().login_qr_check({ key: payload.key, timestamp: Date.now() });
      return {
        ok: true,
        code: res.body?.code,
        message: res.body?.message,
        cookie: res.body?.cookie || '',
      };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : String(err) };
    }
  });

  ipcMain.handle('netease:login-status', async (_e, payload: { cookie?: string }) => {
    try {
      const res = await getNeteaseApi().login_status({ cookie: payload.cookie || '' });
      const profile = res.body?.data?.profile;
      const account = res.body?.data?.account;
      if (profile?.userId) {
        return {
          ok: true,
          isLogin: true,
          nickname: profile.nickname,
          userId: profile.userId,
          vipType: profile.vipType ?? account?.vipType ?? 0,
        };
      }
      return { ok: true, isLogin: false };
    } catch (err) {
      return { ok: false, isLogin: false, message: err instanceof Error ? err.message : String(err) };
    }
  });

  ipcMain.handle('netease:search', async (_e, payload: { keyword: string; cookie?: string }) => {
    try {
      const res = await getNeteaseApi().cloudsearch({
        keywords: payload.keyword,
        limit: 30,
        cookie: payload.cookie || '',
      });
      const list = Array.isArray(res.body?.result?.songs) ? res.body.result.songs : [];
      return { ok: true, list };
    } catch (err) {
      return { ok: false, list: [], message: err instanceof Error ? err.message : String(err) };
    }
  });

  ipcMain.handle(
    'netease:song-url',
    async (_e, payload: { id: string; cookie?: string; quality?: 'flac' | '320' | '128' }) => {
      const levelMap: Record<'flac' | '320' | '128', string> = {
        flac: 'lossless',
        '320': 'exhigh',
        '128': 'standard',
      };
      const pref = payload.quality || 'flac';
      try {
        const res = await getNeteaseApi().song_url_v1({
          id: payload.id,
          level: levelMap[pref],
          cookie: payload.cookie || '',
        });
        const item = res.body?.data?.[0];
        if (item?.url) {
          const actual =
            item.level === 'lossless' || item.level === 'hires'
              ? 'flac'
              : item.level === 'exhigh'
                ? '320'
                : '128';
          return { ok: true, url: item.url, quality: actual };
        }
        return { ok: false, url: null, quality: null };
      } catch {
        return { ok: false, url: null, quality: null };
      }
    }
  );

  ipcMain.handle('netease:lyric', async (_e, payload: { id: string; cookie?: string }) => {
    try {
      const api = getNeteaseApi();
      const fn = api.lyric_new || api.lyric;
      const res = await fn({ id: payload.id, cookie: payload.cookie || '' });
      const mainLyric = res.body?.yrc?.lyric || res.body?.lrc?.lyric || '';
      const transLyric = res.body?.tlyric?.lyric || '';
      if (!mainLyric) return { ok: false, lyric: null };
      const combined = transLyric ? `${mainLyric}\n---AURA_TRANS---\n${transLyric}` : mainLyric;
      return { ok: true, lyric: combined };
    } catch {
      return { ok: false, lyric: null };
    }
  });

  ipcMain.handle('netease:user-playlists', async (_e, payload: { cookie?: string }) => {
    try {
      if (!payload.cookie) return { ok: false, playlists: [], message: '请先扫码登录网易云音乐' };
      const st = await getNeteaseApi().login_status({ cookie: payload.cookie });
      const uid = st.body?.data?.profile?.userId || st.body?.data?.account?.id;
      if (!uid) return { ok: false, playlists: [], message: '网易云登录态已过期，请重新扫码' };
      const res = await getNeteaseApi().user_playlist({ uid, limit: 50, cookie: payload.cookie });
      const raw = Array.isArray(res.body?.playlist) ? res.body.playlist : [];
      const playlists = raw.map((p: any) => ({
        id: String(p.id),
        source: 'netease',
        name: p.name || '未命名歌单',
        cover: p.coverImgUrl ? `${p.coverImgUrl}?param=200y200` : undefined,
        trackCount: Number(p.trackCount || 0),
      }));
      return { ok: true, playlists };
    } catch (err) {
      return { ok: false, playlists: [], message: err instanceof Error ? err.message : String(err) };
    }
  });

  ipcMain.handle('netease:playlist-tracks', async (_e, payload: { id: string; cookie?: string }) => {
    try {
      const res = await getNeteaseApi().playlist_track_all({
        id: payload.id,
        limit: 300,
        offset: 0,
        cookie: payload.cookie || '',
      });
      const songs = Array.isArray(res.body?.songs) ? res.body.songs : [];
      return { ok: true, songs };
    } catch (err) {
      return { ok: false, songs: [], message: err instanceof Error ? err.message : String(err) };
    }
  });

  // 通用 LRC 智能检索辅助函数（基于公开 lyrics.kugou.com，供酷狗/酷我/Apple Music 匹配同步歌词）
  async function fetchPublicLrc(params: { hash?: string; keyword?: string; durationSec?: number }): Promise<string | null> {
    try {
      const durMs = params.durationSec ? Math.round(params.durationSec * 1000) : '';
      const q = params.hash
        ? `hash=${encodeURIComponent(params.hash)}&duration=${durMs}&keyword=`
        : `keyword=${encodeURIComponent(params.keyword || '')}&duration=${durMs}&hash=`;
      const searchRes = await fetch(`http://lyrics.kugou.com/search?ver=1&man=yes&client=pc&${q}`).then((r) =>
        r.json()
      );
      const cand = searchRes?.candidates?.[0];
      if (!cand?.id || !cand?.accesskey) return null;
      const dl = await fetch(
        `http://lyrics.kugou.com/download?ver=1&client=pc&id=${cand.id}&accesskey=${cand.accesskey}&fmt=lrc&charset=utf8`
      ).then((r) => r.json());
      if (!dl?.content) return null;
      return Buffer.from(dl.content, 'base64').toString('utf8');
    } catch {
      return null;
    }
  }

  // ================= 内置 Apple Music 公开目录引擎 =================
  ipcMain.handle('apple:search', async (_e, payload: { keyword: string; country?: string }) => {
    try {
      const country = (payload.country || 'HK').toUpperCase();
      const url = `https://itunes.apple.com/search?term=${encodeURIComponent(payload.keyword)}&media=music&entity=song&country=${encodeURIComponent(country)}&limit=30`;
      const res = await fetch(url).then((r) => r.json());
      const list = Array.isArray(res?.results) ? res.results : [];
      return { ok: true, list };
    } catch (err) {
      return { ok: false, list: [], message: err instanceof Error ? err.message : String(err) };
    }
  });

  ipcMain.handle('apple:lyric', async (_e, payload: { title: string; artist: string; duration?: number }) => {
    const lrc = await fetchPublicLrc({
      keyword: `${payload.artist} - ${payload.title}`,
      durationSec: payload.duration,
    });
    return { ok: Boolean(lrc), lyric: lrc };
  });

  // ================= 内置酷狗音乐引擎（公开接口 + 可选用户自托管 KuGouMusicApi） =================
  ipcMain.handle('kugou:search', async (_e, payload: { keyword: string }) => {
    try {
      const url = `http://mobilecdn.kugou.com/api/v3/search/song?format=json&keyword=${encodeURIComponent(payload.keyword)}&page=1&pagesize=30&showtype=1`;
      const res = await fetch(url).then((r) => r.json());
      const list = Array.isArray(res?.data?.info) ? res.data.info : [];
      return { ok: true, list };
    } catch (err) {
      return { ok: false, list: [], message: err instanceof Error ? err.message : String(err) };
    }
  });

  ipcMain.handle(
    'kugou:song-info',
    async (_e, payload: { hash: string; albumId?: string; apiBaseUrl?: string; cookie?: string }) => {
      try {
        // 1. 若用户配置了本地自托管 KuGouMusicApi（如 http://localhost:3100），优先走自托管接口以支持本人 VIP 曲目
        const base = (payload.apiBaseUrl || '').trim().replace(/\/+$/, '');
        if (base) {
          const headers: Record<string, string> = {};
          if (payload.cookie) headers['Cookie'] = payload.cookie;
          const selfRes = await fetch(
            `${base}/song/url?hash=${encodeURIComponent(payload.hash)}${payload.cookie ? '&cookie=' + encodeURIComponent(payload.cookie) : ''}`,
            { headers }
          )
            .then((r) => r.json())
            .catch(() => null);
          const selfUrl = Array.isArray(selfRes?.url) ? selfRes.url[0] : selfRes?.url;
          if (selfUrl && typeof selfUrl === 'string' && selfUrl.startsWith('http')) {
            const info = await fetch(
              `http://m.kugou.com/app/i/getSongInfo.php?cmd=playInfo&hash=${encodeURIComponent(payload.hash)}`,
              { headers: { 'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X)' } }
            )
              .then((r) => r.json())
              .catch(() => null);
            const rawImg = info?.album_img || info?.imgUrl || '';
            const cover = rawImg ? String(rawImg).replace('{size}', '400') : undefined;
            return { ok: true, url: selfUrl, cover, quality: '320' };
          }
        }

        // 2. 官方 H5 公开详情与免费曲目试听流
        const info = await fetch(
          `http://m.kugou.com/app/i/getSongInfo.php?cmd=playInfo&hash=${encodeURIComponent(payload.hash)}`,
          {
            headers: {
              'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X)',
              ...(payload.cookie ? { Cookie: payload.cookie } : {}),
            },
          }
        ).then((r) => r.json());

        const rawImg = info?.album_img || info?.imgUrl || '';
        const cover = rawImg ? String(rawImg).replace('{size}', '400') : undefined;
        const playUrl = info?.url || (Array.isArray(info?.backup_url) ? info.backup_url[0] : '') || null;
        return {
          ok: Boolean(playUrl),
          url: playUrl || null,
          cover,
          error: info?.error || null,
          quality: playUrl ? '128' : null,
        };
      } catch (err) {
        return { ok: false, url: null, message: err instanceof Error ? err.message : String(err) };
      }
    }
  );

  ipcMain.handle('kugou:lyric', async (_e, payload: { hash: string; duration?: number }) => {
    const lrc = await fetchPublicLrc({ hash: payload.hash, durationSec: payload.duration });
    return { ok: Boolean(lrc), lyric: lrc };
  });

  // ================= 内置酷我音乐引擎 =================
  ipcMain.handle('kuwo:search', async (_e, payload: { keyword: string }) => {
    try {
      const url = `http://www.kuwo.cn/search/searchMusicBykeyWord?vipver=1&client=kt&ft=music&cluster=0&strategy=2012&encoding=utf8&rformat=json&mobi=1&issubtitle=1&show_copyright_off=1&pn=0&rn=30&all=${encodeURIComponent(payload.keyword)}`;
      const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } }).then((r) => r.json());
      const list = Array.isArray(res?.abslist) ? res.abslist : [];
      return { ok: true, list };
    } catch (err) {
      return { ok: false, list: [], message: err instanceof Error ? err.message : String(err) };
    }
  });

  ipcMain.handle(
    'kuwo:song-url',
    async (_e, payload: { rid: string; quality?: 'flac' | '320' | '128'; cookie?: string }) => {
      const brList = payload.quality === '128' ? ['128kmp3'] : ['320kmp3', '128kmp3'];
      for (const br of brList) {
        try {
          const res = await fetch(
            `http://antiserver.kuwo.cn/anti.s?type=convert_url3&br=${br}&format=mp3&rid=${encodeURIComponent(payload.rid)}`,
            {
              headers: {
                'User-Agent': 'Mozilla/5.0',
                ...(payload.cookie ? { Cookie: payload.cookie } : {}),
              },
            }
          ).then((r) => r.json());
          if (res?.url && typeof res.url === 'string' && res.url.startsWith('http')) {
            return { ok: true, url: res.url, quality: br.startsWith('320') ? '320' : '128' };
          }
        } catch {
          // 降级尝试
        }
      }
      return { ok: false, url: null, quality: null };
    }
  );

  ipcMain.handle('kuwo:lyric', async (_e, payload: { title: string; artist: string; duration?: number }) => {
    const lrc = await fetchPublicLrc({
      keyword: `${payload.artist} - ${payload.title}`,
      durationSec: payload.duration,
    });
    return { ok: Boolean(lrc), lyric: lrc };
  });

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
