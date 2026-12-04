// Captured pieces for the player bars.
import { PIECE_POINTS, engine, type Board, type PieceKind, type Player } from "./game";

// Captures are counted against the starting position, not read from the move log: an atomic
// blast removes pieces the log never names, and Horde starts with unequal material.
type Counts = Record<PieceKind, number>;
function counts(board: Board, player: Player): Counts {
  const c: Counts = { king: 0, queen: 0, rook: 0, bishop: 0, knight: 0, pawn: 0 };
  for (const row of board) for (const piece of row) if (piece && piece.player === player) c[piece.kind] += 1;
  return c;
}
const START = engine.createInitialState().board;
const START_COUNTS: Record<Player, Counts> = { white: counts(START, "white"), black: counts(START, "black") };
const points = (c: Counts) => (Object.keys(c) as PieceKind[]).reduce((sum, kind) => sum + c[kind] * PIECE_POINTS[kind], 0);

// Material `player` has gained or lost since the start (promotions gain, captures lose).
export function materialChange(board: Board, player: Player): number {
  return points(counts(board, player)) - points(START_COUNTS[player]);
}

// The pieces `player` has lost since the start. A promoted piece stands in for one lost pawn.
export function piecesLost(board: Board, player: Player): PieceKind[] {
  const now = counts(board, player);
  const start = START_COUNTS[player];
  const out: PieceKind[] = [];
  let promoted = 0;
  for (const kind of ["queen", "rook", "bishop", "knight"] as PieceKind[]) {
    const missing = start[kind] - now[kind];
    if (missing > 0) out.push(...Array<PieceKind>(missing).fill(kind));
    else promoted -= missing;
  }
  const pawns = start.pawn - now.pawn - promoted;
  if (pawns > 0) out.push(...Array<PieceKind>(pawns).fill("pawn"));
  return out;
}
