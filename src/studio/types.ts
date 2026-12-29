export type Point = { x: number; y: number };

export type Ink = "ink" | "reg" | "chalk";

export type Tool = "hand" | "move" | "lasso" | "poly" | "draw";

export type View = { scale: number; x: number; y: number };

export type RGB = { r: number; g: number; b: number };

export type Stroke = {
  id: string;
  points: Point[];
  width: number;
  ink: Ink;
};

export type DrawLayer = {
  id: string;
  name: string;
  strokes: Stroke[];
  dx: number;
  dy: number;
  flipX: boolean;
  visible: boolean;
};

export type PieceMeta = {
  id: string;
  name: string;
  polygon: Point[];
  dx: number;
  dy: number;
  flipX: boolean;
  minX: number;
  minY: number;
  w: number;
  h: number;
};

export type Piece = PieceMeta & {
  canvas: HTMLCanvasElement;
  thumb: string;
};

export type KeySettings = {
  enabled: boolean;
  color: RGB;
  tolerance: number;
  depth: number;
};

export type Snap = {
  layers: DrawLayer[];
  pieces: PieceMeta[];
  selectedPieceId: string | null;
  activeLayerId: string;
};
