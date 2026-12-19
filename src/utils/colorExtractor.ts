import { Palette } from '../types/music';

// 默认中性石板色：未播放时界面保持克制，不再使用紫粉霓虹
export const DEFAULT_PALETTE: Palette = {
  primary: 'rgb(122, 132, 168)',
  secondary: 'rgb(96, 120, 150)',
  tertiary: 'rgb(146, 128, 158)',
};

// RGB → HSL → 钳制饱和度/亮度 → RGB，避免艳丽封面把界面染得刺眼
function tame(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  let l = (max + min) / 2;
  const d = max - min;
  if (d > 0) {
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h /= 6;
  }
  s = Math.min(s, 0.48);
  l = Math.min(0.6, Math.max(0.42, l));

  const hue2rgb = (p: number, q: number, t: number) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
    Math.round(hue2rgb(p, q, h) * 255),
    Math.round(hue2rgb(p, q, h - 1 / 3) * 255),
  ];
}

// 将 rgb(r, g, b) 安全转换为 rgba(r, g, b, alpha)，实现精准稳定的半透明玻璃同色渲染
export function withAlpha(rgb: string, alpha: number): string {
  const m = rgb.match(/(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
  if (!m) return `rgba(122, 132, 168, ${alpha})`;
  return `rgba(${m[1]}, ${m[2]}, ${m[3]}, ${alpha})`;
}

// 从专辑封面提取 3 组高质感主色，适当提亮饱和度以避免灰暗沉闷
export function extractPalette(imageUrl?: string): Promise<Palette> {
  if (!imageUrl) return Promise.resolve(DEFAULT_PALETTE);

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const size = 28;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(DEFAULT_PALETTE);

        ctx.drawImage(img, 0, 0, size, size);
        const data = ctx.getImageData(0, 0, size, size).data;

        const regions = [
          { r: 0, g: 0, b: 0, w: 0 },
          { r: 0, g: 0, b: 0, w: 0 },
          { r: 0, g: 0, b: 0, w: 0 },
        ];

        for (let y = 0; y < size; y++) {
          for (let x = 0; x < size; x++) {
            const i = (y * size + x) * 4;
            const r = data[i];
            const g = data[i + 1];
            const b = data[i + 2];
            const max = Math.max(r, g, b);
            const min = Math.min(r, g, b);
            const lum = 0.299 * r + 0.587 * g + 0.114 * b;
            if (lum < 24 || lum > 238) continue;

            // 给高饱和度色彩更高权重，让光影更有艺术表现力
            const satWeight = 1 + ((max - min) / 255) * 1.6;
            const bucket = y < size / 2 ? (x < size / 2 ? 0 : 1) : 2;
            regions[bucket].r += r * satWeight;
            regions[bucket].g += g * satWeight;
            regions[bucket].b += b * satWeight;
            regions[bucket].w += satWeight;
          }
        }

        const boost = (b: { r: number; g: number; b: number; w: number }, fallback: string) => {
          if (b.w === 0) return fallback;
          let r = b.r / b.w;
          let g = b.g / b.w;
          let bl = b.b / b.w;
          // 适度拉升过暗封面，确保玻璃折射有明显色泽
          const avg = (r + g + bl) / 3;
          if (avg < 85 && avg > 1) {
            const scale = 95 / avg;
            r *= scale;
            g *= scale;
            bl *= scale;
          }
          const [tr, tg, tb] = tame(Math.min(255, r), Math.min(255, g), Math.min(255, bl));
          return `rgb(${tr}, ${tg}, ${tb})`;
        };

        resolve({
          primary: boost(regions[0], DEFAULT_PALETTE.primary),
          secondary: boost(regions[1], DEFAULT_PALETTE.secondary),
          tertiary: boost(regions[2], DEFAULT_PALETTE.tertiary),
        });
      } catch {
        resolve(DEFAULT_PALETTE);
      }
    };
    img.onerror = () => resolve(DEFAULT_PALETTE);
    img.src = imageUrl;
  });
}
