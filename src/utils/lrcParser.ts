import { LrcLine, LrcWord } from '../types/music';

const LRC_TIME_RE = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g;
const MS_LINE_RE = /^\[(\d+),(\d+)\](.*)$/;

function unwrapQrcXml(input: string): string {
  const m = input.match(/LyricContent="([\s\S]*?)"\s*\/>/);
  const content = m ? m[1] : input;
  return content
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function parsePlainLrcMap(raw: string): Array<{ time: number; text: string }> {
  const out: Array<{ time: number; text: string }> = [];
  for (const line of raw.split(/\r?\n/)) {
    const matches = [...line.matchAll(LRC_TIME_RE)];
    if (matches.length === 0) continue;
    const text = line.replace(LRC_TIME_RE, '').trim();
    if (!text || text === '//') continue;
    for (const m of matches) {
      const min = parseInt(m[1], 10);
      const sec = parseInt(m[2], 10);
      const fracStr = m[3] || '0';
      const frac = parseInt(fracStr.padEnd(3, '0'), 10) / 1000;
      out.push({ time: min * 60 + sec + frac, text });
    }
  }
  return out.sort((a, b) => a.time - b.time);
}

// 同时兼容 QQ 音乐 QRC 逐字、网易云 YRC 逐字、标准 LRC 及双语翻译
export function parseLrc(rawInput?: string | null): LrcLine[] {
  if (!rawInput) return [];

  const [mainPartRaw, transPartRaw] = rawInput.split('\n---AURA_TRANS---\n');
  const mainText = unwrapQrcXml(mainPartRaw);
  const lines: LrcLine[] = [];

  for (const rawLine of mainText.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    // 1. 毫秒级逐字行：[startMs,durMs]...
    const msMatch = trimmed.match(MS_LINE_RE);
    if (msMatch) {
      const lineStart = parseInt(msMatch[1], 10) / 1000;
      const lineDur = parseInt(msMatch[2], 10) / 1000;
      const body = msMatch[3];
      const words: LrcWord[] = [];

      if (/^\(\d+,\d+/.test(body)) {
        // 网易云 YRC: (startMs,durMs,0)字
        const yrcRe = /\((\d+),(\d+)(?:,\d+)?\)([^(]*)/g;
        for (const wm of body.matchAll(yrcRe)) {
          const wText = wm[3];
          if (!wText) continue;
          words.push({
            start: parseInt(wm[1], 10) / 1000,
            duration: Math.max(0.05, parseInt(wm[2], 10) / 1000),
            text: wText,
          });
        }
      } else {
        // QQ 音乐 QRC: 字(startMs,durMs)
        const qrcRe = /([\s\S]*?)\((\d+),(\d+)\)/g;
        for (const wm of body.matchAll(qrcRe)) {
          const wText = wm[1];
          if (!wText) continue;
          words.push({
            start: parseInt(wm[2], 10) / 1000,
            duration: Math.max(0.05, parseInt(wm[3], 10) / 1000),
            text: wText,
          });
        }
      }

      const fullText = words.length > 0 ? words.map((w) => w.text).join('').trim() : body.trim();
      if (fullText) {
        lines.push({
          time: lineStart,
          endTime: lineStart + lineDur,
          text: fullText,
          words: words.length > 0 ? words : undefined,
        });
      }
      continue;
    }

    // 2. 标准 LRC 行：[mm:ss.xx]
    const lrcMatches = [...trimmed.matchAll(LRC_TIME_RE)];
    if (lrcMatches.length > 0) {
      const text = trimmed.replace(LRC_TIME_RE, '').trim();
      if (!text) continue;
      for (const m of lrcMatches) {
        const min = parseInt(m[1], 10);
        const sec = parseInt(m[2], 10);
        const fracStr = m[3] || '0';
        const frac = parseInt(fracStr.padEnd(3, '0'), 10) / 1000;
        lines.push({ time: min * 60 + sec + frac, text });
      }
    }
  }

  lines.sort((a, b) => a.time - b.time);

  // 合并双语翻译（按时间戳容差 <= 0.8s 匹配）
  if (transPartRaw && lines.length > 0) {
    const transList = parsePlainLrcMap(unwrapQrcXml(transPartRaw));
    for (const tr of transList) {
      let bestIdx = -1;
      let bestDiff = 0.85;
      for (let i = 0; i < lines.length; i++) {
        const diff = Math.abs(lines[i].time - tr.time);
        if (diff < bestDiff) {
          bestDiff = diff;
          bestIdx = i;
        }
      }
      if (bestIdx >= 0 && lines[bestIdx].text !== tr.text) {
        lines[bestIdx].trans = tr.text;
      }
    }
  }

  return lines;
}

export function findActiveLrcIndex(lines: LrcLine[], currentTime: number): number {
  if (lines.length === 0) return -1;
  let idx = -1;
  for (let i = 0; i < lines.length; i++) {
    if (currentTime >= lines[i].time - 0.08) {
      idx = i;
    } else {
      break;
    }
  }
  return idx;
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
