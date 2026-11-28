import type { Palette } from "@/lib/types";

export const DEFAULT_PALETTE: Palette = { dominant: "#c9822b", accent: "#f2b45a", shadow: "#1a120b", light: "#f3e3c3" };

type HSL = [number, number, number];
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

export function rgbToHsl(r: number, g: number, b: number): HSL {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [(h * 60 + 360) % 360, s, l];
}

export function hslToHex(h: number, s: number, l: number) {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  const to = (v: number) => Math.round((v + m) * 255).toString(16).padStart(2, "0");
  return `#${to(r)}${to(g)}${to(b)}`;
}

export function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const cache = new Map<string, Palette>();
const hueDist = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));

// 4-colour palette from album art: dominant, accent, shadow, light.
// Clamped by construction so text/glow always has contrast against the dark base.
export async function extractPalette(url: string): Promise<Palette> {
  const hit = cache.get(url);
  if (hit) return hit;
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.decoding = "async";
  img.src = url;
  try {
    await img.decode();
  } catch {
    return DEFAULT_PALETTE;
  }
  const size = 40;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return DEFAULT_PALETTE;
  let data: Uint8ClampedArray;
  try {
    ctx.drawImage(img, 0, 0, size, size);
    data = ctx.getImageData(0, 0, size, size).data;
  } catch {
    return DEFAULT_PALETTE; // cross-origin art without CORS headers
  }

  const bins = new Map<number, { w: number; h: number; s: number; l: number; n: number }>();
  let darkest: HSL = [30, 0.3, 0.5];
  let lightest: HSL = [30, 0.3, 0.5];
  for (let i = 0; i < data.length; i += 4) {
    const [h, s, l] = rgbToHsl(data[i], data[i + 1], data[i + 2]);
    if (l < darkest[2]) darkest = [h, s, l];
    if (l > lightest[2]) lightest = [h, s, l];
    if (l < 0.1 || l > 0.94) continue;
    const key = Math.floor(h / 30) * 3 + (l < 0.35 ? 0 : l < 0.65 ? 1 : 2);
    const w = 0.4 + s * 2;
    const b = bins.get(key) ?? { w: 0, h: 0, s: 0, l: 0, n: 0 };
    b.w += w;
    b.h += h * w;
    b.s += s * w;
    b.l += l * w;
    b.n++;
    bins.set(key, b);
  }
  const list = [...bins.values()].map((b) => ({ w: b.w, h: b.h / b.w, s: b.s / b.w, l: b.l / b.w }));
  if (!list.length) return DEFAULT_PALETTE;
  list.sort((a, b) => b.w - a.w);
  const dom = list[0];
  const accentSrc =
    list
      .filter((c) => hueDist(c.h, dom.h) >= 28)
      .sort((a, b) => b.s * Math.sqrt(b.w) - a.s * Math.sqrt(a.w))[0] ?? { h: (dom.h + 35) % 360, s: dom.s, l: dom.l, w: 1 };

  const palette: Palette = {
    dominant: hslToHex(dom.h, clamp(dom.s, 0.4, 0.85), clamp(dom.l, 0.38, 0.56)),
    accent: hslToHex(accentSrc.h, clamp(accentSrc.s, 0.55, 0.95), clamp(accentSrc.l, 0.62, 0.74)),
    shadow: hslToHex(darkest[2] < 0.3 && darkest[1] > 0.1 ? darkest[0] : dom.h, clamp(dom.s * 0.55, 0.18, 0.45), 0.065),
    light: hslToHex(lightest[0], clamp(lightest[1], 0.2, 0.5), 0.89),
  };
  cache.set(url, palette);
  return palette;
}

export function applyPalette(p: Palette) {
  const r = document.documentElement.style;
  r.setProperty("--c-dominant", p.dominant);
  r.setProperty("--c-accent", p.accent);
  r.setProperty("--c-shadow", p.shadow);
  r.setProperty("--c-light", p.light);
}
