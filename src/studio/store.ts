import { create } from "zustand";
import { cloneLayers, layerBounds, shoelace, simplify, smooth } from "./geometry";
import { makeThumb, rasterizePiece } from "./raster";
import type { DrawLayer, Ink, KeySettings, Piece, PieceMeta, Point, RGB, Snap, Tool, View } from "./types";

const FIRST_LAYER: DrawLayer = {
  id: "fondo",
  name: "Fondo",
  strokes: [],
  dx: 0,
  dy: 0,
  flipX: false,
  visible: true,
};

function uid() {
  return crypto.randomUUID();
}

function metaOf(piece: Piece): PieceMeta {
  return {
    id: piece.id,
    name: piece.name,
    polygon: piece.polygon.map((p) => ({ ...p })),
    dx: piece.dx,
    dy: piece.dy,
    flipX: piece.flipX,
    minX: piece.minX,
    minY: piece.minY,
    w: piece.w,
    h: piece.h,
  };
}

export type StudioState = {
  image: HTMLImageElement | null;
  imageName: string;
  objectUrl: string | null;
  tool: Tool;
  view: View;
  strokeWidth: number;
  ink: Ink;
  symmetry: boolean;
  sheetOpacity: number;
  drawBehind: boolean;
  keyEnabled: boolean;
  keyColor: RGB;
  keyTolerance: number;
  keyDepth: number;
  picking: boolean;
  layers: DrawLayer[];
  activeLayerId: string;
  pieces: Piece[];
  selectedPieceId: string | null;
  draft: Point[];
  status: string;
  past: Snap[];
  future: Snap[];
  pieceSeq: number;
  setStatus: (status: string) => void;
  setTool: (tool: Tool) => void;
  setView: (view: View) => void;
  fitTo: (w: number, h: number) => void;
  zoomAt: (sx: number, sy: number, next: number) => void;
  setStrokeWidth: (strokeWidth: number) => void;
  setInk: (ink: Ink) => void;
  setSymmetry: (symmetry: boolean) => void;
  setSheetOpacity: (sheetOpacity: number) => void;
  setDrawBehind: (drawBehind: boolean) => void;
  setKeyEnabled: (enabled: boolean) => void;
  setKeyTolerance: (tolerance: number) => void;
  setKeyDepth: (depth: number) => void;
  setKeyColor: (color: RGB) => void;
  setPicking: (picking: boolean) => void;
  setDraft: (draft: Point[]) => void;
  setImage: (image: HTMLImageElement, name: string, objectUrl: string | null) => void;
  selectPiece: (id: string | null) => void;
  selectLayer: (id: string) => void;
  toggleLayerVisible: (id: string) => void;
  deleteLayer: (id: string) => void;
  renamePiece: (id: string, name: string) => void;
  nudgePiece: (id: string, dx: number, dy: number, record: boolean) => void;
  flipPiece: (id: string) => void;
  deletePiece: (id: string) => void;
  separatePiece: (id: string) => void;
  movePieceBy: (id: string, dx: number, dy: number) => void;
  moveLayerBy: (id: string, dx: number, dy: number) => void;
  addStroke: (points: Point[]) => void;
  duplicateLayer: (mirror: boolean) => void;
  flipLayer: () => void;
  clearLayer: () => void;
  commitCut: (raw: Point[]) => void;
  reraster: () => void;
  undo: () => void;
  redo: () => void;
  takeSnap: () => Snap;
  pushPast: (previous: Snap) => void;
};

function keyOf(s: Pick<StudioState, "keyEnabled" | "keyColor" | "keyTolerance" | "keyDepth">): KeySettings {
  return {
    enabled: s.keyEnabled,
    color: s.keyColor,
    tolerance: s.keyTolerance,
    depth: s.keyDepth,
  };
}

function snapshot(s: StudioState): Snap {
  return {
    layers: cloneLayers(s.layers),
    pieces: s.pieces.map(metaOf),
    selectedPieceId: s.selectedPieceId,
    activeLayerId: s.activeLayerId,
  };
}

function materialize(s: StudioState, snap: Snap): Pick<StudioState, "layers" | "pieces" | "selectedPieceId" | "activeLayerId"> {
  const key = keyOf(s);
  const pieces = s.image
    ? snap.pieces.map((meta) => {
        const raster = rasterizePiece(s.image as HTMLImageElement, meta.polygon, key);
        return { ...meta, ...raster, thumb: makeThumb(raster.canvas) };
      })
    : [];
  return {
    layers: cloneLayers(snap.layers),
    pieces,
    selectedPieceId: snap.selectedPieceId,
    activeLayerId: snap.activeLayerId,
  };
}

let rasterTimer: ReturnType<typeof setTimeout> | null = null;

export const useStudio = create<StudioState>((set, get) => {
  const commit = (partial: Partial<StudioState>) => {
    const current = get();
    set({
      ...partial,
      past: [...current.past, snapshot(current)].slice(-40),
      future: [],
    });
  };

  const scheduleRaster = () => {
    if (rasterTimer) clearTimeout(rasterTimer);
    rasterTimer = setTimeout(() => {
      rasterTimer = null;
      get().reraster();
    }, 90);
  };

  return {
    image: null,
    imageName: "",
    objectUrl: null,
    tool: "lasso",
    view: { scale: 1, x: 40, y: 40 },
    strokeWidth: 8,
    ink: "reg",
    symmetry: false,
    sheetOpacity: 1,
    drawBehind: false,
    keyEnabled: false,
    keyColor: { r: 0, g: 0, b: 0 },
    keyTolerance: 36,
    keyDepth: 12,
    picking: false,
    layers: [{ ...FIRST_LAYER }],
    activeLayerId: FIRST_LAYER.id,
    pieces: [],
    selectedPieceId: null,
    draft: [],
    status: "Abre una hoja o usa el ejemplo. Rodea una parte con el lazo y suelta.",
    past: [],
    future: [],
    pieceSeq: 1,
    setStatus: (status) => set({ status }),
    setTool: (tool) => set({ tool, picking: false, draft: tool === "poly" ? get().draft : [] }),
    setView: (view) => set({ view }),
    fitTo: (w, h) => {
      const image = get().image;
      if (!image || w < 8 || h < 8) return;
      const pad = 48;
      const scale = Math.min((w - pad) / image.width, (h - pad) / image.height);
      const next = Math.max(0.08, Math.min(12, scale));
      set({
        view: {
          scale: next,
          x: (w - image.width * next) / 2,
          y: (h - image.height * next) / 2,
        },
      });
    },
    zoomAt: (sx, sy, next) => {
      const view = get().view;
      const scale = Math.max(0.08, Math.min(12, next));
      const ix = (sx - view.x) / view.scale;
      const iy = (sy - view.y) / view.scale;
      set({ view: { scale, x: sx - ix * scale, y: sy - iy * scale } });
    },
    setStrokeWidth: (strokeWidth) => set({ strokeWidth: Math.max(1, Math.min(64, strokeWidth)) }),
    setInk: (ink) => set({ ink }),
    setSymmetry: (symmetry) => set({ symmetry }),
    setSheetOpacity: (sheetOpacity) => set({ sheetOpacity: Math.max(0, Math.min(1, sheetOpacity)) }),
    setDrawBehind: (drawBehind) =>
      set({
        drawBehind,
        sheetOpacity: drawBehind && get().sheetOpacity > 0.85 ? 0.45 : get().sheetOpacity,
        status: drawBehind
          ? "El dibujo queda detrás de la hoja. Bajé la opacidad para que lo veas."
          : "El dibujo queda encima de la hoja.",
      }),
    setKeyEnabled: (enabled) => {
      set({ keyEnabled: enabled });
      scheduleRaster();
    },
    setKeyTolerance: (tolerance) => {
      set({ keyTolerance: tolerance });
      if (get().keyEnabled) scheduleRaster();
    },
    setKeyDepth: (depth) => {
      set({ keyDepth: depth });
      if (get().keyEnabled) scheduleRaster();
    },
    setKeyColor: (color) => {
      set({ keyColor: color, picking: false });
      if (get().keyEnabled) scheduleRaster();
    },
    setPicking: (picking) => set({ picking, status: picking ? "Toca la hoja para tomar el color del borde." : get().status }),
    setDraft: (draft) => set({ draft }),
    setImage: (image, name, objectUrl) => {
      const prev = get().objectUrl;
      if (prev) URL.revokeObjectURL(prev);
      set({
        image,
        imageName: name,
        objectUrl,
        pieces: [],
        selectedPieceId: null,
        draft: [],
        past: [],
        future: [],
        pieceSeq: 1,
        layers: [{ ...FIRST_LAYER, strokes: [] }],
        activeLayerId: FIRST_LAYER.id,
        status: `${name} lista. Rodea una parte con el lazo y suéltalo para cortarla.`,
      });
    },
    selectPiece: (id) =>
      set((s) => {
        if (!id) return { selectedPieceId: null };
        const piece = s.pieces.find((item) => item.id === id);
        if (!piece) return { selectedPieceId: null };
        return {
          selectedPieceId: id,
          pieces: s.pieces.filter((item) => item.id !== id).concat(piece),
        };
      }),
    selectLayer: (id) => set({ activeLayerId: id }),
    toggleLayerVisible: (id) =>
      set((s) => ({
        layers: s.layers.map((layer) => (layer.id === id ? { ...layer, visible: !layer.visible } : layer)),
      })),
    deleteLayer: (id) => {
      const current = get();
      let layers = current.layers.filter((layer) => layer.id !== id);
      let activeLayerId = current.activeLayerId === id ? (layers[0]?.id ?? "") : current.activeLayerId;
      if (!layers.length) {
        const fresh: DrawLayer = { ...FIRST_LAYER, id: uid(), name: "Fondo", strokes: [] };
        layers = [fresh];
        activeLayerId = fresh.id;
      }
      commit({ layers, activeLayerId });
    },
    renamePiece: (id, name) =>
      set((s) => ({
        pieces: s.pieces.map((piece) => (piece.id === id ? { ...piece, name } : piece)),
      })),
    nudgePiece: (id, dx, dy, record) => {
      const apply = () =>
        set((s) => ({
          pieces: s.pieces.map((piece) =>
            piece.id === id ? { ...piece, dx: piece.dx + dx, dy: piece.dy + dy } : piece,
          ),
        }));
      if (!record) {
        apply();
        return;
      }
      commit({
        pieces: get().pieces.map((piece) =>
          piece.id === id ? { ...piece, dx: piece.dx + dx, dy: piece.dy + dy } : piece,
        ),
      });
    },
    flipPiece: (id) =>
      commit({
        pieces: get().pieces.map((piece) => (piece.id === id ? { ...piece, flipX: !piece.flipX } : piece)),
        status: "Pieza volteada.",
      }),
    deletePiece: (id) =>
      commit({
        pieces: get().pieces.filter((piece) => piece.id !== id),
        selectedPieceId: get().selectedPieceId === id ? null : get().selectedPieceId,
        status: "Pieza eliminada.",
      }),
    separatePiece: (id) =>
      commit({
        pieces: get().pieces.map((piece) => (piece.id === id ? { ...piece, dx: piece.dx + 72, dy: piece.dy + 16 } : piece)),
        selectedPieceId: id,
        tool: "move",
        status: "Pieza separada. Puedes seguir arrastrándola.",
      }),
    movePieceBy: (id, dx, dy) =>
      set((s) => ({
        pieces: s.pieces.map((piece) => (piece.id === id ? { ...piece, dx: piece.dx + dx, dy: piece.dy + dy } : piece)),
      })),
    moveLayerBy: (id, dx, dy) =>
      set((s) => ({
        layers: s.layers.map((layer) => (layer.id === id ? { ...layer, dx: layer.dx + dx, dy: layer.dy + dy } : layer)),
      })),
    addStroke: (points) => {
      const s = get();
      if (points.length === 0) return;
      const stroke = { id: uid(), points, width: s.strokeWidth, ink: s.ink };
      const extra =
        s.symmetry && s.image
          ? [
              {
                id: uid(),
                width: s.strokeWidth,
                ink: s.ink,
                points: points.map((p) => ({ x: s.image!.width - p.x, y: p.y })),
              },
            ]
          : [];
      commit({
        layers: s.layers.map((layer) =>
          layer.id === s.activeLayerId ? { ...layer, strokes: [...layer.strokes, stroke, ...extra] } : layer,
        ),
        status: s.symmetry ? "Trazo en simetría, sobre la capa de fondo." : "Trazo en la capa de fondo.",
      });
    },
    duplicateLayer: (mirror) => {
      const s = get();
      const layer = s.layers.find((item) => item.id === s.activeLayerId);
      if (!layer || layer.strokes.length === 0) {
        set({ status: "Dibuja en el fondo antes de duplicarlo." });
        return;
      }
      const box = layerBounds(layer);
      const width = box ? box.maxX - box.minX : 48;
      const copy = cloneLayers([layer])[0];
      copy.id = uid();
      copy.name = mirror ? `${layer.name} espejo` : `${layer.name} copia`;
      copy.dx = layer.dx + (mirror ? width + 24 : 28);
      copy.dy = layer.dy + (mirror ? 0 : 28);
      copy.flipX = mirror ? !layer.flipX : layer.flipX;
      commit({
        layers: [...s.layers, copy],
        activeLayerId: copy.id,
        status: mirror ? "Fondo duplicado y volteado en espejo." : "Fondo duplicado.",
      });
    },
    flipLayer: () => {
      const s = get();
      const layer = s.layers.find((item) => item.id === s.activeLayerId);
      if (!layer || layer.strokes.length === 0) {
        set({ status: "No hay dibujo para voltear." });
        return;
      }
      commit({
        layers: s.layers.map((item) => (item.id === layer.id ? { ...item, flipX: !item.flipX } : item)),
        status: layer.flipX ? "Espejo desactivado en esta capa." : "Capa volteada en espejo.",
      });
    },
    clearLayer: () => {
      const id = get().activeLayerId;
      commit({
        layers: get().layers.map((layer) => (layer.id === id ? { ...layer, strokes: [], flipX: false, dx: 0, dy: 0 } : layer)),
        status: "Capa de fondo vacía.",
      });
    },
    commitCut: (raw) => {
      const s = get();
      const image = s.image;
      if (!image) {
        set({ status: "Primero abre una hoja." });
        return;
      }
      const simplified = simplify(smooth(raw, 2), 1.5);
      if (simplified.length < 3) {
        set({ status: "El corte necesita un contorno más largo.", draft: [] });
        return;
      }
      if (shoelace(simplified) < 80) {
        set({ status: "Ese corte es demasiado pequeño.", draft: [] });
        return;
      }
      const raster = rasterizePiece(image, simplified, keyOf(s));
      if (raster.w < 2 || raster.h < 2) {
        set({ status: "El corte quedó fuera de la hoja.", draft: [] });
        return;
      }
      const piece: Piece = {
        id: uid(),
        name: `Pieza ${s.pieceSeq}`,
        polygon: simplified,
        dx: 0,
        dy: 0,
        flipX: false,
        ...raster,
        thumb: makeThumb(raster.canvas),
      };
      commit({
        pieces: [...s.pieces, piece],
        selectedPieceId: piece.id,
        pieceSeq: s.pieceSeq + 1,
        tool: "move",
        draft: [],
        status: `${piece.name} lista. Arrástrala para separarla del cuerpo.`,
      });
    },
    reraster: () => {
      const s = get();
      if (!s.image || s.pieces.length === 0) return;
      const key = keyOf(s);
      set({
        pieces: s.pieces.map((piece) => {
          const raster = rasterizePiece(s.image as HTMLImageElement, piece.polygon, key);
          return { ...piece, ...raster, thumb: makeThumb(raster.canvas) };
        }),
      });
    },
    undo: () => {
      const s = get();
      const prev = s.past[s.past.length - 1];
      if (!prev) return;
      const current = snapshot(s);
      set({
        ...materialize(s, prev),
        past: s.past.slice(0, -1),
        future: [...s.future, current],
        draft: [],
        status: "Deshecho.",
      });
    },
    redo: () => {
      const s = get();
      const next = s.future[s.future.length - 1];
      if (!next) return;
      const current = snapshot(s);
      set({
        ...materialize(s, next),
        future: s.future.slice(0, -1),
        past: [...s.past, current].slice(-40),
        draft: [],
        status: "Rehecho.",
      });
    },
    takeSnap: () => snapshot(get()),
    pushPast: (previous) => set((s) => ({ past: [...s.past, previous].slice(-40), future: [] })),
  };
});

export function loadImageSrc(url: string, name: string) {
  const image = new Image();
  if (/^https?:\/\//.test(url)) image.crossOrigin = "anonymous";
  image.onload = () => useStudio.getState().setImage(image, name, null);
  image.onerror = () => useStudio.getState().setStatus("No pude abrir la hoja.");
  image.src = url;
}

export function loadImageFile(file: File) {
  const url = URL.createObjectURL(file);
  const image = new Image();
  image.onload = () => {
    const name = file.name.replace(/\.[^.]+$/, "") || "Hoja";
    useStudio.getState().setImage(image, name, url);
  };
  image.onerror = () => {
    URL.revokeObjectURL(url);
    useStudio.getState().setStatus("Ese archivo no es una imagen que pueda abrir.");
  };
  image.src = url;
}
