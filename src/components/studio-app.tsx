import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  IconDuplicate,
  IconEye,
  IconEyeOff,
  IconFit,
  IconFlip,
  IconHand,
  IconImage,
  IconLasso,
  IconMirror,
  IconMove,
  IconNodes,
  IconPen,
  IconRedo,
  IconSplit,
  IconTrash,
  IconUndo,
  IconZoomIn,
  IconZoomOut,
  Mark,
} from "@/components/icons";
import { Stage } from "@/components/stage";
import { downloadBackground, downloadSelectedPiece, downloadZip } from "@/studio/export";
import { loadImageFile, loadImageSrc, useStudio } from "@/studio/store";
import type { Ink, Tool } from "@/studio/types";

const TOOLS: { id: Tool; label: string; hint: string; icon: ReactNode }[] = [
  { id: "move", label: "Mover", hint: "Separar piezas (V)", icon: <IconMove /> },
  { id: "lasso", label: "Lazo", hint: "Cortar a mano (C)", icon: <IconLasso /> },
  { id: "poly", label: "Puntos", hint: "Corte preciso (P)", icon: <IconNodes /> },
  { id: "draw", label: "Dibujo", hint: "Fondo (B)", icon: <IconPen /> },
  { id: "hand", label: "Mano", hint: "Mover la vista (H)", icon: <IconHand /> },
];

const INKS: { id: Ink; label: string }[] = [
  { id: "reg", label: "Registro" },
  { id: "chalk", label: "Tiza" },
  { id: "ink", label: "Tinta" },
];

function ToolButton({ id, label, hint, icon }: (typeof TOOLS)[number]) {
  const active = useStudio((s) => s.tool === id);
  return (
    <button
      type="button"
      className="tool"
      aria-pressed={active}
      aria-label={label}
      title={hint}
      onClick={() => useStudio.getState().setTool(id)}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

function Inspector() {
  const pieces = useStudio((s) => s.pieces);
  const selectedId = useStudio((s) => s.selectedPieceId);
  const layers = useStudio((s) => s.layers);
  const activeLayerId = useStudio((s) => s.activeLayerId);
  const strokeWidth = useStudio((s) => s.strokeWidth);
  const ink = useStudio((s) => s.ink);
  const symmetry = useStudio((s) => s.symmetry);
  const sheetOpacity = useStudio((s) => s.sheetOpacity);
  const drawBehind = useStudio((s) => s.drawBehind);
  const keyEnabled = useStudio((s) => s.keyEnabled);
  const keyColor = useStudio((s) => s.keyColor);
  const keyTolerance = useStudio((s) => s.keyTolerance);
  const keyDepth = useStudio((s) => s.keyDepth);
  const picking = useStudio((s) => s.picking);
  const imageName = useStudio((s) => s.imageName);
  const selected = pieces.find((piece) => piece.id === selectedId) ?? null;

  return (
    <div className="inspector">
      <section>
        <div className="section-head">
          <h2>Piezas</h2>
          <span className="count">{pieces.length}</span>
        </div>
        {imageName && <p className="quiet">{imageName}</p>}
        {pieces.length === 0 ? (
          <p className="quiet">Todavía no hay cortes. El lazo cierra la pieza al soltar.</p>
        ) : (
          <ul className="piece-list">
            {pieces.map((piece, index) => (
              <li key={piece.id}>
                <button
                  type="button"
                  className="piece"
                  aria-pressed={piece.id === selectedId}
                  onClick={() => useStudio.getState().selectPiece(piece.id)}
                >
                  <img
                    src={piece.thumb}
                    alt=""
                    className={piece.flipX ? "thumb flip" : "thumb"}
                  />
                  <span>
                    <strong>
                      {index + 1}. {piece.name}
                    </strong>
                    <em>{piece.flipX ? "Espejo" : "Original"}</em>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {selected && (
          <div className="piece-actions">
            <label className="field">
              Nombre
              <input
                className="text-input"
                value={selected.name}
                onChange={(event) => useStudio.getState().renamePiece(selected.id, event.target.value)}
              />
            </label>
            <div className="btn-row">
              <button type="button" className="btn" onClick={() => useStudio.getState().separatePiece(selected.id)}>
                <IconSplit /> Separar
              </button>
              <button type="button" className="btn" onClick={() => useStudio.getState().flipPiece(selected.id)}>
                <IconFlip /> Voltear
              </button>
              <button type="button" className="btn" onClick={() => void downloadSelectedPiece()}>
                PNG
              </button>
              <button type="button" className="btn danger" onClick={() => useStudio.getState().deletePiece(selected.id)}>
                <IconTrash />
              </button>
            </div>
          </div>
        )}
      </section>

      <section>
        <div className="section-head">
          <h2>Fondo</h2>
        </div>
        <label className="field">
          Grosor
          <span className="value">{strokeWidth}px</span>
          <input
            type="range"
            min={1}
            max={48}
            value={strokeWidth}
            aria-label="Grosor del trazo"
            onChange={(event) => useStudio.getState().setStrokeWidth(Number(event.target.value))}
          />
        </label>
        <div className="ink-row" role="group" aria-label="Color del trazo">
          {INKS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={ink === item.id ? "ink on" : "ink"}
              aria-pressed={ink === item.id}
              onClick={() => useStudio.getState().setInk(item.id)}
            >
              <i className={`dot dot-${item.id}`} />
              {item.label}
            </button>
          ))}
        </div>
        <label className="check">
          <input
            type="checkbox"
            checked={symmetry}
            onChange={(event) => useStudio.getState().setSymmetry(event.target.checked)}
          />
          Simetría al dibujar
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={drawBehind}
            onChange={(event) => useStudio.getState().setDrawBehind(event.target.checked)}
          />
          Detrás de la hoja
        </label>
        <div className="btn-row">
          <button type="button" className="btn" onClick={() => useStudio.getState().duplicateLayer(false)}>
            <IconDuplicate /> Duplicar
          </button>
          <button type="button" className="btn" onClick={() => useStudio.getState().flipLayer()}>
            <IconMirror /> Espejo
          </button>
          <button type="button" className="btn" onClick={() => useStudio.getState().duplicateLayer(true)}>
            <IconMirror /> Duplicar en espejo
          </button>
          <button type="button" className="btn" onClick={() => useStudio.getState().clearLayer()}>
            Vaciar
          </button>
        </div>
        <ul className="layer-list">
          {layers.map((layer) => (
            <li key={layer.id} className={layer.id === activeLayerId ? "layer on" : "layer"}>
              <button type="button" onClick={() => useStudio.getState().selectLayer(layer.id)}>
                {layer.name}
                {layer.flipX && !layer.name.toLowerCase().includes("espejo") ? " · espejo" : ""}
              </button>
              <button
                type="button"
                aria-label={layer.visible ? "Ocultar capa" : "Mostrar capa"}
                onClick={() => useStudio.getState().toggleLayerVisible(layer.id)}
              >
                {layer.visible ? <IconEye /> : <IconEyeOff />}
              </button>
              <button type="button" aria-label="Eliminar capa" onClick={() => useStudio.getState().deleteLayer(layer.id)}>
                <IconTrash />
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <div className="section-head">
          <h2>Hoja</h2>
        </div>
        <label className="field">
          Opacidad
          <span className="value">{Math.round(sheetOpacity * 100)}%</span>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(sheetOpacity * 100)}
            aria-label="Opacidad de la hoja"
            onChange={(event) => useStudio.getState().setSheetOpacity(Number(event.target.value) / 100)}
          />
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={keyEnabled}
            onChange={(event) => useStudio.getState().setKeyEnabled(event.target.checked)}
          />
          Limpiar borde del corte
        </label>
        <p className="quiet">Quita el color de fondo solo junto al borde, para no comerse la ropa negra.</p>
        <div className="btn-row">
          <button
            type="button"
            className={picking ? "btn btn-primary" : "btn"}
            onClick={() => useStudio.getState().setPicking(!picking)}
          >
            <i className="swatch" style={{ background: `rgb(${keyColor.r} ${keyColor.g} ${keyColor.b})` }} />
            Tomar color
          </button>
        </div>
        <label className="field">
          Tolerancia
          <span className="value">{keyTolerance}</span>
          <input
            type="range"
            min={0}
            max={90}
            value={keyTolerance}
            aria-label="Tolerancia del color"
            onChange={(event) => useStudio.getState().setKeyTolerance(Number(event.target.value))}
          />
        </label>
        <label className="field">
          Profundidad
          <span className="value">{keyDepth}px</span>
          <input
            type="range"
            min={1}
            max={48}
            value={keyDepth}
            aria-label="Profundidad del limpiado"
            onChange={(event) => useStudio.getState().setKeyDepth(Number(event.target.value))}
          />
        </label>
      </section>
    </div>
  );
}

export function StudioApp() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [menu, setMenu] = useState(false);
  const [panel, setPanel] = useState(false);
  const [busy, setBusy] = useState(false);
  const status = useStudio((s) => s.status);
  const draft = useStudio((s) => s.draft.length);
  const canUndo = useStudio((s) => s.past.length > 0);
  const canRedo = useStudio((s) => s.future.length > 0);
  const scale = useStudio((s) => s.view.scale);

  useEffect(() => {
    loadImageSrc("/demo/turnaround.png", "Hoja de ejemplo");
  }, []);

  useEffect(() => {
    return useStudio.subscribe((state, prev) => {
      if (state.pieces.length > prev.pieces.length && window.innerWidth < 1024) setPanel(true);
    });
  }, []);

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const file = [...(event.clipboardData?.files ?? [])].find((item) => item.type.startsWith("image/"));
      if (file) loadImageFile(file);
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, []);

  const run = async (task: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setMenu(false);
    try {
      await task();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className={panel ? "app-shell panel-open" : "app-shell"}
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        const file = [...event.dataTransfer.files].find((item) => item.type.startsWith("image/"));
        if (file) loadImageFile(file);
        else useStudio.getState().setStatus("Suelta un PNG, JPG o WebP.");
      }}
    >
      <header className="topbar">
        <div className="brand">
          <Mark className="mark" />
          <div>
            <h1>Troquel</h1>
            <p>Cortes para animación 2D</p>
          </div>
        </div>
        <div className="top-actions">
          <button type="button" className="btn icon-btn" aria-label="Deshacer" disabled={!canUndo} onClick={() => useStudio.getState().undo()}>
            <IconUndo />
          </button>
          <button type="button" className="btn icon-btn" aria-label="Rehacer" disabled={!canRedo} onClick={() => useStudio.getState().redo()}>
            <IconRedo />
          </button>
          <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
            <IconImage />
            <span>Abrir</span>
          </button>
          <button type="button" className="btn" onClick={() => loadImageSrc("/demo/turnaround.png", "Hoja de ejemplo")}>
            <Mark />
            <span>Ejemplo</span>
          </button>
          <div className="export">
            <button
              type="button"
              className="btn btn-primary"
              aria-expanded={menu}
              disabled={busy}
              onClick={() => setMenu((open) => !open)}
            >
              <span>{busy ? "Exportando" : "Exportar"}</span>
            </button>
            {menu && (
              <div className="menu" role="menu">
                <button type="button" onClick={() => void run(downloadSelectedPiece)}>
                  PNG de la pieza
                </button>
                <button type="button" onClick={() => void run(downloadZip)}>
                  ZIP de todas las piezas
                </button>
                <button type="button" onClick={() => void run(downloadBackground)}>
                  PNG del fondo
                </button>
              </div>
            )}
          </div>
        </div>
        <input
          ref={fileRef}
          className="sr-only"
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) loadImageFile(file);
            event.target.value = "";
          }}
        />
      </header>

      <div className="workspace">
        <nav className="rail" aria-label="Herramientas">
          {TOOLS.map((tool) => (
            <ToolButton key={tool.id} {...tool} />
          ))}
        </nav>
        <div className="stage-col">
          <div className="pegbar" aria-hidden="true">
            {Array.from({ length: 9 }, (_, index) => (
              <span key={index} className="peg" />
            ))}
          </div>
          <Stage />
          <footer className="statusbar">
            <p>{status}</p>
            <div className="zoom-chip">
              <button
                type="button"
                aria-label="Alejar"
                onClick={() => {
                  const frame = document.querySelector(".stage-frame");
                  if (!frame) return;
                  const studio = useStudio.getState();
                  studio.zoomAt(frame.clientWidth / 2, frame.clientHeight / 2, studio.view.scale / 1.2);
                }}
              >
                <IconZoomOut />
              </button>
              <span>{Math.round(scale * 100)}%</span>
              <button
                type="button"
                aria-label="Acercar"
                onClick={() => {
                  const frame = document.querySelector(".stage-frame");
                  if (!frame) return;
                  const studio = useStudio.getState();
                  studio.zoomAt(frame.clientWidth / 2, frame.clientHeight / 2, studio.view.scale * 1.2);
                }}
              >
                <IconZoomIn />
              </button>
              <button
                type="button"
                aria-label="Ajustar a la hoja"
                onClick={() => {
                  const frame = document.querySelector(".stage-frame");
                  if (frame) useStudio.getState().fitTo(frame.clientWidth, frame.clientHeight);
                }}
              >
                <IconFit />
              </button>
            </div>
            {draft >= 3 && (
              <button type="button" className="btn btn-primary" onClick={() => useStudio.getState().commitCut(useStudio.getState().draft)}>
                Cerrar corte
              </button>
            )}
          </footer>
        </div>
        <aside className="side" aria-label="Piezas y fondo">
          <Inspector />
        </aside>
      </div>

      <div className="mobile-tools">
        {TOOLS.map((tool) => (
          <ToolButton key={tool.id} {...tool} />
        ))}
        <button type="button" className="tool" aria-pressed={panel} onClick={() => setPanel((open) => !open)}>
          <IconSplit />
          <span>Piezas</span>
        </button>
      </div>
    </div>
  );
}
