// Optional UI plug points for the active variant. Rules never live here: only presentation the
// generic board cannot express (a status badge on a piece, a highlighted goal square, an extra
// info panel). Leave a field out to get nothing.
import type { ReactNode } from "react";
import type { GameState, Piece, Player, PlayerView, Square } from "../engine";

export type VariantUi = {
  // A small marker drawn over a piece (e.g. a cooldown number).
  pieceBadge?: (view: PlayerView, piece: Piece, square: Square) => ReactNode;
  // Extra class names for a square (style them in src/theme/variant.css).
  squareClassName?: (view: PlayerView, square: Square, piece: Piece | null) => string;
  // Extra content in the side panel under the turn status (e.g. "needs a queen beside the diplomat").
  panel?: (state: GameState, view: PlayerView, viewer: Player | null) => ReactNode;
};

// Atomic Chess: the last capture flashes as an explosion over its square and the eight around
// it. Two alternating class names restart the animation even when two blasts hit one square.
export const VARIANT_UI: VariantUi = {
  squareClassName(view, square) {
    const last = view.moveLog[view.moveLog.length - 1];
    if (!last || !last.captured.length || !last.to) return "";
    const dr = Math.abs(square.row - last.to.row);
    const dc = Math.abs(square.col - last.to.col);
    if (dr > 1 || dc > 1) return "";
    const phase = view.moveLog.length % 2 ? "a" : "b";
    return dr === 0 && dc === 0 ? `blast-center blast-${phase}` : `blast-ring blast-${phase}`;
  }
};
