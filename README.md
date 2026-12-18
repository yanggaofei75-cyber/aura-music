# Aura Music Studio

> A spatial liquid-glass & Hi-Fi vinyl desktop music player built with **Electron + React + TypeScript + Web Audio DSP**.  
> 基于 **Electron + React + TypeScript + Web Audio API** 打造的空间流体毛玻璃与黑胶桌面音乐播放器。
>
> **Author / 作者**: [@yanggaofei75-cyber](https://github.com/yanggaofei75-cyber)  
> **Repository / 项目地址**: https://github.com/yanggaofei75-cyber/aura-music

---

## ✨ Features / 核心特性

- **Full-UI Dynamic Album Spectrum / 全界面专辑光谱同色系统**  
  Extracts dominant colors from the active album artwork in real time to tint the top bar, floating islands, buttons, progress bars, and dock.  
  实时提取当前播放专辑主色，顶栏、侧栏、悬浮岛、按钮、占位徽标与底部控制坞全界面同色呼吸。
- **Midnight & Daylight Dual Themes / 暗夜流光 & 昼光磨砂双模式**  
  One-click switch between Midnight Obsidian (night mode) and Daylight Frosted Glass (light mode).  
  一键切换「暗夜黑曜石（夜间护眼）」与「昼光冰川磨砂（浅色模式）」。
- **Bilingual UI (`中文` / `EN`) / 中英双语无缝切换**  
  Instant switching between Simplified Chinese and English from the title bar or Preferences.
- **6-Source Omni Streaming & Local Lossless Engine / 六源全网聚合与本地无损引擎**  
  - Native `FLAC / WAV / MP3 / M4A / OGG` playback with embedded cover art & `.lrc` lyrics.
  - Built-in QR login & playlist sync for **QQ Music** (`qqmusic-api-enhanced`) and **NetEase Cloud Music** (`@neteasecloudmusicapienhanced/api`).
  - Built-in search, HD artwork, streams & auto-synced lyrics for **Apple Music** (Official iTunes/Apple Music Catalog), **KuWo Music (酷我音乐)**, and **KuGou Music (酷狗音乐)**.
- **Apple Music Sing-Level Word-by-Word Lyrics & 120Hz Mesh Fluid / 毫秒级逐字流光歌词与 120Hz 呼吸流体画布**  
  - Decodes QRC / YRC verbatim timestamps + bilingual translations with depth-of-field blur and spring physics scrolling.
  - 120Hz GPU bass-reactive fluid canvas, logarithmic acoustic spectrum, and 3D parallax specular album cover.
- **Hi-Fi Audio DSP & Fullscreen Theater / 专业音频链路与全屏无界剧场**  
  - Real-time **10-band Graphic Equalizer** (`BiquadFilterNode`), **Loudness Normalization** (`DynamicsCompressorNode`), smooth **Fade In/Out**, and **Output Device Routing** (`setSinkId`).
  - Interactive **Vinyl Turntable Stage** with animated tonearm, **3 fullscreen theater stages** (Cover / Vinyl / Radial Wave), and Windows **Taskbar Thumbnail Media Controls** + **SMTC**.

---

## 🚀 Quick Start / 本地运行

```bash
# 1. Install dependencies / 安装依赖
npm install

# 2. Build web & Electron main bundles / 编译构建
npm run build

# 3. Start desktop app / 启动桌面端
npm start
```

---

## 🔒 Privacy & Security / 隐私与安全说明

- No API keys, cookies, or user tokens are hardcoded or uploaded anywhere. All login sessions are stored locally in Electron's `localStorage` on your own machine.
- 请勿在公开 Issue 或提交记录中附带个人账号 Cookie。

## ☕ 支持与打赏 / Sponsor

如果 **Aura Music Studio** 给你带来了更高级的听歌体验，欢迎给项目点一个 **Star ⭐**，也可以扫码请作者喝杯咖啡支持持续迭代！

| 微信支付 (WeChat Pay) | 支付宝 (Alipay) |
| :---: | :---: |
| <img src="./public/sponsor-wechat.png" width="220" alt="WeChat Pay" /> | <img src="./public/sponsor-alipay.jpg" width="220" alt="Alipay" /> |

---

## 📄 License

MIT
