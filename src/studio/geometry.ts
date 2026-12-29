import type { DrawLayer, PieceMeta, Point } from "./types";

export function dist(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function bounds(points: Point[]) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, minY, maxX, maxY };
}

export function shoelace(points: Point[]) {
  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const j = (i + 1) % points.length;
    area += points[i].x * points[j].y - points[j].x * points[i].y;
  }
  return Math.abs(area) / 2;
}

export function pointInPoly(p: Point, poly: Point[]) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const yi = poly[i].y;
    const yj = poly[j].y;
    const xi = poly[i].x;
    const xj = poly[j].x;
    const intersect =
      yi > p.y !== yj > p.y && p.x < ((xj - xi) * (p.y - yi)) / (yj - yi || 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function distToSegment(p: Point, a: Point, b: Point) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return dist(p, a);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
  return dist(p, { x: a.x + t * dx, y: a.y + t * dy });
}

export function smooth(points: Point[], radius = 2) {
  if (points.length < 3 || radius < 1) return points.map((p) => ({ ...p }));
  const out: Point[] = [];
  for (let i = 0; i < points.length; i++) {
    let x = 0;
    let y = 0;
    let n = 0;
    for (let k = -radius; k <= radius; k++) {
      const p = points[Math.min(points.length - 1, Math.max(0, i + k))];
      x += p.x;
      y += p.y;
      n += 1;
    }
    out.push({ x: x / n, y: y / n });
  }
  return out;
}

export function simplify(points: Point[], epsilon: number): Point[] {
  if (points.length < 3) return points.map((p) => ({ ...p }));
  let maxDist = 0;
  let index = 0;
  const end = points.length - 1;
  for (let i = 1; i < end; i++) {
    const d = distToSegment(points[i], points[0], points[end]);
    if (d > maxDist) {
      maxDist = d;
      index = i;
    }
  }
  if (maxDist > epsilon) {
    const left = simplify(points.slice(0, index + 1), epsilon);
    const right = simplify(points.slice(index), epsilon);
    return left.slice(0, -1).concat(right);
  }
  return [{ ...points[0] }, { ...points[end] }];
}

export function hitPiece(p: PieceMeta, pt: Point) {
  const left = p.minX + p.dx;
  const top = p.minY + p.dy;
  let lx = pt.x - left;
  const ly = pt.y - top;
  if (lx < -1 || ly < -1 || lx > p.w + 1 || ly > p.h + 1) return false;
  if (p.flipX) lx = p.w - lx;
  return pointInPoly({ x: p.minX + lx, y: p.minY + ly }, p.polygon);
}

export function pieceOutline(p: PieceMeta): Point[] {
  return p.polygon.map((pt) => {
    const local = pt.x - p.minX;
    const lx = p.flipX ? p.w - local : local;
    return { x: p.minX + p.dx + lx, y: pt.y + p.dy };
  });
}

export function layerBounds(layer: Pick<DrawLayer, "strokes">) {
  const pts = layer.strokes.flatMap((s) => s.points);
  if (!pts.length) return null;
  return bounds(pts);
}

export function hitLayer(layer: DrawLayer, pt: Point) {
  if (!layer.visible || layer.strokes.length === 0) return false;
  const b = layerBounds(layer);
  if (!b) return false;
  const local = invertLayerPoint(layer, b, pt);
  for (const stroke of layer.strokes) {
    const tol = Math.max(10, stroke.width * 0.5 + 4);
    const pts = stroke.points;
    if (pts.length === 1 && dist(local, pts[0]) <= tol) return true;
    for (let i = 1; i < pts.length; i++) {
      if (distToSegment(local, pts[i - 1], pts[i]) <= tol) return true;
    }
  }
  return false;
}

export function invertLayerPoint(
  layer: Pick<DrawLayer, "dx" | "dy" | "flipX">,
  b: { minX: number; maxX: number },
  pt: Point,
): Point {
  let x = pt.x - layer.dx;
  const y = pt.y - layer.dy;
  if (layer.flipX) {
    const cx = (b.minX + b.maxX) / 2;
    x = 2 * cx - x;
  }
  return { x, y };
}

export function cloneLayers(layers: DrawLayer[]): DrawLayer[] {
  return layers.map((layer) => ({
    ...layer,
    strokes: layer.strokes.map((stroke) => ({
      ...stroke,
      points: stroke.points.map((p) => ({ x: p.x, y: p.y })),
    })),
  }));
}
