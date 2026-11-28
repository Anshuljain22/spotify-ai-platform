import { mulberry32 } from "@/lib/mock/generate";

// Procedural album art. Same-origin data URL, so canvas palette extraction never taints.
// Real deployments pass `artUrl` from Spotify and this is only the fallback.
const cache = new Map<number, string>();

export function coverSvg(seed: number): string {
  const r = mulberry32(seed);
  const h = Math.floor(r() * 360);
  const spread = 30 + Math.floor(r() * 90);
  const c1 = `hsl(${h} ${55 + r() * 30}% ${38 + r() * 18}%)`;
  const c2 = `hsl(${(h + spread) % 360} ${60 + r() * 30}% ${50 + r() * 18}%)`;
  const c3 = `hsl(${(h + 180 + spread / 2) % 360} ${50 + r() * 35}% ${22 + r() * 14}%)`;
  const c4 = `hsl(${(h + 20) % 360} 40% ${88 + r() * 6}%)`;
  const kind = Math.floor(r() * 5);
  let art = "";
  if (kind === 0) {
    const cx = 200 + r() * 200;
    art = `<circle cx="${cx}" cy="${260 + r() * 100}" r="${150 + r() * 70}" fill="${c2}"/>` +
      Array.from({ length: 6 }, (_, i) => `<rect x="0" y="${330 + i * 42}" width="600" height="${6 + i * 5}" fill="${c3}"/>`).join("");
  } else if (kind === 1) {
    art = Array.from({ length: 9 }, (_, i) => `<circle cx="300" cy="300" r="${300 - i * 33}" fill="${i % 2 ? c1 : i % 3 ? c2 : c3}" opacity="${0.9 - i * 0.04}"/>`).join("") +
      `<circle cx="300" cy="300" r="26" fill="${c4}"/>`;
  } else if (kind === 2) {
    const n = 6 + Math.floor(r() * 6);
    art = Array.from({ length: n }, (_, i) => `<rect x="${(600 / n) * i}" y="0" width="${600 / n + 1}" height="600" fill="${[c1, c2, c3, c4][i % 4]}" opacity="${0.55 + r() * 0.45}"/>`).join("") +
      `<circle cx="${150 + r() * 300}" cy="${150 + r() * 300}" r="${80 + r() * 80}" fill="${c3}" opacity=".9"/>`;
  } else if (kind === 3) {
    art = Array.from({ length: 5 }, () => `<path d="M0 ${300 + r() * 280} Q 150 ${r() * 600} 300 ${200 + r() * 300} T 600 ${r() * 600} V600 H0Z" fill="${[c2, c3, c4, c1][Math.floor(r() * 4)]}" opacity=".78"/>`).join("");
  } else {
    const s = 100 + Math.floor(r() * 80);
    art = `<rect x="${r() * 120}" y="${r() * 120}" width="${360 + r() * 100}" height="${360 + r() * 100}" fill="${c2}" transform="rotate(${r() * 40 - 20} 300 300)"/>` +
      `<rect x="${180 + r() * 80}" y="${180 + r() * 80}" width="${s * 2}" height="${s * 2}" fill="${c4}" opacity=".92" transform="rotate(${r() * 60} 300 300)"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c3}"/></linearGradient></defs><rect width="600" height="600" fill="url(#g)"/>${art}</svg>`;
}

export function coverUrl(seed: number, artUrl?: string): string {
  if (artUrl) return artUrl;
  let u = cache.get(seed);
  if (!u) {
    u = `data:image/svg+xml;utf8,${encodeURIComponent(coverSvg(seed))}`;
    cache.set(seed, u);
  }
  return u;
}
