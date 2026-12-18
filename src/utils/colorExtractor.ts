import { Palette } from '../types/music';

export const DEFAULT_PALETTE: Palette = {
  primary: 'rgb(124, 92, 252)',
  secondary: 'rgb(45, 148, 228)',
  tertiary: 'rgb(218, 74, 162)',
};

// 将 rgb(r, g, b) 安全转换为 rgba(r, g, b, alpha)，实现精准稳定的半透明玻璃同色渲染
export function withAlpha(rgb: string, alpha: number): string {
  const m = rgb.match(/(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
  if (!m) return `rgba(124, 92, 252, ${alpha})`;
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
            const satWeight = 1 + ((max - min) / 255) * 2.4;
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
          const clamp = (v: number) => Math.min(232, Math.max(48, Math.round(v)));
          return `rgb(${clamp(r)}, ${clamp(g)}, ${clamp(bl)})`;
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
