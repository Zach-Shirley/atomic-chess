// Atomic Chess rules, the bot, and perft against published reference counts.
import { describe, expect, it } from "vitest";
import { chooseBotMove } from "../src/bot";
import { createEngine, getPieceAt, parseSquare, type GameState } from "../src/engine";
import { atomicChess, blastThreats } from "../src/variant/atomic";

const engine = createEngine(atomicChess);
const ids = (s: GameState) => engine.legalMoves(s).map((m) => m.id);
const at = (s: GameState, sq: string) => getPieceAt(s.board, parseSquare(sq)!);

function seeded(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
}

describe("explosions", () => {
  it("a capture removes the capturer, the captured piece and every adjacent non-pawn", () => {
    const s = engine.apply(engine.fromFen("4k3/8/2r1p3/3bn3/3P4/4N3/8/4K3 w - - 0 1"), "e3d5");
    for (const sq of ["d5", "c6", "e5", "e3"]) expect(at(s, sq)).toBeNull();
    expect(at(s, "e6")?.kind).toBe("pawn");
    expect(at(s, "d4")?.kind).toBe("pawn");
  });

  it("en passant explodes around the square the pawn lands on", () => {
    const s = engine.apply(engine.fromFen("4k3/2n1b3/8/3pP3/8/8/8/4K3 w - d6 0 1"), "e5d6");
    for (const sq of ["d5", "d6", "e5", "c7", "e7"]) expect(at(s, sq)).toBeNull();
    expect(at(s, "e8")?.kind).toBe("king");
  });

  it("castling rights die with an exploded rook", () => {
    const s = engine.apply(engine.fromFen("r3k2r/8/4b3/8/8/8/P7/R3K2R b KQkq - 0 1"), "e6a2");
    expect(at(s, "a1")).toBeNull();
    expect(s.castling.white.queenSide).toBe(false);
    expect(s.castling.white.kingSide).toBe(true);
    expect(ids(s)).not.toContain("e1c1");
  });
});

describe("kings", () => {
  it("kings cannot capture", () => {
    expect(ids(engine.fromFen("4k3/8/8/8/8/8/3p4/4K3 w - - 0 1"))).not.toContain("e1d2");
  });

  it("a capture that would explode your own king is illegal", () => {
    expect(ids(engine.fromFen("4k3/8/8/8/8/8/3n4/3QK3 w - - 0 1"))).not.toContain("d1d2");
  });

  it("exploding the enemy king wins at once", () => {
    const s = engine.apply(engine.fromFen("4k3/3r4/8/8/8/8/8/3QK3 w - - 0 1"), "d1d7");
    expect(s.status).toMatchObject({ phase: "won", winner: "white", reason: "king-exploded" });
  });

  it("exploding the enemy king is legal even while in check", () => {
    const s = engine.fromFen("k7/p7/8/8/8/8/8/Q3K2r w - - 0 1");
    expect(engine.std.isInCheck(s, "white")).toBe(true);
    expect(ids(s)).toContain("a1a7");
    expect(engine.apply(s, "a1a7").status).toMatchObject({ phase: "won", winner: "white" });
  });

  it("connected kings cannot be in check, and may stand side by side", () => {
    const s = engine.fromFen("4r3/8/8/8/8/3kK3/8/8 w - - 0 1");
    expect(engine.std.isInCheck(s, "white")).toBe(false);
    // Breaking contact onto a rook's file is check, so illegal; staying in contact is fine.
    const t = engine.fromFen("5r2/8/8/8/8/3kK3/8/8 w - - 0 1");
    for (const id of ["e3f2", "e3f3", "e3f4"]) expect(ids(t)).not.toContain(id);
    for (const id of ["e3e2", "e3e4", "e3d4"]) expect(ids(t)).toContain(id);
  });

  it("checkmate still wins", () => {
    // (With the white king near, ...Kg7 would escape by connecting kings. Here nothing helps.)
    const s = engine.apply(engine.fromFen("6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1"), "a1a8");
    expect(s.status).toMatchObject({ phase: "won", winner: "white", reason: "checkmate" });
  });
});

describe("blast danger warning", () => {
  it("finds captures the opponent could make next to your king", () => {
    // Black's queen can take d2, next to White's king on e1 (the Haiku tester's losing pattern).
    const s = engine.fromFen("rnb1kbnr/pppp1ppp/8/4p3/7q/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1");
    expect(blastThreats(s, "white", engine.std).map((q) => `${q.row},${q.col}`).sort()).toEqual(["6,5"]);
    expect(blastThreats(engine.createInitialState(), "white", engine.std)).toEqual([]);
  });
});

describe("perft (reference counts for atomic chess)", () => {
  it("start position, depths 1 to 4", () => {
    const start = engine.createInitialState();
    expect([1, 2, 3, 4].map((d) => engine.perft(start, d))).toEqual([20, 400, 8902, 197326]);
  }, 120_000);
});

describe("bot", () => {
  it("blows up the king when it can", () => {
    const s = engine.fromFen("4k3/3r4/8/8/8/8/8/3QK3 w - - 0 1");
    expect(chooseBotMove(engine, s, "hard", { random: seeded(1), timeLimitMs: 300 })).toBe("d1d7");
  });

  it("does not hand over a king blast", () => {
    // Taking the bishop with the queen would leave the black queen able to capture f2 next to
    // the white king. The bot keeps its king out of blast range.
    const s = engine.fromFen("rnb1kbnr/pppp1ppp/8/4p3/7q/5P2/PPPPP1PP/RNBQKBNR w KQkq - 0 1");
    const id = chooseBotMove(engine, s, "hard", { random: seeded(2), timeLimitMs: 500 })!;
    const after = engine.apply(s, id);
    const replies = engine.legalMoves(after).map((m) => engine.apply(after, m.id));
    expect(replies.some((r) => r.status.phase === "won")).toBe(false);
  });

  it("plays whole bot-vs-bot games with legal, serializable states", () => {
    const random = seeded(11);
    let state: GameState = engine.createInitialState();
    for (let ply = 0; ply < 120 && state.status.phase === "playing"; ply += 1) {
      const id = chooseBotMove(engine, state, ply % 2 ? "easy" : "medium", { random, timeLimitMs: 30 });
      expect(engine.legalMoves(state).map((m) => m.id)).toContain(id);
      state = engine.apply(state, id!);
      expect(JSON.parse(JSON.stringify(state))).toEqual(state);
    }
    expect(state.moveLog.length).toBeGreaterThan(4);
  }, 60_000);
});

describe("captured pieces in the player bars", () => {
  it("counts every piece an explosion destroys, not only the one taken", async () => {
    const { piecesLost } = await import("../src/captures");
    // 1.e4 d5 2.Bb5+ Bd7 3.Bxd7: the blast on d7 also destroys the queen on d8 (and the king,
    // which ends the game). The log names only the bishop taken; the strip must count both.
    let s = engine.createInitialState();
    for (const id of ["e2e4", "d7d5", "f1b5", "c8d7", "b5d7"]) s = engine.apply(s, id);
    const lost = piecesLost(s.board, "black");
    expect(lost.length).toBeGreaterThan(1);
    expect(lost).toContain("queen");
  });
});
