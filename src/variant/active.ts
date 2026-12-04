// THE ONE PLACE THAT PICKS THE GAME. The app, the bot (including its Web Worker) and the tests
// play whatever variant is exported here.
import type { Variant } from "../engine";
import { atomicChess } from "./atomic";

export const VARIANT: Variant = atomicChess;
