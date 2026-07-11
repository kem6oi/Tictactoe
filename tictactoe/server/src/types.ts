export type Symbol = "X" | "O";

export type CellState = Symbol | null;

export type Tier = "mild" | "spicy" | "nasty" | null;
export type DareStatus = "done" | "chickened" | null;

export interface Scores {
  X: number;
  O: number;
  Xchicken: number;
  Ochicken: number;
}

export interface ChatMessage {
  sender: Symbol;
  text: string;
  timestamp: number;
}

export interface SubBoardResult {
  player: Symbol | "DRAW";
  line: number[] | null;
}

export interface GameState {
  boards: CellState[][];
  subResults: (SubBoardResult | null)[];
  activeBoard: number | null;
  currentTurn: Symbol;
  winner: Symbol | "draw" | null;
  winningIndices: number[] | null;
  tier: Tier;
  currentDare: string;
  dareFor: Symbol | null;
  dareStatus: DareStatus;
  scores: Scores;
  dareSent?: boolean;
  history: { boardIdx: number, cellIdx: number, player: Symbol }[];
  lastMove: { boardIdx: number, cellIdx: number } | null;
}

export interface Player {
  id: string;
  symbol: Symbol;
}

export interface Room {
  code: string;
  players: Player[];
  gameState: GameState;
  messages: ChatMessage[];
  lastActivity: number;
  rematchRequested: Set<string>; // Set of player IDs who requested rematch
}
