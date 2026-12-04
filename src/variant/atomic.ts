// ATOMIC CHESS. Every capture is an explosion: the capturing piece, the captured piece and every
// piece other than a pawn on the eight squares around the capture square are removed. Blow up the
// enemy king to win (checkmate also wins).
//
// Rules as played on the main chess servers:
// - Kings cannot capture (the explosion would take them too).
// - A move that would explode your own king is illegal, even if it also explodes the enemy king.
// - A move that explodes the enemy king is legal even if it leaves your king attacked: the game
//   is over first.
// - Connected kings: while the two kings stand next to each other, neither can be in check,
//   because capturing a king would explode the capturer's own king.
// - En passant explodes around the square the capturing pawn lands on.
// - Being next to a piece that can be captured is not check. Watch out for it anyway.
import {
  BOARD_SIZE,
  defineVariant,
  findKind,
  opponentOf,
  playerName,
  type Board,
  type GameState,
  type Move,
  type Player,
  type Square,
  type StdRules
} from "../engine";

const adjacent = (a: Square, b: Square) => Math.max(Math.abs(a.row - b.row), Math.abs(a.col - b.col)) === 1;

// The eight squares around `center` that are on the board.
export function blastSquares(center: Square): Square[] {
  const out: Square[] = [];
  for (let dr = -1; dr <= 1; dr += 1) {
    for (let dc = -1; dc <= 1; dc += 1) {
      if (!dr && !dc) continue;
      const row = center.row + dr;
      const col = center.col + dc;
      if (row >= 0 && row < BOARD_SIZE && col >= 0 && col < BOARD_SIZE) out.push({ row, col });
    }
  }
  return out;
}

// Removes the capturing piece and every non-pawn around the capture square, after the ordinary
// move has been played. Castling rights die with the king or rook they belong to.
export function explode(state: GameState, move: Move): GameState {
  if (!move.captures.length) return state;
  const board: Board = state.board.map((row) => row.slice());
  const removed: Square[] = [move.to];
  board[move.to.row][move.to.col] = null;
  for (const square of blastSquares(move.to)) {
    const piece = board[square.row][square.col];
    if (piece && piece.kind !== "pawn") {
      board[square.row][square.col] = null;
      removed.push(square);
    }
  }
  let castling = state.castling;
  const lose = (player: Player, side: "kingSide" | "queenSide") => {
    if (castling[player][side]) castling = { ...castling, [player]: { ...castling[player], [side]: false } };
  };
  for (const square of removed) {
    const home: Player | null = square.row === BOARD_SIZE - 1 ? "white" : square.row === 0 ? "black" : null;
    if (!home) continue;
    if (square.col === 0) lose(home, "queenSide");
    if (square.col === BOARD_SIZE - 1) lose(home, "kingSide");
    if (square.col === 4) {
      lose(home, "kingSide");
      lose(home, "queenSide");
    }
  }
  return { ...state, board, castling };
}

const kingOf = (state: GameState, player: Player) => findKind(state.board, player, "king");

// Captures the opponent could make right now whose explosion would destroy `player`'s king.
// Not check (nothing forces you to answer), so the UI shows them as a warning.
export function blastThreats(state: GameState, player: Player, std: StdRules): Square[] {
  const king = kingOf(state, player);
  if (!king) return [];
  const enemy = opponentOf(player);
  const probe = { ...state, currentPlayer: enemy, enPassant: state.currentPlayer === enemy ? state.enPassant : null };
  const out: Square[] = [];
  for (const move of std.legalMoves(probe, enemy)) {
    if (!move.captures.length) continue;
    // A capture on the king itself is ordinary check; this is the blast from next door.
    const hitsKing = adjacent(move.to, king);
    if (hitsKing && !out.some((sq) => sq.row === move.to.row && sq.col === move.to.col)) out.push(move.to);
  }
  return out;
}

// Own non-pawn pieces next to a king: each one is a fuse an enemy capture can light.
function fuses(board: Board, king: Square | null): number {
  if (!king) return 0;
  return blastSquares(king).filter((s) => {
    const p = board[s.row][s.col];
    return p && p.kind !== "pawn" && p.kind !== "king";
  }).length;
}

export const atomicChess = defineVariant({
  id: "atomic-chess",
  name: "Atomic Chess",
  tagline: "Foundry Chess",
  summary: "Every capture is an explosion. Blow up the enemy king to win, and keep your own clear of the blast.",
  rules: [
    {
      title: "Captures explode",
      text: "When a piece captures, the capturing piece, the captured piece and every piece except pawns on the eight squares around it are destroyed. Both colours."
    },
    {
      title: "Blow up the king",
      text: "Destroy the enemy king in an explosion to win at once. Checkmate also wins. Stalemate is a draw."
    },
    {
      title: "Kings cannot capture",
      text: "A king would blow itself up, so it never captures. You may not make a capture that destroys your own king, even if it destroys theirs too."
    },
    {
      title: "Connected kings",
      text: "While the two kings stand side by side, neither is in check: capturing one would blow up the other. Kings may walk right up to each other."
    },
    {
      title: "Not check, still deadly",
      text: "A capture next to your king destroys it, but that threat is not check, and nothing forces you to deal with it. Squares where your opponent could set off such a blast pulse amber on your turn. The bot sees these threats too."
    }
  ],
  credit:
    "Atomic chess is a traditional variant (played on chess servers since the 1990s). Rules here follow the common server rules. This app is an independent implementation by Foundry.",

  // Kings never capture.
  pieceMoves(state, piece, from, std, options) {
    const moves = std.pieceMoves(state, piece, from, options);
    return piece.kind === "king" ? moves.filter((move) => move.captures.length === 0) : moves;
  },

  // Kings do not attack (they cannot capture), and a king next to the enemy king is safe.
  isSquareAttacked(state, square, byPlayer, std) {
    const theirKing = kingOf(state, byPlayer);
    if (!theirKing || !adjacent(theirKing, square)) return std.isSquareAttacked(state, square, byPlayer);
    const target = state.board[square.row][square.col];
    if (target && target.kind === "king" && target.player !== byPlayer) return false;
    // Stand a knight in the king's place: it blocks the same lines and never attacks a
    // neighbouring square, so only the other pieces' attacks count.
    const board = state.board.slice();
    board[theirKing.row] = board[theirKing.row].slice();
    board[theirKing.row][theirKing.col] = { id: "__blocker__", player: byPlayer, kind: "knight" };
    return std.isSquareAttacked({ ...state, board }, square, byPlayer);
  },

  isLegal(state, move, std) {
    const me = move.player;
    const enemy = opponentOf(me);
    // No castling out of or through check (as the king would see it after each step).
    if (move.castle) {
      if (std.isInCheck(state, me)) return false;
      const transit = { row: move.from.row, col: (move.from.col + move.to.col) / 2 };
      if (attackedForKing(state, transit, me, std)) return false;
    }
    const after = explode(std.applyBoardMove(state, move), move);
    if (!kingOf(after, me)) return false;
    if (!kingOf(after, enemy)) return true;
    return !std.isInCheck(after, me);
  },

  applyMove(state, move, std) {
    return explode(std.applyBoardMove(state, move), move);
  },

  outcome(state, context, std) {
    const toMove = state.currentPlayer;
    if (!kingOf(state, toMove)) {
      const winner = opponentOf(toMove);
      return { winner, reason: "king-exploded", message: `Boom! ${playerName(toMove)}'s king exploded. ${playerName(winner)} wins` };
    }
    return std.outcome(state, context);
  },

  // Material and position as usual, plus caution about pieces crowding your own king (each one
  // is a fuse) and a bonus for the enemy king's crowding.
  evaluate(state, me, std) {
    const enemy = opponentOf(me);
    const myKing = kingOf(state, me);
    const theirKing = kingOf(state, enemy);
    if (!myKing) return -90_000;
    if (!theirKing) return 90_000;
    return std.evaluate(state, me) - 22 * fuses(state.board, myKing) + 22 * fuses(state.board, theirKing);
  }
});

// Is `square` (a castling transit square for `me`'s king) attacked, as a king standing there
// would see it?
function attackedForKing(state: GameState, square: Square, me: Player, std: StdRules): boolean {
  const from = kingOf(state, me);
  if (!from) return false;
  const board = state.board.map((row) => row.slice());
  board[square.row][square.col] = board[from.row][from.col];
  board[from.row][from.col] = null;
  return std.isInCheck({ ...state, board }, me);
}
