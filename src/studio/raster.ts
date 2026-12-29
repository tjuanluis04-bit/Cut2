import { INK_HEX } from "./colors";
import { bounds, layerBounds } from "./geometry";
import type { DrawLayer, KeySettings, Piece, Point, RGB } from "./types";

export function sampleImage(image: HTMLImageElement, x: number, y: number): RGB {
  const sx = Math.max(0, Math.min(image.width - 1, Math.round(x)));
  const sy = Math.max(0, Math.min(image.height - 1, Math.round(y)));
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return { r: 0, g: 0, b: 0 };
  ctx.drawImage(image, sx, sy, 1, 1, 0, 0, 1, 1);
  const px = ctx.getImageData(0, 0, 1, 1).data;
  return { r: px[0], g: px[1], b: px[2] };
}

export function rasterizePiece(image: HTMLImageElement, polygon: Point[], key: KeySettings) {
  const box = bounds(polygon);
  const minX = Math.max(0, Math.floor(box.minX));
  const minY = Math.max(0, Math.floor(box.minY));
  const maxX = Math.min(image.width, Math.ceil(box.maxX));
  const maxY = Math.min(image.height, Math.ceil(box.maxY));
  const w = Math.max(1, maxX - minX);
  const h = Math.max(1, maxY - minY);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: key.enabled });
  if (!ctx) return { canvas, minX, minY, w, h };
  ctx.beginPath();
  ctx.moveTo(polygon[0].x - minX, polygon[0].y - minY);
  for (let i = 1; i < polygon.length; i++) ctx.lineTo(polygon[i].x - minX, polygon[i].y - minY);
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(image, -minX, -minY);
  if (key.enabled && key.depth > 0) eraseRim(ctx, w, h, key);
  return { canvas, minX, minY, w, h };
}

function eraseRim(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  key: KeySettings,
) {
  const image = ctx.getImageData(0, 0, w, h);
  const data = image.data;
  const tol2 = key.tolerance * key.tolerance;
  const matches = (i: number) => {
    const dr = data[i] - key.color.r;
    const dg = data[i + 1] - key.color.g;
    const db = data[i + 2] - key.color.b;
    return dr * dr + dg * dg + db * db <= tol2;
  };
  const dist = new Int16Array(w * h);
  dist.fill(-1);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;
  const push = (idx: number, value: number) => {
    if (dist[idx] !== -1) return;
    dist[idx] = value;
    queue[tail++] = idx;
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      if (data[p * 4 + 3] === 0) push(p, 0);
    }
  }
  while (head < tail) {
    const idx = queue[head++];
    const value = dist[idx];
    if (value >= key.depth) continue;
    const x = idx % w;
    const y = (idx / w) | 0;
    const next = [
      x > 0 ? idx - 1 : -1,
      x + 1 < w ? idx + 1 : -1,
      y > 0 ? idx - w : -1,
      y + 1 < h ? idx + w : -1,
    ];
    for (const n of next) {
      if (n < 0 || dist[n] !== -1) continue;
      const pi = n * 4;
      if (data[pi + 3] === 0) push(n, 0);
      else if (matches(pi)) push(n, value + 1);
    }
  }
  const feather = Math.min(4, key.depth);
  for (let p = 0; p < dist.length; p++) {
    if (dist[p] <= 0) continue;
    const i = p * 4;
    if (dist[p] >= key.depth - feather) {
      const t = (dist[p] - (key.depth - feather)) / Math.max(1, feather);
      data[i + 3] = Math.round(data[i + 3] * Math.min(1, Math.max(0, t)));
    } else data[i + 3] = 0;
  }
  ctx.putImageData(image, 0, 0);
}

export function makeThumb(source: HTMLCanvasElement) {
  const max = 96;
  const scale = Math.min(1, max / Math.max(source.width, source.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(source.width * scale));
  canvas.height = Math.max(1, Math.round(source.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/png");
}

export function traceStroke(ctx: CanvasRenderingContext2D, points: Point[], width: number) {
  if (!points.length) return;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  if (points.length === 1) {
    ctx.lineTo(points[0].x + 0.01, points[0].y);
  } else {
    for (let i = 1; i < points.length - 1; i++) {
      const mx = (points[i].x + points[i + 1].x) / 2;
      const my = (points[i].y + points[i + 1].y) / 2;
      ctx.quadraticCurveTo(points[i].x, points[i].y, mx, my);
    }
    const last = points[points.length - 1];
    ctx.lineTo(last.x, last.y);
  }
  ctx.stroke();
}

export function paintLayers(ctx: CanvasRenderingContext2D, layers: DrawLayer[]) {
  for (const layer of layers) {
    if (!layer.visible) continue;
    ctx.save();
    ctx.translate(layer.dx, layer.dy);
    if (layer.flipX) {
      const box = layerBounds(layer);
      if (box) {
        const cx = (box.minX + box.maxX) / 2;
        ctx.translate(cx, 0);
        ctx.scale(-1, 1);
        ctx.translate(-cx, 0);
      }
    }
    for (const stroke of layer.strokes) {
      ctx.strokeStyle = INK_HEX[stroke.ink];
      traceStroke(ctx, stroke.points, stroke.width);
    }
    ctx.restore();
  }
}

export function pieceExportCanvas(piece: Pick<Piece, "canvas" | "w" | "h" | "flipX">) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, piece.w);
  canvas.height = Math.max(1, piece.h);
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  if (piece.flipX) {
    ctx.translate(piece.w, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(piece.canvas, 0, 0);
  return canvas;
}

export async function canvasPngBytes(canvas: HTMLCanvasElement) {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("png");
  return new Uint8Array(await blob.arrayBuffer());
}

export async function drawingBlob(layers: DrawLayer[], image: HTMLImageElement | null) {
  const visible = layers.filter((layer) => layer.visible && layer.strokes.length);
  if (!visible.length) return null;
  const w = image?.width ?? 1;
  const h = image?.height ?? 1;
  const canvas = document.createElement("canvas");
  if (image) {
    canvas.width = w;
    canvas.height = h;
  } else {
    const pts = visible.flatMap((layer) => layer.strokes.flatMap((s) => s.points));
    const box = bounds(pts);
    canvas.width = Math.max(1, Math.ceil(box.maxX - box.minX + 24));
    canvas.height = Math.max(1, Math.ceil(box.maxY - box.minY + 24));
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  paintLayers(ctx, layers);
  return await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
}
