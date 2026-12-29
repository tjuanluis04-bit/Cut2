import type { Ink } from "./types";

/** Keep in lockstep with the tokens in src/styles.css. */
export const COLORS = {
  bg: "#141210",
  fg: "#f3efe6",
  muted: "#a3988a",
  paper: "#ebe4d6",
  paper2: "#ddd4c4",
  reg: "#e23d28",
  ink: "#1a1814",
  chalk: "#f3efe6",
} as const;

export const INK_HEX: Record<Ink, string> = {
  ink: COLORS.ink,
  reg: COLORS.reg,
  chalk: COLORS.chalk,
};
