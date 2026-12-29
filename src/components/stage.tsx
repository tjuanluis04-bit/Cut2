import { useEffect, useRef } from "react";
import { COLORS, INK_HEX } from "@/studio/colors";
import { dist, hitLayer, hitPiece, pieceOutline } from "@/studio/geometry";
import { paintLayers, sampleImage, traceStroke } from "@/studio/raster";
import { useStudio, type StudioState } from "@/studio/store";
import type { Point, Snap } from "@/studio/types";

type Drag =
  | { kind: "piece"; id: string; last: Point; moved: boolean; snap: Snap }
  | { kind: "layer"; id: string; last: Point; moved: boolean; snap: Snap }
  | { kind: "pan"; lastX: number; lastY: number }
  | null;

type Live = {
  pointers: Map<number, { x: number; y: number }>;
  pinch: { dist: number; scale: number } | null;
  lasso: Point[];
  draw: Point[];
  drag: Drag;
  hover: Point | null;
  space: boolean;
  down: { x: number; y: number } | null;
};

function paintChecker(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const cell = 14;
  ctx.fillStyle = COLORS.paper;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = COLORS.paper2;
  for (let y = 0; y < h; y += cell) {
    const offset = (Math.floor(y / cell) % 2) * cell;
    for (let x = offset; x < w; x += cell * 2) ctx.fillRect(x, y, cell, cell);
  }
}

function cursorFor(state: StudioState, live: Live) {
  if (live.drag?.kind === "pan" || live.drag?.kind === "piece") return "grabbing";
  if (live.space || state.tool === "hand") return "grab";
  if (state.picking) return "crosshair";
  if (state.tool === "move") return "grab";
  return "crosshair";
}

export function Stage() {
  const frameRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const live = useRef<Live>({
    pointers: new Map(),
    pinch: null,
    lasso: [],
    draw: [],
    drag: null,
    hover: null,
    space: false,
    down: null,
  });
  const size = useRef({ w: 1, h: 1, dpr: 1 });
  const fitted = useRef(false);
  const image = useStudio((s) => s.image);

  useEffect(() => {
    const frame = frameRef.current;
    const canvas = canvasRef.current;
    if (!frame || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const screenToImage = (sx: number, sy: number): Point => {
      const view = useStudio.getState().view;
      return { x: (sx - view.x) / view.scale, y: (sy - view.y) / view.scale };
    };

    const localPoint = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    };

    const draw = () => {
      const { w, h, dpr } = size.current;
      const state = useStudio.getState();
      const view = state.view;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      paintChecker(ctx, w, h);
      ctx.setTransform(dpr * view.scale, 0, 0, dpr * view.scale, dpr * view.x, dpr * view.y);
      if (state.drawBehind) paintLayers(ctx, state.layers);
      if (state.image && state.sheetOpacity > 0) {
        ctx.save();
        ctx.globalAlpha = state.sheetOpacity;
        ctx.drawImage(state.image, 0, 0);
        ctx.restore();
      }
      if (!state.drawBehind) paintLayers(ctx, state.layers);
      for (const piece of state.pieces) {
        ctx.save();
        ctx.translate(piece.minX + piece.dx, piece.minY + piece.dy);
        if (piece.flipX) {
          ctx.translate(piece.w, 0);
          ctx.scale(-1, 1);
        }
        ctx.drawImage(piece.canvas, 0, 0);
        ctx.restore();
        const outline = pieceOutline(piece);
        if (!outline.length) continue;
        ctx.beginPath();
        ctx.moveTo(outline[0].x, outline[0].y);
        for (let i = 1; i < outline.length; i++) ctx.lineTo(outline[i].x, outline[i].y);
        ctx.closePath();
        const selected = piece.id === state.selectedPieceId;
        ctx.strokeStyle = selected ? COLORS.reg : "rgba(243, 239, 230, 0.92)";
        ctx.lineWidth = (selected ? 2.5 : 1.3) / view.scale;
        ctx.stroke();
      }
      const draft = live.current.lasso.length ? live.current.lasso : state.draft;
      if (draft.length) {
        ctx.beginPath();
        ctx.moveTo(draft[0].x, draft[0].y);
        for (let i = 1; i < draft.length; i++) ctx.lineTo(draft[i].x, draft[i].y);
        if (draft.length > 2) ctx.lineTo(draft[0].x, draft[0].y);
        ctx.strokeStyle = COLORS.reg;
        ctx.fillStyle = "rgba(226, 61, 40, 0.16)";
        ctx.lineWidth = 1.7 / view.scale;
        if (draft.length > 2) ctx.fill();
        ctx.stroke();
        if (state.tool === "poly") {
          ctx.fillStyle = COLORS.reg;
          for (const point of draft) {
            ctx.beginPath();
            ctx.arc(point.x, point.y, 3.4 / view.scale, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      if (live.current.draw.length) {
        ctx.strokeStyle = INK_HEX[state.ink];
        traceStroke(ctx, live.current.draw, state.strokeWidth);
      }
      if ((state.tool === "draw" || live.current.draw.length) && live.current.hover) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const hx = view.x + live.current.hover.x * view.scale;
        const hy = view.y + live.current.hover.y * view.scale;
        ctx.beginPath();
        ctx.arc(hx, hy, Math.max(1, (state.strokeWidth * view.scale) / 2), 0, Math.PI * 2);
        ctx.strokeStyle = INK_HEX[state.ink];
        ctx.lineWidth = 1.25;
        ctx.stroke();
      }
      canvas.style.cursor = cursorFor(state, live.current);
    };

    const resize = () => {
      const rect = frame.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(1, rect.width);
      const h = Math.max(1, rect.height);
      size.current = { w, h, dpr };
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      const state = useStudio.getState();
      if (!fitted.current && state.image && w > 40 && h > 40) {
        state.fitTo(w, h);
        fitted.current = true;
      }
      draw();
    };

    const observer = new ResizeObserver(resize);
    observer.observe(frame);
    const unsubscribe = useStudio.subscribe((state, prev) => {
      if (state.image !== prev.image) {
        fitted.current = false;
        const { w, h } = size.current;
        if (state.image && w > 40 && h > 40) {
          useStudio.getState().fitTo(w, h);
          fitted.current = true;
        }
      }
      draw();
    });
    resize();

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const point = localPoint(event as unknown as PointerEvent);
      const state = useStudio.getState();
      state.zoomAt(point.x, point.y, state.view.scale * Math.exp(-event.deltaY * 0.0014));
    };

    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) {
        return;
      }
      const state = useStudio.getState();
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) state.redo();
        else state.undo();
        return;
      }
      if (event.code === "Space") {
        event.preventDefault();
        live.current.space = true;
        draw();
        return;
      }
      const tools: Record<string, StudioState["tool"]> = {
        v: "move",
        c: "lasso",
        p: "poly",
        b: "draw",
        h: "hand",
      };
      const nextTool = tools[event.key.toLowerCase()];
      if (nextTool && !event.metaKey && !event.ctrlKey && !event.altKey) {
        state.setTool(nextTool);
        return;
      }
      if (event.key === "[") state.setStrokeWidth(state.strokeWidth - 1);
      if (event.key === "]") state.setStrokeWidth(state.strokeWidth + 1);
      if (event.key === "Escape") {
        live.current.lasso = [];
        live.current.draw = [];
        state.setDraft([]);
        state.setPicking(false);
        draw();
      }
      if (event.key === "Enter" && state.tool === "poly" && state.draft.length >= 3) state.commitCut(state.draft);
      if ((event.key === "Delete" || event.key === "Backspace") && state.selectedPieceId) {
        event.preventDefault();
        state.deletePiece(state.selectedPieceId);
      }
      const arrows = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"];
      if (state.selectedPieceId && arrows.includes(event.key)) {
        event.preventDefault();
        const step = event.shiftKey ? 10 : 1;
        const dx = event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0;
        const dy = event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0;
        state.nudgePiece(state.selectedPieceId, dx, dy, true);
      }
    };

    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === "Space") {
        live.current.space = false;
        draw();
      }
    };

    const onDown = (event: PointerEvent) => {
      if (event.button === 2) return;
      canvas.setPointerCapture(event.pointerId);
      const screen = localPoint(event);
      live.current.pointers.set(event.pointerId, screen);
      if (live.current.pointers.size >= 2) {
        const [a, b] = [...live.current.pointers.values()];
        live.current.pinch = {
          dist: Math.hypot(a.x - b.x, a.y - b.y) || 1,
          scale: useStudio.getState().view.scale,
        };
        live.current.lasso = [];
        live.current.draw = [];
        live.current.drag = null;
        live.current.down = null;
        return;
      }
      const state = useStudio.getState();
      const imagePoint = screenToImage(screen.x, screen.y);
      live.current.down = screen;
      if (event.button === 1 || state.tool === "hand" || live.current.space) {
        live.current.drag = { kind: "pan", lastX: event.clientX, lastY: event.clientY };
        return;
      }
      if (state.picking && state.image) {
        state.setKeyColor(sampleImage(state.image, imagePoint.x, imagePoint.y));
        state.setStatus("Color de borde tomado. Activa limpiar borde para usarlo.");
        return;
      }
      if (state.tool === "lasso") {
        live.current.lasso = [imagePoint];
        draw();
        return;
      }
      if (state.tool === "draw") {
        live.current.draw = [imagePoint];
        draw();
        return;
      }
      if (state.tool === "poly") return;
      const piece = [...state.pieces].reverse().find((item) => hitPiece(item, imagePoint));
      if (piece) {
        const snap = state.takeSnap();
        state.selectPiece(piece.id);
        live.current.drag = { kind: "piece", id: piece.id, last: imagePoint, moved: false, snap };
        return;
      }
      const layer = [...state.layers].reverse().find((item) => hitLayer(item, imagePoint));
      if (layer) {
        const snap = state.takeSnap();
        state.selectLayer(layer.id);
        live.current.drag = { kind: "layer", id: layer.id, last: imagePoint, moved: false, snap };
        return;
      }
      state.selectPiece(null);
    };

    const onMove = (event: PointerEvent) => {
      const screen = localPoint(event);
      if (live.current.pointers.has(event.pointerId)) live.current.pointers.set(event.pointerId, screen);
      const state = useStudio.getState();
      const imagePoint = screenToImage(screen.x, screen.y);
      live.current.hover = imagePoint;
      if (live.current.pointers.size >= 2 && live.current.pinch) {
        const [a, b] = [...live.current.pointers.values()];
        const distNow = Math.hypot(a.x - b.x, a.y - b.y) || 1;
        state.zoomAt(
          (a.x + b.x) / 2,
          (a.y + b.y) / 2,
          live.current.pinch.scale * (distNow / live.current.pinch.dist),
        );
        return;
      }
      const drag = live.current.drag;
      if (drag?.kind === "pan") {
        state.setView({
          ...state.view,
          x: state.view.x + (event.clientX - drag.lastX),
          y: state.view.y + (event.clientY - drag.lastY),
        });
        drag.lastX = event.clientX;
        drag.lastY = event.clientY;
        return;
      }
      if (drag?.kind === "piece") {
        const dx = imagePoint.x - drag.last.x;
        const dy = imagePoint.y - drag.last.y;
        if (dx || dy) {
          drag.moved = true;
          state.movePieceBy(drag.id, dx, dy);
          drag.last = imagePoint;
        }
        return;
      }
      if (drag?.kind === "layer") {
        const dx = imagePoint.x - drag.last.x;
        const dy = imagePoint.y - drag.last.y;
        if (dx || dy) {
          drag.moved = true;
          state.moveLayerBy(drag.id, dx, dy);
          drag.last = imagePoint;
        }
        return;
      }
      if (state.tool === "lasso" && live.current.lasso.length && event.buttons) {
        const last = live.current.lasso[live.current.lasso.length - 1];
        if (dist(last, imagePoint) >= 1.35 / state.view.scale) live.current.lasso.push(imagePoint);
        draw();
        return;
      }
      if (state.tool === "draw" && live.current.draw.length && event.buttons) {
        const last = live.current.draw[live.current.draw.length - 1];
        if (dist(last, imagePoint) >= 1 / state.view.scale) live.current.draw.push(imagePoint);
        draw();
        return;
      }
      if (state.tool === "draw") draw();
    };

    const onUp = (event: PointerEvent) => {
      const screen = localPoint(event);
      live.current.pointers.delete(event.pointerId);
      if (live.current.pointers.size < 2) live.current.pinch = null;
      const state = useStudio.getState();
      const drag = live.current.drag;
      if (drag?.kind === "piece" || drag?.kind === "layer") {
        if (drag.moved) state.pushPast(drag.snap);
        live.current.drag = null;
        if (drag.kind === "piece" && drag.moved) state.setStatus("Pieza separada. Exporta el PNG cuando el corte te sirva.");
        return;
      }
      if (drag?.kind === "pan") {
        live.current.drag = null;
        return;
      }
      if (state.tool === "lasso" && live.current.lasso.length) {
        const path = live.current.lasso;
        live.current.lasso = [];
        if (path.length >= 8) state.commitCut(path);
        else state.setStatus("Mantén pulsado y rodea la parte. Para un corte fino usa Puntos.");
        draw();
        return;
      }
      if (state.tool === "draw" && live.current.draw.length) {
        const path = live.current.draw;
        live.current.draw = [];
        state.addStroke(path.length === 1 ? [path[0], { x: path[0].x + 0.2, y: path[0].y }] : path);
        draw();
        return;
      }
      if (state.tool === "poly" && live.current.down) {
        const moved = Math.hypot(screen.x - live.current.down.x, screen.y - live.current.down.y);
        if (moved < 6) {
          const imagePoint = screenToImage(screen.x, screen.y);
          const draft = state.draft;
          if (draft.length >= 3 && dist(imagePoint, draft[0]) * state.view.scale < 14) state.commitCut(draft);
          else state.setDraft([...draft, imagePoint]);
        }
      }
      live.current.down = null;
    };

    const onCancel = (event: PointerEvent) => {
      live.current.pointers.delete(event.pointerId);
      live.current.pinch = null;
      live.current.lasso = [];
      live.current.draw = [];
      live.current.drag = null;
      live.current.down = null;
      draw();
    };

    canvas.addEventListener("wheel", onWheel, { passive: false });
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onCancel);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      observer.disconnect();
      unsubscribe();
      canvas.removeEventListener("wheel", onWheel);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onCancel);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);

  return (
    <div className="stage-frame" ref={frameRef}>
      <canvas ref={canvasRef} className="stage-canvas" />
      <div className="reg-marks" aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
      </div>
      {!image && (
        <div className="stage-empty">
          <p>Suelta un PNG aquí o abre la hoja de ejemplo.</p>
        </div>
      )}
    </div>
  );
}
