// Optional UI plug points for the active variant. Rules never live here: only presentation the
// generic board cannot express (a status badge on a piece, a highlighted goal square, an extra
// info panel). Leave a field out to get nothing.
import type { ReactNode } from "react";
import { engine, opponentOf, squareName, type Board, type GameState, type Piece, type Player, type PlayerView, type Square } from "../game";
import { blastThreats } from "./atomic";

export type VariantUi = {
  // A small marker drawn over a piece (e.g. a cooldown number).
  pieceBadge?: (view: PlayerView, piece: Piece, square: Square) => ReactNode;
  // Extra class names for a square (style them in src/theme/variant.css).
  squareClassName?: (view: PlayerView, square: Square, piece: Piece | null) => string;
  // Extra content in the side panel under the turn status (e.g. "needs a queen beside the diplomat").
  panel?: (state: GameState, view: PlayerView, viewer: Player | null) => ReactNode;
};

// Atomic Chess: blast danger warnings and the explosion of the last capture.

// Blast danger for the side to move, worked out once per board.
const dangerCache = new WeakMap<Board, { king: Square | null; squares: Square[] }>();
function danger(view: PlayerView) {
  const cached = dangerCache.get(view.board);
  if (cached) return cached;
  const last = view.moveLog[view.moveLog.length - 1];
  const toMove: Player = last ? opponentOf(last.player) : "white";
  const state = { ...engine.createInitialState(), board: view.board, currentPlayer: toMove, enPassant: null };
  const squares = blastThreats(state, toMove, engine.std);
  let king: Square | null = null;
  view.board.forEach((row, r) => row.forEach((p, c) => {
    if (p && p.kind === "king" && p.player === toMove) king = { row: r, col: c };
  }));
  const result = { king: squares.length ? king : null, squares };
  dangerCache.set(view.board, result);
  return result;
}

export const VARIANT_UI: VariantUi = {
  squareClassName(view, square) {
    const threat = danger(view);
    const warn =
      threat.squares.some((s) => s.row === square.row && s.col === square.col)
        ? "blast-danger"
        : threat.king && threat.king.row === square.row && threat.king.col === square.col
          ? "king-in-danger"
          : "";
    return [warn, explosionClass(view, square)].filter(Boolean).join(" ");
  },

  // The same warning in words, so it does not rely on colour alone.
  panel(state, view, viewer) {
    if (state.status.phase !== "playing" || (viewer && viewer !== state.currentPlayer)) return null;
    const threat = danger(view);
    if (!threat.squares.length) return null;
    const names = threat.squares.map(squareName);
    const list = names.length > 1 ? `${names.slice(0, -1).join(", ")} or ${names[names.length - 1]}` : names[0];
    return (
      <p className="blast-warning" role="status">
        Blast danger: an enemy capture on {list} would blow up your king. That is not check, so nothing forces you to stop it.
      </p>
    );
  }
};

// The last capture flashes as an explosion over its square and the eight around it. Two
// alternating class names restart the animation even when two blasts hit one square.
function explosionClass(view: PlayerView, square: Square): string {
  const last = view.moveLog[view.moveLog.length - 1];
  if (!last || !last.captured.length || !last.to) return "";
  const dr = Math.abs(square.row - last.to.row);
  const dc = Math.abs(square.col - last.to.col);
  if (dr > 1 || dc > 1) return "";
  const phase = view.moveLog.length % 2 ? "a" : "b";
  return dr === 0 && dc === 0 ? `blast-center blast-${phase}` : `blast-ring blast-${phase}`;
}
