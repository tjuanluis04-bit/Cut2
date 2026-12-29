import { canvasPngBytes, drawingBlob, pieceExportCanvas } from "./raster";
import { useStudio } from "./store";
import { saveBlob, slug, zipStore } from "./zip";

export async function downloadSelectedPiece() {
  const studio = useStudio.getState();
  const piece =
    studio.pieces.find((item) => item.id === studio.selectedPieceId) ?? studio.pieces.at(-1);
  if (!piece) {
    studio.setStatus("Corta una pieza antes de exportar el PNG.");
    return;
  }
  const blob = await new Promise<Blob | null>((resolve) =>
    pieceExportCanvas(piece).toBlob(resolve, "image/png"),
  );
  if (!blob) return;
  saveBlob(blob, `${slug(piece.name)}.png`);
  studio.setStatus(`${piece.name} descargada en PNG transparente.`);
}

export async function downloadZip() {
  const studio = useStudio.getState();
  if (!studio.pieces.length) {
    studio.setStatus("Todavía no hay piezas para el ZIP.");
    return;
  }
  const files: { name: string; data: Uint8Array }[] = [];
  for (let i = 0; i < studio.pieces.length; i++) {
    const piece = studio.pieces[i];
    files.push({
      name: `${String(i + 1).padStart(2, "0")}-${slug(piece.name)}.png`,
      data: await canvasPngBytes(pieceExportCanvas(piece)),
    });
  }
  const background = await drawingBlob(studio.layers, studio.image);
  if (background) {
    files.push({ name: "fondo.png", data: new Uint8Array(await background.arrayBuffer()) });
  }
  saveBlob(zipStore(files), "troquel-piezas.zip");
  studio.setStatus(background ? "ZIP con las piezas y el fondo." : "ZIP con las piezas.");
}

export async function downloadBackground() {
  const studio = useStudio.getState();
  const background = await drawingBlob(studio.layers, studio.image);
  if (!background) {
    studio.setStatus("Dibuja en el fondo antes de exportarlo.");
    return;
  }
  saveBlob(background, "fondo.png");
  studio.setStatus("Fondo exportado en PNG transparente.");
}
