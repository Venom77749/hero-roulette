export interface Rect { x: number; y: number; w: number; h: number }

export interface Layout {
  W: number; H: number; S: number; portrait: boolean;
  top: Rect; field: Rect; bench: Rect; roulette: Rect; side: Rect;
}

export const inRect = (r: Rect, x: number, y: number) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

export function computeLayout(W: number, H: number): Layout {
  const portrait = W < H * 1.05;
  if (portrait) {
    const S = Math.min(W / 400, H / 760);
    const top = { x: 0, y: 0, w: W, h: 60 * S };
    const rh = 166 * S;
    const roulette = { x: 0, y: H - rh, w: W, h: rh };
    const bh = 80 * S;
    const bench = { x: 0, y: roulette.y - bh, w: W, h: bh };
    const field = { x: 0, y: top.h + 30 * S, w: W, h: bench.y - top.h - 30 * S };
    const side = { x: 4 * S, y: field.y + 4 * S, w: 50 * S, h: field.h - 8 * S };
    return { W, H, S, portrait, top, field, bench, roulette, side };
  }
  const S = Math.min(W / 1100, H / 640);
  const top = { x: 0, y: 0, w: W, h: 58 * S };
  // bench and roulette share one bottom row on wide screens
  const rowH = 112 * S;
  const total = Math.min(W - 16 * S, 1180 * S);
  const benchW = Math.min(total * 0.4, 6 * 66 * S + 40 * S);
  const x0 = (W - total) / 2;
  const bench = { x: x0, y: H - rowH, w: benchW, h: rowH - 6 * S };
  const roulette = { x: x0 + benchW + 8 * S, y: H - rowH, w: total - benchW - 8 * S, h: rowH };
  const field = { x: 0, y: top.h, w: W, h: H - rowH - top.h };
  const side = { x: 10 * S, y: top.h + 10 * S, w: 56 * S, h: field.h - 20 * S };
  return { W, H, S, portrait, top, field, bench, roulette, side };
}
